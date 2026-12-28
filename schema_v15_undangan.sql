-- Melda Hub — Schema v15: undangan online per acara (dipakai v14.js dan undangan.meldasolutions.com).
-- Jalankan sekali di Supabase Hub (SQL Editor). Aman dijalankan ulang; isi undangan tidak terhapus.
-- Akun perorangan membayar Rp154.000 dulu; acara WO tidak membayar. Sementara pembayaran lewat WhatsApp dan
-- dibuka admin Melda (inv_admin_open). Bagian Midtrans (inv_pay_*, Edge Function undangan-bayar) siap dipakai nanti.
-- Undangan terhapus otomatis 360 hari sejak dibuat, beserta ucapan, foto, lagu, dan data tamunya.
-- Semua tabel tertutup; akses hanya lewat fungsi di bawah. Mengubah undangan butuh kunci rahasia per undangan.

BEGIN;

CREATE TABLE IF NOT EXISTS public.inv_sites (
  event_id UUID PRIMARY KEY REFERENCES public.events(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  edit_key TEXT NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  data JSONB,                       -- kosong sampai pengantin menerbitkan
  updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.inv_media (
  event_id UUID NOT NULL REFERENCES public.inv_sites(event_id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('lagu', 'suara')),
  data JSONB NOT NULL,
  PRIMARY KEY (event_id, kind)
);
CREATE TABLE IF NOT EXISTS public.inv_wishes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id UUID NOT NULL REFERENCES public.inv_sites(event_id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  status TEXT NOT NULL CHECK (status IN ('Hadir', 'Ragu', 'Tidak Hadir')),
  guest_count INT NOT NULL DEFAULT 1 CHECK (guest_count BETWEEN 1 AND 10),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 1 AND 300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS inv_wishes_event ON public.inv_wishes (event_id, id DESC);
CREATE TABLE IF NOT EXISTS public.inv_photos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id UUID NOT NULL REFERENCES public.inv_sites(event_id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  caption TEXT NOT NULL DEFAULT '' CHECK (char_length(caption) <= 80),
  img TEXT NOT NULL CHECK (img LIKE 'data:image/jpeg;base64,%' AND char_length(img) < 300000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS inv_photos_event ON public.inv_photos (event_id, id DESC);
CREATE TABLE IF NOT EXISTS public.inv_guests (
  event_id UUID NOT NULL REFERENCES public.inv_sites(event_id) ON DELETE CASCADE,
  id TEXT NOT NULL CHECK (char_length(id) BETWEEN 8 AND 60),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  char_id TEXT NOT NULL CHECK (char_id ~ '^[a-z]{2,12}$'),
  greeting TEXT NOT NULL DEFAULT '' CHECK (char_length(greeting) <= 60),
  x REAL NOT NULL, y REAL NOT NULL,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, id)
);

-- Pembayaran undangan akun perorangan. Catatannya tetap ada walau acara atau undangannya sudah terhapus.
CREATE TABLE IF NOT EXISTS public.inv_orders (
  order_id TEXT PRIMARY KEY DEFAULT 'UND-' || replace(gen_random_uuid()::text, '-', ''),
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  amount INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu', 'lunas', 'gagal')),
  pay_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS inv_orders_event ON public.inv_orders (event_id, created_at DESC);
ALTER TABLE public.inv_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inv_orders FROM anon, authenticated;

ALTER TABLE public.inv_sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inv_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inv_wishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inv_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inv_guests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inv_sites, public.inv_media, public.inv_wishes, public.inv_photos, public.inv_guests FROM anon, authenticated;

-- Harga dan masa simpan: cukup ubah di sini.
CREATE OR REPLACE FUNCTION public.inv_price() RETURNS int LANGUAGE sql IMMUTABLE AS $fn$ SELECT 154000 $fn$;
CREATE OR REPLACE FUNCTION public.inv_ttl() RETURNS interval LANGUAGE sql IMMUTABLE AS $fn$ SELECT interval '360 days' $fn$;

-- Hapus undangan yang sudah lewat 360 hari. Isi terkait ikut terhapus (cascade).
CREATE OR REPLACE FUNCTION public.inv_purge() RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE n int;
BEGIN
  UPDATE events e SET invitation_url = NULL FROM inv_sites s
    WHERE s.event_id = e.id AND s.created_at <= now() - inv_ttl() AND e.invitation_url = 'https://undangan.meldasolutions.com/' || s.slug;
  DELETE FROM inv_sites WHERE created_at <= now() - inv_ttl();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$fn$;

-- Internal: ambil undangan milik acara, buat yang kosong bila belum ada.
CREATE OR REPLACE FUNCTION public.inv_ensure(p_event_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  s inv_sites;
  v_base text;
  v_slug text;
  n int := 1;
BEGIN
  PERFORM public.inv_purge();
  SELECT * INTO s FROM inv_sites WHERE event_id = p_event_id;
  IF NOT FOUND THEN
    SELECT trim(BOTH '-' FROM left(regexp_replace(lower(e.slug), '[^a-z0-9]+', '-', 'g'), 40)) INTO v_base FROM events e WHERE e.id = p_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Acara tidak ditemukan.'; END IF;
    IF COALESCE(v_base, '') IN ('', 'aset', 'index', '404', 'admin') THEN v_base := 'undangan'; END IF;
    LOOP
      v_slug := v_base || CASE WHEN n = 1 THEN '' ELSE '-' || n END;
      INSERT INTO inv_sites (event_id, slug) VALUES (p_event_id, v_slug) ON CONFLICT DO NOTHING;
      SELECT * INTO s FROM inv_sites WHERE event_id = p_event_id;
      EXIT WHEN FOUND;
      n := n + 1;
    END LOOP;
  END IF;
  RETURN jsonb_build_object('slug', s.slug, 'key', s.edit_key, 'filled', s.data IS NOT NULL, 'updated_at', s.updated_at, 'expires_at', s.created_at + inv_ttl(),
    'wishes', (SELECT count(*) FROM inv_wishes w WHERE w.event_id = s.event_id),
    'coming', (SELECT COALESCE(sum(w.guest_count), 0) FROM inv_wishes w WHERE w.event_id = s.event_id AND w.status = 'Hadir'));
END;
$fn$;

-- Internal: WO langsung mendapat undangan; perorangan hanya bila sudah lunas (undangannya dibuat oleh inv_pay_settle).
CREATE OR REPLACE FUNCTION public.inv_view(p_event_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE o inv_orders;
BEGIN
  IF (SELECT g.kind FROM events e JOIN organizations g ON g.id = e.org_id WHERE e.id = p_event_id) = 'personal'
    AND NOT EXISTS (SELECT 1 FROM inv_sites WHERE event_id = p_event_id AND created_at > now() - inv_ttl()) THEN
    SELECT * INTO o FROM inv_orders WHERE event_id = p_event_id AND status = 'menunggu' AND created_at > now() - interval '24 hours'
      ORDER BY created_at DESC LIMIT 1;
    RETURN jsonb_build_object('locked', true, 'price', inv_price(), 'order_id', o.order_id, 'pay_url', o.pay_url);
  END IF;
  RETURN public.inv_ensure(p_event_id);
END;
$fn$;

-- Hub, akun yang login (perorangan mengisi dari acaranya sendiri).
CREATE OR REPLACE FUNCTION public.inv_open(p_event_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_org uuid;
BEGIN
  SELECT org_id INTO v_org FROM events WHERE id = p_event_id;
  IF v_org IS NULL OR NOT (COALESCE(public.is_platform_admin(), false) OR COALESCE(public.can(v_org, 'acara', true), false)) THEN
    RAISE EXCEPTION 'Tidak diizinkan.';
  END IF;
  RETURN public.inv_view(p_event_id);
END;
$fn$;

-- Mulai bayar: pesanan 24 jam terakhir dipakai ulang supaya tidak terbayar dua kali.
CREATE OR REPLACE FUNCTION public.inv_pay_start(p_event_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v jsonb;
  o inv_orders;
BEGIN
  PERFORM 1 FROM events WHERE id = p_event_id FOR UPDATE;
  v := public.inv_open(p_event_id);
  IF v -> 'locked' IS NULL THEN RETURN jsonb_build_object('paid', true); END IF;
  IF v ->> 'order_id' IS NULL THEN
    INSERT INTO inv_orders (event_id, amount) VALUES (p_event_id, inv_price()) RETURNING * INTO o;
  ELSE
    SELECT * INTO o FROM inv_orders WHERE order_id = v ->> 'order_id';
  END IF;
  RETURN jsonb_build_object('order_id', o.order_id, 'amount', o.amount, 'pay_url', o.pay_url);
END;
$fn$;

-- Hanya untuk Edge Function (service_role).
CREATE OR REPLACE FUNCTION public.inv_pay_link(p_order text, p_url text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $fn$
  UPDATE inv_orders SET pay_url = p_url WHERE order_id = p_order AND status = 'menunggu';
$fn$;
CREATE OR REPLACE FUNCTION public.inv_pay_settle(p_order text, p_status text, p_amount numeric) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE o inv_orders;
BEGIN
  SELECT * INTO o FROM inv_orders WHERE order_id = p_order FOR UPDATE;
  IF NOT FOUND THEN RETURN 'tidak_ada'; END IF;
  IF o.status = 'lunas' OR p_status = 'menunggu' THEN RETURN o.status; END IF;
  IF p_status = 'lunas' THEN
    IF p_amount IS DISTINCT FROM o.amount::numeric THEN RAISE EXCEPTION 'Jumlah pembayaran tidak cocok.'; END IF;
    UPDATE inv_orders SET status = 'lunas', paid_at = now() WHERE order_id = p_order;
    IF o.event_id IS NOT NULL THEN PERFORM public.inv_ensure(o.event_id); END IF;
  ELSE
    UPDATE inv_orders SET status = 'gagal' WHERE order_id = p_order;
  END IF;
  RETURN p_status;
END;
$fn$;

-- Panel admin: daftar undangan satu akun, dan buka undangan perorangan setelah pembayaran dicek (tercatat di Log admin).
CREATE OR REPLACE FUNCTION public.inv_admin_list(p_org uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF NOT COALESCE(public.is_platform_admin(), false) THEN RAISE EXCEPTION 'Khusus admin Melda.'; END IF;
  RETURN jsonb_build_object('price', inv_price(), 'sites', COALESCE((SELECT jsonb_object_agg(s.event_id, jsonb_build_object('slug', s.slug, 'filled', s.data IS NOT NULL, 'expires_at', s.created_at + inv_ttl()))
    FROM inv_sites s JOIN events e ON e.id = s.event_id WHERE e.org_id = p_org AND s.created_at > now() - inv_ttl()), '{}'::jsonb));
END;
$fn$;
CREATE OR REPLACE FUNCTION public.inv_admin_open(p_event_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_org uuid;
BEGIN
  IF NOT COALESCE(public.is_platform_admin(), false) THEN RAISE EXCEPTION 'Khusus admin Melda.'; END IF;
  SELECT org_id INTO v_org FROM events WHERE id = p_event_id FOR UPDATE;
  IF v_org IS NULL THEN RAISE EXCEPTION 'Acara tidak ditemukan.'; END IF;
  IF EXISTS (SELECT 1 FROM inv_sites WHERE event_id = p_event_id AND created_at > now() - inv_ttl()) THEN RETURN; END IF;
  PERFORM public.inv_ensure(p_event_id);
  INSERT INTO admin_log (admin_email, action, org_id, detail)
    VALUES (auth.jwt() ->> 'email', 'buka_fitur', v_org, jsonb_build_object('fitur', 'undangan', 'event_id', p_event_id));
END;
$fn$;

-- Tautan klien WO: PIN diperiksa oleh client_event, jadi batas salah PIN yang sudah ada tetap berlaku.
CREATE OR REPLACE FUNCTION public.inv_open_client(p_org text, p_event text, p_pin text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  r jsonb;
  v_id uuid;
BEGIN
  r := to_jsonb(public.client_event(p_org => p_org, p_event => p_event, p_pin => p_pin));
  IF r IS NULL OR r ->> 'error' IS NOT NULL OR COALESCE(r ->> 'private', 'false') <> 'true' THEN
    RETURN jsonb_build_object('error', 'denied');
  END IF;
  SELECT e.id INTO v_id FROM events e JOIN organizations o ON o.id = e.org_id
    WHERE lower(o.slug) = lower(p_org) AND lower(e.slug) = lower(p_event);
  IF v_id IS NULL THEN RETURN jsonb_build_object('error', 'denied'); END IF;
  RETURN public.inv_view(v_id);
END;
$fn$;

-- Situs undangan: baca. p_what: versi, isi, lagu, suara, ucapan, foto, tamu.
CREATE OR REPLACE FUNCTION public.inv_read(p_slug text, p_what text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE s inv_sites;
BEGIN
  SELECT * INTO s FROM inv_sites WHERE slug = lower(p_slug) AND created_at > now() - inv_ttl();
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'not_found'); END IF;
  IF p_what = 'versi' THEN RETURN jsonb_build_object('updated_at', s.updated_at); END IF;
  IF p_what = 'isi' THEN RETURN jsonb_build_object('updated_at', s.updated_at, 'data', s.data); END IF;
  IF p_what IN ('lagu', 'suara') THEN RETURN (SELECT m.data FROM inv_media m WHERE m.event_id = s.event_id AND m.kind = p_what); END IF;
  IF p_what = 'ucapan' THEN
    RETURN COALESCE((SELECT jsonb_agg(jsonb_build_object('name', t.name, 'status', t.status, 'message', t.message) ORDER BY t.id DESC)
      FROM (SELECT * FROM inv_wishes w WHERE w.event_id = s.event_id ORDER BY w.id DESC LIMIT 60) t), '[]'::jsonb);
  END IF;
  IF p_what = 'foto' THEN
    RETURN COALESCE((SELECT jsonb_agg(jsonb_build_object('name', t.name, 'caption', t.caption, 'img', t.img) ORDER BY t.id DESC)
      FROM (SELECT * FROM inv_photos f WHERE f.event_id = s.event_id ORDER BY f.id DESC LIMIT 12) t), '[]'::jsonb);
  END IF;
  IF p_what = 'tamu' THEN
    RETURN COALESCE((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'char_id', t.char_id, 'greeting', t.greeting, 'x', t.x, 'y', t.y))
      FROM (SELECT * FROM inv_guests g WHERE g.event_id = s.event_id AND g.joined_at > now() - interval '24 hours' ORDER BY g.joined_at DESC LIMIT 14) t), '[]'::jsonb);
  END IF;
  RAISE EXCEPTION 'Permintaan tidak dikenal.';
END;
$fn$;

-- Situs undangan: simpan isi, lagu, atau suara. Hanya dengan kunci undangan itu.
CREATE OR REPLACE FUNCTION public.inv_save(p_slug text, p_key text, p_part text, p_data jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_id uuid;
BEGIN
  SELECT event_id INTO v_id FROM inv_sites WHERE slug = lower(p_slug) AND edit_key = p_key AND created_at > now() - inv_ttl();
  IF NOT FOUND THEN RETURN false; END IF;
  IF p_part NOT IN ('utama', 'lagu', 'suara') OR p_data IS NULL OR jsonb_typeof(p_data) <> 'object' OR octet_length(p_data::text) > 4000000 THEN
    RAISE EXCEPTION 'Data tidak valid atau terlalu besar';
  END IF;
  IF p_part = 'utama' THEN
    UPDATE inv_sites SET data = p_data, updated_at = clock_timestamp() WHERE event_id = v_id;
    -- Tautan yang diisi sendiri oleh WO tidak ditimpa.
    UPDATE events SET invitation_url = 'https://undangan.meldasolutions.com/' || lower(p_slug)
      WHERE id = v_id AND COALESCE(invitation_url, '') = '';
  ELSE
    INSERT INTO inv_media (event_id, kind, data) VALUES (v_id, p_part, p_data)
      ON CONFLICT (event_id, kind) DO UPDATE SET data = excluded.data;
  END IF;
  RETURN true;
END;
$fn$;

-- Situs undangan: kiriman tamu (ucapan, foto, karakter). Hanya untuk undangan yang sudah terbit, dengan batas jumlah.
CREATE OR REPLACE FUNCTION public.inv_send(p_slug text, p_kind text, p_row jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_id uuid;
BEGIN
  SELECT event_id INTO v_id FROM inv_sites WHERE slug = lower(p_slug) AND data IS NOT NULL AND created_at > now() - inv_ttl();
  IF NOT FOUND THEN RAISE EXCEPTION 'Undangan belum terbit.'; END IF;
  IF p_kind = 'ucapan' THEN
    IF (SELECT count(*) FROM inv_wishes WHERE event_id = v_id) >= 5000 THEN RAISE EXCEPTION 'Buku ucapan sudah penuh.'; END IF;
    INSERT INTO inv_wishes (event_id, name, status, guest_count, message)
      VALUES (v_id, p_row ->> 'name', p_row ->> 'status', COALESCE((p_row ->> 'guest_count')::int, 1), p_row ->> 'message');
  ELSIF p_kind = 'foto' THEN
    IF (SELECT count(*) FROM inv_photos WHERE event_id = v_id) >= 200 THEN RAISE EXCEPTION 'Galeri tamu sudah penuh.'; END IF;
    INSERT INTO inv_photos (event_id, name, caption, img)
      VALUES (v_id, p_row ->> 'name', COALESCE(p_row ->> 'caption', ''), p_row ->> 'img');
  ELSIF p_kind = 'tamu' THEN
    DELETE FROM inv_guests WHERE event_id = v_id AND joined_at < now() - interval '24 hours';
    IF (SELECT count(*) FROM inv_guests WHERE event_id = v_id) >= 3000 THEN RETURN; END IF;
    INSERT INTO inv_guests (event_id, id, name, char_id, greeting, x, y)
      VALUES (v_id, p_row ->> 'id', p_row ->> 'name', p_row ->> 'char_id', COALESCE(p_row ->> 'greeting', ''), (p_row ->> 'x')::real, (p_row ->> 'y')::real)
      ON CONFLICT (event_id, id) DO UPDATE SET name = excluded.name, char_id = excluded.char_id, greeting = excluded.greeting, x = excluded.x, y = excluded.y;
  ELSE
    RAISE EXCEPTION 'Permintaan tidak dikenal.';
  END IF;
END;
$fn$;

REVOKE EXECUTE ON FUNCTION public.inv_ensure(uuid), public.inv_view(uuid), public.inv_purge(),
  public.inv_pay_link(text, text), public.inv_pay_settle(text, text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.inv_pay_link(text, text), public.inv_pay_settle(text, text, numeric) TO service_role;
REVOKE EXECUTE ON FUNCTION public.inv_pay_start(uuid), public.inv_admin_list(uuid), public.inv_admin_open(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inv_pay_start(uuid), public.inv_admin_list(uuid), public.inv_admin_open(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.inv_open(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.inv_open_client(text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.inv_read(text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.inv_save(text, text, text, jsonb) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.inv_send(text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.inv_open(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inv_open_client(text, text, text), public.inv_read(text, text),
  public.inv_save(text, text, text, jsonb), public.inv_send(text, text, jsonb) TO anon, authenticated;

COMMIT;

-- Jadwal hapus otomatis, setiap hari pukul 02.00 WIB (19.00 UTC).
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('hapus-undangan-360-hari', '0 19 * * *', 'SELECT public.inv_purge()');

NOTIFY pgrst, 'reload schema';
