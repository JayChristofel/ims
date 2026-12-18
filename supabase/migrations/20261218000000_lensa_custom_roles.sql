-- Peran & izin kustom (RBAC). Murni aditif: tabel baru + kolom nullable. Tidak ada baris lama yang diubah.
--
-- Model:
--  * Peran bawaan (super_admin, commander, analyst, field_operator, viewer) tetap enum user_role dan
--    tetap menjadi dasar semua policy RLS. Izin bawaannya didefinisikan di kode (lib/access.ts).
--  * app_roles menyimpan peran kustom, dan juga penyesuaian izin peran bawaan (baris system = true).
--  * Setiap peran kustom punya base_role: tingkat RLS yang berlaku di database. Izin kustom hanya
--    boleh mempersempit izin base_role (divalidasi di server), jadi RLS tetap batas atas.
--  * user_profiles.app_role_id NULL = memakai peran bawaan di kolom role (semua user lama).
CREATE TABLE public.app_roles (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  label TEXT NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 40),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 160),
  base_role user_role NOT NULL,
  permissions TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(permissions) <= 100),
  system BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Baris system = penyesuaian peran bawaan; id-nya harus sama dengan enum-nya.
  CONSTRAINT app_roles_system_id CHECK (NOT system OR id = base_role::text),
  -- Peran kustom tidak boleh memakai id peran bawaan.
  CONSTRAINT app_roles_custom_id CHECK (system OR id NOT IN ('super_admin', 'commander', 'analyst', 'field_operator', 'viewer'))
);
CREATE UNIQUE INDEX app_roles_label_key ON public.app_roles (lower(btrim(label)));

ALTER TABLE public.user_profiles
  ADD COLUMN app_role_id TEXT REFERENCES public.app_roles(id) ON DELETE RESTRICT;
CREATE INDEX idx_user_profiles_app_role ON public.user_profiles(app_role_id) WHERE app_role_id IS NOT NULL;

-- Tingkat dasar tidak boleh diubah setelah dibuat (anggota peran sudah memakai tingkat RLS itu).
CREATE OR REPLACE FUNCTION public.guard_app_role()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.base_role <> OLD.base_role OR NEW.system <> OLD.system OR NEW.id <> OLD.id THEN
    RAISE EXCEPTION 'Tingkat dasar peran tidak dapat diubah.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_app_role BEFORE UPDATE ON public.app_roles
  FOR EACH ROW EXECUTE FUNCTION public.guard_app_role();
CREATE TRIGGER touch_app_roles BEFORE UPDATE ON public.app_roles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER audit_app_roles AFTER INSERT OR UPDATE OR DELETE ON public.app_roles
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_fn();

-- Peran kustom pada user: kolom role (dipakai RLS) selalu disamakan dengan tingkat dasarnya.
-- Hanya berjalan saat app_role_id diisi/diubah, jadi baris lama tidak tersentuh.
CREATE OR REPLACE FUNCTION public.sync_app_role()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE b public.user_role;
BEGIN
  IF NEW.app_role_id IS NOT NULL THEN
    SELECT base_role INTO b FROM public.app_roles WHERE id = NEW.app_role_id AND NOT system;
    IF b IS NULL THEN
      RAISE EXCEPTION 'Peran kustom tidak ditemukan.' USING ERRCODE = '23503';
    END IF;
    NEW.role := b;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER sync_app_role BEFORE INSERT OR UPDATE OF app_role_id, role ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_app_role();

ALTER TABLE public.app_roles ENABLE ROW LEVEL SECURITY;
-- Semua user aktif boleh membaca definisi peran (nama & izin), dibutuhkan untuk menampilkan menu.
CREATE POLICY "app_roles_select" ON public.app_roles FOR SELECT TO authenticated USING (public.get_user_role(auth.uid()) IS NOT NULL);
CREATE POLICY "app_roles_admin_write" ON public.app_roles FOR ALL TO authenticated
  USING (public.get_user_role(auth.uid()) = 'super_admin')
  WITH CHECK (public.get_user_role(auth.uid()) = 'super_admin');
