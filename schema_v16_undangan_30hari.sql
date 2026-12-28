-- Melda Hub — Schema v16: undangan online terhapus 30 hari setelah hari H (menggantikan 360 hari sejak dibuat).
-- Jalankan sekali di Supabase Hub (SQL Editor), setelah schema_v15_undangan.sql. Aman dijalankan ulang; isi undangan tidak terhapus.
-- Jangan menjalankan ulang v15 sesudah ini tanpa menjalankan v16 lagi.

BEGIN;

-- Tanggal acara yang ditulis pengantin di undangannya.
ALTER TABLE public.inv_sites ADD COLUMN IF NOT EXISTS event_on DATE;
UPDATE public.inv_sites SET event_on = (data ->> 'eventDate')::date
  WHERE event_on IS NULL AND data ->> 'eventDate' ~ '^\d{4}-\d{2}-\d{2}$';

-- Kapan undangan terhapus (pukul 00.00 WIB). Hari H = yang paling akhir antara tanggal di Hub dan di undangan, supaya
-- acara yang diundur aman. Paling cepat 30 hari sejak undangan dibuat. Selama tanggal belum ada: tidak dihapus (NULL).
CREATE OR REPLACE FUNCTION public.inv_expires(s public.inv_sites) RETURNS timestamptz
LANGUAGE sql STABLE SET search_path = public AS $fn$
  SELECT CASE WHEN GREATEST(e.event_date::date, s.event_on) IS NOT NULL THEN
    (GREATEST(e.event_date::date, s.event_on, (s.created_at AT TIME ZONE 'Asia/Jakarta')::date) + 30)::timestamp AT TIME ZONE 'Asia/Jakarta' END
  FROM events e WHERE e.id = s.event_id;
$fn$;
CREATE OR REPLACE FUNCTION public.inv_alive(s public.inv_sites) RETURNS boolean
LANGUAGE sql STABLE SET search_path = public AS $fn$ SELECT COALESCE(inv_expires(s) > now(), true) $fn$;

-- Hapus undangan yang sudah lewat waktunya. Isi terkait ikut terhapus (cascade).
CREATE OR REPLACE FUNCTION public.inv_purge() RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE n int;
BEGIN
  UPDATE events e SET invitation_url = NULL FROM inv_sites s
    WHERE s.event_id = e.id AND NOT inv_alive(s) AND e.invitation_url = 'https://undangan.meldasolutions.com/' || s.slug;
  DELETE FROM inv_sites s WHERE NOT inv_alive(s);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$fn$;

-- Fungsi v15 yang sama, dengan aturan waktu yang baru.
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
  RETURN jsonb_build_object('slug', s.slug, 'key', s.edit_key, 'filled', s.data IS NOT NULL, 'updated_at', s.updated_at, 'expires_at', inv_expires(s),
    'wishes', (SELECT count(*) FROM inv_wishes w WHERE w.event_id = s.event_id),
    'coming', (SELECT COALESCE(sum(w.guest_count), 0) FROM inv_wishes w WHERE w.event_id = s.event_id AND w.status = 'Hadir'));
END;
$fn$;
CREATE OR REPLACE FUNCTION public.inv_view(p_event_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE o inv_orders;
BEGIN
  IF (SELECT g.kind FROM events e JOIN organizations g ON g.id = e.org_id WHERE e.id = p_event_id) = 'personal'
    AND NOT EXISTS (SELECT 1 FROM inv_sites s WHERE s.event_id = p_event_id AND inv_alive(s)) THEN
    SELECT * INTO o FROM inv_orders WHERE event_id = p_event_id AND status = 'menunggu' AND created_at > now() - interval '24 hours'
      ORDER BY created_at DESC LIMIT 1;
    RETURN jsonb_build_object('locked', true, 'price', inv_price(), 'order_id', o.order_id, 'pay_url', o.pay_url);
  END IF;
  RETURN public.inv_ensure(p_event_id);
END;
$fn$;
CREATE OR REPLACE FUNCTION public.inv_read(p_slug text, p_what text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE s inv_sites;
BEGIN
  SELECT * INTO s FROM inv_sites t WHERE t.slug = lower(p_slug) AND inv_alive(t);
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
CREATE OR REPLACE FUNCTION public.inv_save(p_slug text, p_key text, p_part text, p_data jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_id uuid;
BEGIN
  SELECT s.event_id INTO v_id FROM inv_sites s WHERE s.slug = lower(p_slug) AND s.edit_key = p_key AND inv_alive(s);
  IF NOT FOUND THEN RETURN false; END IF;
  IF p_part NOT IN ('utama', 'lagu', 'suara') OR p_data IS NULL OR jsonb_typeof(p_data) <> 'object' OR octet_length(p_data::text) > 4000000 THEN
    RAISE EXCEPTION 'Data tidak valid atau terlalu besar';
  END IF;
  IF p_part = 'utama' THEN
    UPDATE inv_sites SET data = p_data, updated_at = clock_timestamp(),
      event_on = CASE WHEN p_data ->> 'eventDate' ~ '^\d{4}-\d{2}-\d{2}$' THEN (p_data ->> 'eventDate')::date END WHERE event_id = v_id;
    -- Salah ketik tahun tidak boleh membuat undangan langsung terhapus.
    IF NOT (SELECT inv_alive(s) FROM inv_sites s WHERE s.event_id = v_id) THEN RAISE EXCEPTION 'Tanggal acara sudah lewat lebih dari 30 hari.'; END IF;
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
CREATE OR REPLACE FUNCTION public.inv_send(p_slug text, p_kind text, p_row jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_id uuid;
BEGIN
  SELECT s.event_id INTO v_id FROM inv_sites s WHERE s.slug = lower(p_slug) AND s.data IS NOT NULL AND inv_alive(s);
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
CREATE OR REPLACE FUNCTION public.inv_admin_list(p_org uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF NOT COALESCE(public.is_platform_admin(), false) THEN RAISE EXCEPTION 'Khusus admin Melda.'; END IF;
  RETURN jsonb_build_object('price', inv_price(), 'sites', COALESCE((SELECT jsonb_object_agg(s.event_id, jsonb_build_object('slug', s.slug, 'filled', s.data IS NOT NULL, 'expires_at', inv_expires(s)))
    FROM inv_sites s JOIN events e ON e.id = s.event_id WHERE e.org_id = p_org AND inv_alive(s)), '{}'::jsonb));
END;
$fn$;
CREATE OR REPLACE FUNCTION public.inv_admin_open(p_event_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_org uuid;
BEGIN
  IF NOT COALESCE(public.is_platform_admin(), false) THEN RAISE EXCEPTION 'Khusus admin Melda.'; END IF;
  SELECT org_id INTO v_org FROM events WHERE id = p_event_id FOR UPDATE;
  IF v_org IS NULL THEN RAISE EXCEPTION 'Acara tidak ditemukan.'; END IF;
  IF EXISTS (SELECT 1 FROM inv_sites s WHERE s.event_id = p_event_id AND inv_alive(s)) THEN RETURN; END IF;
  PERFORM public.inv_ensure(p_event_id);
  INSERT INTO admin_log (admin_email, action, org_id, detail)
    VALUES (auth.jwt() ->> 'email', 'buka_fitur', v_org, jsonb_build_object('fitur', 'undangan', 'event_id', p_event_id));
END;
$fn$;

DROP FUNCTION IF EXISTS public.inv_ttl();
REVOKE EXECUTE ON FUNCTION public.inv_expires(public.inv_sites), public.inv_alive(public.inv_sites) FROM PUBLIC, anon, authenticated;

COMMIT;

-- Jadwal harian pukul 02.00 WIB: ganti nama tugas lama.
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'hapus-undangan-360-hari';
SELECT cron.schedule('hapus-undangan-otomatis', '0 19 * * *', 'SELECT public.inv_purge()');

NOTIFY pgrst, 'reload schema';
