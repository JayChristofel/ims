-- =============================================================================
-- user_profiles.role menjadi kolom peran yang sebenarnya: teks yang terhubung ke
-- app_roles(id), menggantikan app_role_id. Nilai tidak berubah (role dan
-- app_role_id sudah identik untuk semua user; yang berbeda diambil dari app_role_id).
-- Dengan begitu peran user terbaca langsung di Table Editor.
--
-- ID peran berupa slug yang terbaca (mis. analis_junior), tetap meski peran
-- diganti nama. Nama tampilan ada di app_roles.label.
-- =============================================================================

-- 1. Fungsi lama yang membaca enum role (sudah tidak dipakai policy mana pun).
DROP FUNCTION IF EXISTS public.is_leader(UUID);
DROP FUNCTION IF EXISTS public.get_user_role(UUID);
DROP FUNCTION IF EXISTS public.sync_app_role();

-- 2. Ubah tipe kolom: enum -> teks (ALTER TYPE tidak memicu trigger; updated_at tidak berubah).
ALTER TABLE public.user_profiles ALTER COLUMN role DROP DEFAULT;
ALTER TABLE public.user_profiles ALTER COLUMN role DROP NOT NULL;
ALTER TABLE public.user_profiles ALTER COLUMN role TYPE TEXT USING COALESCE(app_role_id, role::text);
ALTER TABLE public.user_profiles
  ADD CONSTRAINT user_profiles_role_fkey FOREIGN KEY (role) REFERENCES public.app_roles(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON public.user_profiles(role);
COMMENT ON COLUMN public.user_profiles.role IS 'Peran user (app_roles.id). NULL = belum punya peran (mis. pendaftar baru).';

-- 3. Fungsi akses & anti-eskalasi: app_role_id -> role.
CREATE OR REPLACE FUNCTION public.has_perm(uid UUID, perm TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles u
    JOIN public.app_role_permissions p ON p.role_id = u.role
    WHERE u.id = uid AND u.is_active AND p.permission_id = perm
  );
$$;

CREATE OR REPLACE FUNCTION public.has_any_perm(uid UUID, perms TEXT[])
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles u
    JOIN public.app_role_permissions p ON p.role_id = u.role
    WHERE u.id = uid AND u.is_active AND p.permission_id = ANY (perms)
  );
$$;

CREATE OR REPLACE FUNCTION public.has_action(uid UUID, act TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles u
    JOIN public.app_role_permissions p ON p.role_id = u.role
    JOIN public.app_permissions ap ON ap.id = p.permission_id
    WHERE u.id = uid AND u.is_active AND ap.action = act AND ap.module NOT IN ('dashboard', 'users', 'audit')
  );
$$;

CREATE OR REPLACE FUNCTION public.has_scope(uid UUID, scope TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE((
    SELECT CASE scope WHEN 'all_fronts' THEN r.all_fronts WHEN 'cross_team' THEN r.cross_team WHEN 'manage_all' THEN r.manage_all ELSE false END
    FROM public.user_profiles u JOIN public.app_roles r ON r.id = u.role
    WHERE u.id = uid AND u.is_active
  ), false);
$$;

CREATE OR REPLACE FUNCTION public.guard_profile_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor UUID := auth.uid();
  my_cls INT := public.get_clearance_num(public.get_user_clearance(actor));
BEGIN
  IF actor IS NULL THEN RETURN NEW; END IF; -- service role / migrasi
  IF NEW.id = actor THEN
    IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Anda tidak dapat mengubah peran atau status akun Anda sendiri.' USING ERRCODE = 'LN403';
    END IF;
    IF public.get_clearance_num(NEW.clearance) > public.get_clearance_num(OLD.clearance)
       OR NOT (NEW.front_access <@ OLD.front_access)
       OR (NEW.team_cluster IS DISTINCT FROM OLD.team_cluster AND NOT public.has_scope(actor, 'cross_team')) THEN
      RAISE EXCEPTION 'Anda tidak dapat menaikkan clearance, menambah front, atau memindah tim akun Anda sendiri.' USING ERRCODE = 'LN403';
    END IF;
    RETURN NEW;
  END IF;
  IF NOT public.role_within(actor, OLD.role) OR public.get_clearance_num(OLD.clearance) > my_cls THEN
    RAISE EXCEPTION 'Anda tidak dapat mengubah pengguna yang aksesnya melebihi akses Anda.' USING ERRCODE = 'LN403';
  END IF;
  IF NOT public.role_within(actor, NEW.role) THEN
    RAISE EXCEPTION 'Anda tidak dapat memberikan peran yang izinnya melebihi izin Anda.' USING ERRCODE = 'LN403';
  END IF;
  IF public.get_clearance_num(NEW.clearance) > my_cls THEN
    RAISE EXCEPTION 'Anda tidak dapat memberikan clearance di atas clearance Anda.' USING ERRCODE = 'LN403';
  END IF;
  IF NOT public.has_scope(actor, 'all_fronts') AND NOT (NEW.front_access <@ public.get_user_front_access(actor)) THEN
    RAISE EXCEPTION 'Anda tidak dapat memberikan akses front yang tidak Anda miliki.' USING ERRCODE = 'LN403';
  END IF;
  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS profiles_admin_update ON public.user_profiles;
CREATE POLICY profiles_admin_update ON public.user_profiles FOR UPDATE TO authenticated
  USING (public.has_perm(auth.uid(), 'users.edit') OR (public.has_perm(auth.uid(), 'users.create') AND role IS NULL))
  WITH CHECK (public.has_any_perm(auth.uid(), ARRAY['users.edit', 'users.create']));

-- 4. Hapus kolom pengganti sementara.
DROP INDEX IF EXISTS public.idx_user_profiles_app_role;
ALTER TABLE public.user_profiles DROP COLUMN app_role_id;

-- 5. ID peran: slug terbaca. Konsep "id bawaan dilarang" tidak berlaku lagi.
ALTER TABLE public.app_roles DROP CONSTRAINT IF EXISTS app_roles_custom_id;
ALTER TABLE public.app_roles ALTER COLUMN id DROP DEFAULT;
ALTER TABLE public.app_roles ADD CONSTRAINT app_roles_id_slug CHECK (id ~ '^[a-z0-9][a-z0-9_]{1,39}$');

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
             WHERE n.nspname = 'public' AND p.prokind = 'f' AND pg_get_functiondef(p.oid) ~ 'app_role_id') THEN
    RAISE EXCEPTION 'Masih ada fungsi yang memakai app_role_id';
  END IF;
END $$;
