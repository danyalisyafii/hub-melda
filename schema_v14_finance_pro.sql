-- Melda Hub — Schema v14: Enterprise Mode dibuka per WO dari panel admin.
-- Jalankan sekali di Supabase (SQL Editor), setelah schema_v13_aruskas.sql. Aman dijalankan ulang.

BEGIN;

-- 1. Fitur tambahan per WO. Satu baris = satu fitur yang dibuka admin Melda.
CREATE TABLE IF NOT EXISTS public.org_features (
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  feature TEXT NOT NULL CHECK (feature IN ('finance_pro')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, feature)
);
ALTER TABLE public.org_features ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.org_features FROM anon, authenticated;
GRANT SELECT ON public.org_features TO authenticated;   -- hanya dibaca; ditulis lewat admin_set_finance_pro
DROP POLICY IF EXISTS org_features_admin_read ON public.org_features;
CREATE POLICY org_features_admin_read ON public.org_features FOR SELECT TO authenticated
  USING (public.is_platform_admin());

-- 2. Hub: apakah Enterprise Mode terbuka untuk pengguna ini di WO ini?
CREATE OR REPLACE FUNCTION public.finance_pro_open(p_org uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT public.is_platform_admin()
    OR (COALESCE(public.can(p_org, 'finance', false), false)
        AND EXISTS (SELECT 1 FROM org_features WHERE org_id = p_org AND feature = 'finance_pro'));
$fn$;

-- 3. Panel admin: buka atau kunci untuk satu WO (tercatat di Log admin).
CREATE OR REPLACE FUNCTION public.admin_set_finance_pro(p_org uuid, p_on boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_name text;
  v_kind text;
  v_n integer;
BEGIN
  IF NOT COALESCE(public.is_platform_admin(), false) THEN RAISE EXCEPTION 'Khusus admin Melda.'; END IF;
  IF p_on IS NULL THEN RAISE EXCEPTION 'Status buka/kunci wajib diisi.'; END IF;
  SELECT name, kind INTO v_name, v_kind FROM organizations WHERE id = p_org;
  IF NOT FOUND THEN RAISE EXCEPTION 'Akun tidak ditemukan.'; END IF;
  IF v_kind = 'personal' THEN RAISE EXCEPTION 'Enterprise Mode hanya untuk akun Wedding Organizer.'; END IF;

  IF p_on THEN
    INSERT INTO org_features (org_id, feature) VALUES (p_org, 'finance_pro') ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM org_features WHERE org_id = p_org AND feature = 'finance_pro';
  END IF;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n > 0 THEN
    INSERT INTO admin_log (admin_email, action, org_id, detail)
    VALUES (auth.jwt() ->> 'email', CASE WHEN p_on THEN 'buka_fitur' ELSE 'tutup_fitur' END, p_org,
      jsonb_build_object('fitur', 'finance_pro', 'akun', v_name));
  END IF;
END;
$fn$;

REVOKE EXECUTE ON FUNCTION public.finance_pro_open(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_set_finance_pro(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finance_pro_open(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_finance_pro(uuid, boolean) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
