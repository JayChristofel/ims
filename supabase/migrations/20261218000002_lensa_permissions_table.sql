-- Katalog izin + relasi peran-izin, dan peran bawaan sebagai baris app_roles. Murni aditif:
-- tidak ada baris user_profiles atau data operasional yang diubah.
--
-- app_permissions       : katalog izin (modul x aksi). Sumber: lib/access.ts (MODULES); dijaga tetap sama oleh tests/access.test.ts.
--   allowed_base_roles  : tingkat dasar yang boleh memiliki izin ini (= batas RLS). Ditegakkan trigger di app_role_permissions.
-- app_role_permissions  : izin per peran (menggantikan kolom app_roles.permissions).
CREATE TABLE public.app_permissions (
  id TEXT PRIMARY KEY CHECK (id = module || '.' || action),
  module TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('view', 'create', 'edit', 'delete', 'approve')),
  module_label TEXT NOT NULL,
  action_label TEXT NOT NULL,
  sort_order INT NOT NULL,
  allowed_base_roles user_role[] NOT NULL,
  UNIQUE (module, action)
);

INSERT INTO public.app_permissions (id, module, action, module_label, action_label, sort_order, allowed_base_roles) VALUES
  ('dashboard.view', 'dashboard', 'view', 'Dashboard', 'Lihat', 1, ARRAY['super_admin', 'commander', 'analyst', 'field_operator', 'viewer']::user_role[]),
  ('network.view', 'network', 'view', 'Peta Jaringan', 'Lihat', 2, ARRAY['super_admin', 'commander', 'analyst', 'field_operator', 'viewer']::user_role[]),
  ('network.create', 'network', 'create', 'Peta Jaringan', 'Tambah', 3, ARRAY['super_admin', 'analyst', 'field_operator']::user_role[]),
  ('network.edit', 'network', 'edit', 'Peta Jaringan', 'Ubah', 4, ARRAY['super_admin', 'analyst']::user_role[]),
  ('network.delete', 'network', 'delete', 'Peta Jaringan', 'Hapus', 5, ARRAY['super_admin', 'analyst']::user_role[]),
  ('movement.view', 'movement', 'view', 'Mapping Pergerakan', 'Lihat', 6, ARRAY['super_admin', 'commander', 'analyst', 'field_operator', 'viewer']::user_role[]),
  ('movement.create', 'movement', 'create', 'Mapping Pergerakan', 'Tambah', 7, ARRAY['super_admin', 'analyst', 'field_operator']::user_role[]),
  ('movement.edit', 'movement', 'edit', 'Mapping Pergerakan', 'Ubah', 8, ARRAY['super_admin', 'analyst']::user_role[]),
  ('movement.delete', 'movement', 'delete', 'Mapping Pergerakan', 'Hapus', 9, ARRAY['super_admin', 'analyst']::user_role[]),
  ('profiling.view', 'profiling', 'view', 'Anteseden / Profiling', 'Lihat', 10, ARRAY['super_admin', 'commander', 'analyst', 'field_operator', 'viewer']::user_role[]),
  ('profiling.create', 'profiling', 'create', 'Anteseden / Profiling', 'Tambah', 11, ARRAY['super_admin', 'analyst', 'field_operator']::user_role[]),
  ('profiling.edit', 'profiling', 'edit', 'Anteseden / Profiling', 'Ubah', 12, ARRAY['super_admin', 'analyst']::user_role[]),
  ('profiling.delete', 'profiling', 'delete', 'Anteseden / Profiling', 'Hapus', 13, ARRAY['super_admin', 'analyst']::user_role[]),
  ('reporting.view', 'reporting', 'view', 'Pelaporan Harian', 'Lihat', 14, ARRAY['super_admin', 'commander', 'analyst', 'field_operator', 'viewer']::user_role[]),
  ('reporting.create', 'reporting', 'create', 'Pelaporan Harian', 'Tambah', 15, ARRAY['super_admin', 'analyst', 'field_operator']::user_role[]),
  ('reporting.edit', 'reporting', 'edit', 'Pelaporan Harian', 'Ubah', 16, ARRAY['super_admin', 'analyst']::user_role[]),
  ('reporting.delete', 'reporting', 'delete', 'Pelaporan Harian', 'Hapus', 17, ARRAY['super_admin', 'analyst']::user_role[]),
  ('reporting.approve', 'reporting', 'approve', 'Pelaporan Harian', 'Setujui', 18, ARRAY['super_admin', 'commander']::user_role[]),
  ('incidents.view', 'incidents', 'view', 'Aksi Gangguan Keamanan', 'Lihat', 19, ARRAY['super_admin', 'commander', 'analyst', 'field_operator', 'viewer']::user_role[]),
  ('incidents.create', 'incidents', 'create', 'Aksi Gangguan Keamanan', 'Tambah', 20, ARRAY['super_admin', 'analyst', 'field_operator']::user_role[]),
  ('incidents.edit', 'incidents', 'edit', 'Aksi Gangguan Keamanan', 'Ubah', 21, ARRAY['super_admin', 'analyst']::user_role[]),
  ('incidents.delete', 'incidents', 'delete', 'Aksi Gangguan Keamanan', 'Hapus', 22, ARRAY['super_admin', 'analyst']::user_role[]),
  ('bangsit.view', 'bangsit', 'view', 'Bangsit', 'Lihat', 23, ARRAY['super_admin', 'commander', 'analyst', 'viewer']::user_role[]),
  ('bangsit.create', 'bangsit', 'create', 'Bangsit', 'Tambah', 24, ARRAY['super_admin', 'analyst']::user_role[]),
  ('bangsit.edit', 'bangsit', 'edit', 'Bangsit', 'Ubah', 25, ARRAY['super_admin', 'analyst']::user_role[]),
  ('bangsit.approve', 'bangsit', 'approve', 'Bangsit', 'Setujui', 26, ARRAY['super_admin', 'commander']::user_role[]),
  ('users.view', 'users', 'view', 'Manajemen User', 'Lihat', 27, ARRAY['super_admin']::user_role[]),
  ('users.create', 'users', 'create', 'Manajemen User', 'Tambah', 28, ARRAY['super_admin']::user_role[]),
  ('users.edit', 'users', 'edit', 'Manajemen User', 'Ubah', 29, ARRAY['super_admin']::user_role[]),
  ('users.delete', 'users', 'delete', 'Manajemen User', 'Hapus', 30, ARRAY['super_admin']::user_role[]),
  ('audit.view', 'audit', 'view', 'Audit Log', 'Lihat', 31, ARRAY['super_admin']::user_role[])
ON CONFLICT (id) DO NOTHING;

CREATE TABLE public.app_role_permissions (
  role_id TEXT NOT NULL REFERENCES public.app_roles(id) ON DELETE CASCADE,
  permission_id TEXT NOT NULL REFERENCES public.app_permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_id)
);
CREATE INDEX idx_app_role_permissions_perm ON public.app_role_permissions(permission_id);

-- Izin tidak boleh melebihi batas tingkat dasar peran; Super Admin bawaan tidak boleh dikurangi lewat tabel ini
-- (aplikasi selalu memberi Super Admin bawaan semua izin).
CREATE OR REPLACE FUNCTION public.guard_role_permission()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE b public.user_role;
BEGIN
  SELECT base_role INTO b FROM public.app_roles WHERE id = NEW.role_id;
  IF NOT EXISTS (SELECT 1 FROM public.app_permissions p WHERE p.id = NEW.permission_id AND b = ANY (p.allowed_base_roles)) THEN
    RAISE EXCEPTION 'Izin % di luar batas tingkat dasar %.', NEW.permission_id, b USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_role_permission BEFORE INSERT OR UPDATE ON public.app_role_permissions
  FOR EACH ROW EXECUTE FUNCTION public.guard_role_permission();

-- Peran bawaan sebagai baris (tidak menimpa penyesuaian yang sudah ada). Kolom lama permissions ikut diisi
-- dengan izin bawaan agar versi aplikasi sebelumnya tetap benar sampai versi baru terpasang.
INSERT INTO public.app_roles (id, label, description, base_role, system, permissions) VALUES
  ('super_admin', 'SUPER ADMIN', 'Akses penuh, termasuk pengguna, peran, dan audit log.', 'super_admin', true, (SELECT array_agg(p.id ORDER BY p.sort_order) FROM public.app_permissions p WHERE 'super_admin'::user_role = ANY (p.allowed_base_roles))),
  ('commander', 'COMMANDER', 'Pimpinan: membaca semua front, menyetujui dan mendistribusikan laporan.', 'commander', true, (SELECT array_agg(p.id ORDER BY p.sort_order) FROM public.app_permissions p WHERE 'commander'::user_role = ANY (p.allowed_base_roles))),
  ('analyst', 'ANALYST', 'Mengolah data pada front yang ditugaskan.', 'analyst', true, (SELECT array_agg(p.id ORDER BY p.sort_order) FROM public.app_permissions p WHERE 'analyst'::user_role = ANY (p.allowed_base_roles))),
  ('field_operator', 'FIELD OPERATOR', 'Pengumpul lapangan: melihat dan menambah data, tanpa Bangsit.', 'field_operator', true, (SELECT array_agg(p.id ORDER BY p.sort_order) FROM public.app_permissions p WHERE 'field_operator'::user_role = ANY (p.allowed_base_roles))),
  ('viewer', 'VIEWER', 'Hanya membaca.', 'viewer', true, (SELECT array_agg(p.id ORDER BY p.sort_order) FROM public.app_permissions p WHERE 'viewer'::user_role = ANY (p.allowed_base_roles)))
ON CONFLICT (id) DO NOTHING;

-- Salin izin dari kolom lama ke tabel relasi (izin di luar batas tingkat dasar dilewati).
INSERT INTO public.app_role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.app_roles r
CROSS JOIN LATERAL unnest(r.permissions) AS x(perm)
JOIN public.app_permissions p ON p.id = x.perm AND r.base_role = ANY (p.allowed_base_roles)
ON CONFLICT DO NOTHING;

-- Tingkat dasar peran bawaan & status bawaan tidak boleh berubah; peran bawaan tidak boleh dihapus.
CREATE OR REPLACE FUNCTION public.guard_system_role_delete()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.system THEN
    RAISE EXCEPTION 'Peran bawaan tidak dapat dihapus.' USING ERRCODE = '22023';
  END IF;
  RETURN OLD;
END;
$$;
CREATE TRIGGER guard_system_role_delete BEFORE DELETE ON public.app_roles
  FOR EACH ROW EXECUTE FUNCTION public.guard_system_role_delete();

ALTER TABLE public.app_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_role_permissions ENABLE ROW LEVEL SECURITY;
-- Katalog hanya dibaca aplikasi; perubahan katalog lewat migrasi.
CREATE POLICY "app_permissions_select" ON public.app_permissions FOR SELECT TO authenticated USING (public.get_user_role(auth.uid()) IS NOT NULL);
CREATE POLICY "app_role_permissions_select" ON public.app_role_permissions FOR SELECT TO authenticated USING (public.get_user_role(auth.uid()) IS NOT NULL);
CREATE POLICY "app_role_permissions_admin_write" ON public.app_role_permissions FOR ALL TO authenticated
  USING (public.get_user_role(auth.uid()) = 'super_admin')
  WITH CHECK (public.get_user_role(auth.uid()) = 'super_admin');

-- Apakah user pernah membuat/menandatangani data? (FK tanpa ON DELETE ke auth.users → akun tidak bisa dihapus permanen.)
-- Dihitung dinamis dari katalog constraint supaya tabel baru ikut terdeteksi.
CREATE OR REPLACE FUNCTION public.user_has_records(uid UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = '' AS $$
DECLARE r RECORD; hit BOOLEAN;
BEGIN
  FOR r IN
    SELECT c.conrelid::regclass AS tbl, a.attname AS col
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
    JOIN pg_namespace n ON n.oid = (SELECT relnamespace FROM pg_class WHERE oid = c.conrelid)
    WHERE c.contype = 'f' AND c.confrelid = 'auth.users'::regclass AND c.confdeltype IN ('a', 'r') AND n.nspname = 'public'
  LOOP
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE %I = $1)', r.tbl, r.col) INTO hit USING uid;
    IF hit THEN RETURN true; END IF;
  END LOOP;
  RETURN false;
END;
$$;
REVOKE ALL ON FUNCTION public.user_has_records(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.user_has_records(UUID) TO service_role;
