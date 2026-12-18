-- =============================================================================
-- Peran sepenuhnya kustom. Aturan keamanan database (RLS + trigger) memeriksa
-- IZIN dan CAKUPAN peran, bukan lagi nama peran bawaan.
--
-- Aditif: data operasional tidak disentuh. Kolom user_profiles.role (enum) tetap
-- ada tetapi tidak dipakai lagi; app_role_id diisi dari role lama sehingga setiap
-- user memiliki akses yang persis sama seperti sebelumnya.
--
-- Cakupan peran (menggantikan hak khusus yang dulu melekat pada nama peran):
--   all_fronts  : membaca/menulis di semua front tanpa akses per front (dulu: super_admin, commander)
--   cross_team  : membaca laporan harian semua tim (dulu: super_admin, commander, analyst)
--   manage_all  : mengubah/menghapus data buatan user lain (dulu: super_admin)
--
-- Anti-eskalasi: user tidak dapat memberi izin/cakupan/clearance/front melebihi
-- miliknya, dan tidak dapat mengubah user/peran yang aksesnya lebih tinggi.
-- =============================================================================

-- ---------- 1. Cakupan peran ----------
ALTER TABLE public.app_roles
  ADD COLUMN IF NOT EXISTS all_fronts BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cross_team BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS manage_all BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.app_roles ALTER COLUMN base_role DROP NOT NULL;
COMMENT ON COLUMN public.app_roles.base_role IS 'Usang (tidak dipakai lagi). Asal peran lama untuk jejak migrasi.';
COMMENT ON COLUMN public.app_roles.system IS 'Usang (tidak dipakai lagi). true = berasal dari peran bawaan lama.';

UPDATE public.app_roles SET
  all_fronts = base_role IN ('super_admin', 'commander'),
  cross_team = base_role IN ('super_admin', 'commander', 'analyst'),
  manage_all = base_role = 'super_admin'
WHERE base_role IS NOT NULL;

-- Trigger lama yang bergantung pada tingkat dasar.
DROP TRIGGER IF EXISTS sync_app_role ON public.user_profiles;
DROP TRIGGER IF EXISTS guard_system_role_delete ON public.app_roles;
DROP TRIGGER IF EXISTS guard_role_permission ON public.app_role_permissions;
DROP TRIGGER IF EXISTS guard_app_role ON public.app_roles;

-- ---------- 2. Isi peran setiap user dari kolom role lama (tanpa mengubah updated_at / audit) ----------
ALTER TABLE public.user_profiles DISABLE TRIGGER touch_user_profiles;
ALTER TABLE public.user_profiles DISABLE TRIGGER audit_user_profiles;
UPDATE public.user_profiles SET app_role_id = role::text WHERE app_role_id IS NULL AND role IS NOT NULL;
ALTER TABLE public.user_profiles ENABLE TRIGGER touch_user_profiles;
ALTER TABLE public.user_profiles ENABLE TRIGGER audit_user_profiles;

-- ---------- 3. Fungsi akses ----------
CREATE OR REPLACE FUNCTION public.is_active_user(uid UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_profiles WHERE id = uid AND is_active);
$$;

CREATE OR REPLACE FUNCTION public.has_perm(uid UUID, perm TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles u
    JOIN public.app_role_permissions p ON p.role_id = u.app_role_id
    WHERE u.id = uid AND u.is_active AND p.permission_id = perm
  );
$$;

CREATE OR REPLACE FUNCTION public.has_any_perm(uid UUID, perms TEXT[])
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles u
    JOIN public.app_role_permissions p ON p.role_id = u.app_role_id
    WHERE u.id = uid AND u.is_active AND p.permission_id = ANY (perms)
  );
$$;

-- Aksi pada modul operasional mana pun (intel_entries & lampirannya lintas modul).
CREATE OR REPLACE FUNCTION public.has_action(uid UUID, act TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles u
    JOIN public.app_role_permissions p ON p.role_id = u.app_role_id
    JOIN public.app_permissions ap ON ap.id = p.permission_id
    WHERE u.id = uid AND u.is_active AND ap.action = act AND ap.module NOT IN ('dashboard', 'users', 'audit')
  );
$$;

CREATE OR REPLACE FUNCTION public.has_scope(uid UUID, scope TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE((
    SELECT CASE scope WHEN 'all_fronts' THEN r.all_fronts WHEN 'cross_team' THEN r.cross_team WHEN 'manage_all' THEN r.manage_all ELSE false END
    FROM public.user_profiles u JOIN public.app_roles r ON r.id = u.app_role_id
    WHERE u.id = uid AND u.is_active
  ), false);
$$;

-- Modul pemilik lampiran (sama dengan attachmentModule di lib/access.ts).
CREATE OR REPLACE FUNCTION public.attachment_perm(uid UUID, rtype TEXT, act TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE rtype
    WHEN 'daily_reports' THEN public.has_perm(uid, 'reporting.' || act)
    WHEN 'entity_profiles' THEN public.has_perm(uid, 'profiling.' || act)
    ELSE public.has_action(uid, act)
  END;
$$;

-- Peran rid tidak melebihi akses user uid (izin & cakupan). NULL = tanpa peran.
CREATE OR REPLACE FUNCTION public.role_within(uid UUID, rid TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT rid IS NULL OR (
    NOT EXISTS (SELECT 1 FROM public.app_role_permissions p WHERE p.role_id = rid AND NOT public.has_perm(uid, p.permission_id))
    AND COALESCE((
      SELECT (NOT r.all_fronts OR public.has_scope(uid, 'all_fronts'))
         AND (NOT r.cross_team OR public.has_scope(uid, 'cross_team'))
         AND (NOT r.manage_all OR public.has_scope(uid, 'manage_all'))
      FROM public.app_roles r WHERE r.id = rid
    ), true)
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_user(UUID), public.has_perm(UUID, TEXT), public.has_any_perm(UUID, TEXT[]),
  public.has_action(UUID, TEXT), public.has_scope(UUID, TEXT), public.attachment_perm(UUID, TEXT, TEXT), public.role_within(UUID, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_user(UUID), public.has_perm(UUID, TEXT), public.has_any_perm(UUID, TEXT[]),
  public.has_action(UUID, TEXT), public.has_scope(UUID, TEXT), public.attachment_perm(UUID, TEXT, TEXT), public.role_within(UUID, TEXT)
  TO authenticated, service_role;

-- Batas front & clearance (izin modul diperiksa oleh tiap policy).
CREATE OR REPLACE FUNCTION public.can_read(row_front front_type, row_class classification_level)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE(
    public.get_clearance_num(public.get_user_clearance(auth.uid())) >= public.get_clearance_num(row_class)
    AND (row_front = ANY (public.get_user_front_access(auth.uid())) OR public.has_scope(auth.uid(), 'all_fronts')),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.can_write(row_front front_type, row_class classification_level)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.can_read(row_front, row_class);
$$;

-- ---------- 4. Trigger alur kerja: nama peran → izin/cakupan ----------
CREATE OR REPLACE FUNCTION public.set_team_cluster()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  NEW.team_cluster := public.get_user_team_cluster(auth.uid());
  IF NEW.team_cluster IS NULL AND public.has_scope(auth.uid(), 'all_fronts') THEN
    NEW.team_cluster := NEW.source;
  END IF;
  IF NEW.team_cluster IS NULL AND TG_TABLE_NAME = 'laphar_items' THEN
    RAISE EXCEPTION 'Akun tanpa tim tidak dapat membuat butir laporan harian' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_laphar_forward()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF (NEW.forwarded_at, NEW.forwarded_by, NEW.forwarded_to)
       IS DISTINCT FROM (OLD.forwarded_at, OLD.forwarded_by, OLD.forwarded_to)
     AND NOT public.has_perm(auth.uid(), 'reporting.approve') THEN
    RAISE EXCEPTION 'Hanya peran dengan izin Setujui Pelaporan yang dapat meneruskan laporan' USING ERRCODE = '42501';
  END IF;
  IF NEW.forwarded_at IS NOT NULL AND OLD.forwarded_at IS NULL THEN
    IF OLD.status <> 'submitted' THEN
      RAISE EXCEPTION 'Hanya laporan terkirim yang dapat diteruskan' USING ERRCODE = '42501';
    END IF;
    NEW.forwarded_by := auth.uid();
    NEW.status := 'forwarded';
  END IF;
  NEW.team_cluster := OLD.team_cluster;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_report_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT ((OLD.status, NEW.status) IN (
      ('draft','review'), ('review','draft'), ('review','approved'), ('approved','distributed'))) THEN
      RAISE EXCEPTION 'Transisi status % -> % tidak diizinkan', OLD.status, NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.status IN ('approved', 'distributed') AND NOT public.has_perm(auth.uid(), 'reporting.approve') THEN
      RAISE EXCEPTION 'Hanya peran dengan izin Setujui Pelaporan yang dapat menyetujui atau mendistribusikan' USING ERRCODE = '42501';
    END IF;
    IF NEW.status = 'approved' THEN NEW.approved_by := auth.uid(); NEW.approved_at := now(); END IF;
    IF NEW.status = 'review' THEN NEW.reviewed_by := NULL; END IF;
  ELSIF OLD.status IN ('approved', 'distributed')
        AND (NEW.content_politik, NEW.content_bersenjata, NEW.content_clandestine, NEW.summary)
            IS DISTINCT FROM (OLD.content_politik, OLD.content_bersenjata, OLD.content_clandestine, OLD.summary) THEN
    RAISE EXCEPTION 'Laporan yang sudah disetujui tidak dapat diubah' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_brief_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT ((OLD.status, NEW.status) IN (
      ('draft','review'), ('review','draft'), ('review','approved'), ('approved','distributed'))) THEN
      RAISE EXCEPTION 'Transisi status % -> % tidak diizinkan', OLD.status, NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.status IN ('approved', 'distributed') AND NOT public.has_perm(auth.uid(), 'bangsit.approve') THEN
      RAISE EXCEPTION 'Hanya peran dengan izin Setujui Bangsit yang dapat menyetujui atau mendistribusikan' USING ERRCODE = '42501';
    END IF;
    IF NEW.status = 'approved' THEN NEW.approved_by := auth.uid(); NEW.approved_at := now(); END IF;
  END IF;
  IF OLD.status IN ('approved', 'distributed')
     AND (NEW.title, NEW.snapshot, NEW.narrative) IS DISTINCT FROM (OLD.title, OLD.snapshot, OLD.narrative) THEN
    RAISE EXCEPTION 'Bangsit yang sudah disetujui tidak dapat diubah' USING ERRCODE = '42501';
  END IF;
  NEW.version := OLD.version + 1;
  RETURN NEW;
END;
$$;

-- ---------- 5. Anti-eskalasi ----------
-- Kode LN403 diteruskan apa adanya ke pengguna oleh aplikasi (pesan sudah ramah).
CREATE OR REPLACE FUNCTION public.guard_profile_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor UUID := auth.uid();
  my_cls INT := public.get_clearance_num(public.get_user_clearance(actor));
BEGIN
  IF actor IS NULL THEN RETURN NEW; END IF; -- service role / migrasi
  IF NEW.id = actor THEN
    IF NEW.app_role_id IS DISTINCT FROM OLD.app_role_id OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Anda tidak dapat mengubah peran atau status akun Anda sendiri.' USING ERRCODE = 'LN403';
    END IF;
    IF public.get_clearance_num(NEW.clearance) > public.get_clearance_num(OLD.clearance)
       OR NOT (NEW.front_access <@ OLD.front_access)
       OR (NEW.team_cluster IS DISTINCT FROM OLD.team_cluster AND NOT public.has_scope(actor, 'cross_team')) THEN
      RAISE EXCEPTION 'Anda tidak dapat menaikkan clearance, menambah front, atau memindah tim akun Anda sendiri.' USING ERRCODE = 'LN403';
    END IF;
    RETURN NEW;
  END IF;
  IF NOT public.role_within(actor, OLD.app_role_id) OR public.get_clearance_num(OLD.clearance) > my_cls THEN
    RAISE EXCEPTION 'Anda tidak dapat mengubah pengguna yang aksesnya melebihi akses Anda.' USING ERRCODE = 'LN403';
  END IF;
  IF NOT public.role_within(actor, NEW.app_role_id) THEN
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
DROP TRIGGER IF EXISTS guard_profile_change ON public.user_profiles;
CREATE TRIGGER guard_profile_change BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_change();

CREATE OR REPLACE FUNCTION public.guard_app_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor UUID := auth.uid();
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.id <> OLD.id THEN
    RAISE EXCEPTION 'ID peran tidak dapat diubah.' USING ERRCODE = '22023';
  END IF;
  IF actor IS NULL THEN RETURN COALESCE(NEW, OLD); END IF;
  IF TG_OP IN ('UPDATE', 'DELETE') AND NOT public.role_within(actor, OLD.id) THEN
    RAISE EXCEPTION 'Anda tidak dapat mengubah atau menghapus peran yang aksesnya melebihi akses Anda.' USING ERRCODE = 'LN403';
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') AND (
       (NEW.all_fronts AND NOT public.has_scope(actor, 'all_fronts'))
    OR (NEW.cross_team AND NOT public.has_scope(actor, 'cross_team'))
    OR (NEW.manage_all AND NOT public.has_scope(actor, 'manage_all'))) THEN
    RAISE EXCEPTION 'Anda tidak dapat memberikan cakupan akses yang tidak Anda miliki.' USING ERRCODE = 'LN403';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;
CREATE TRIGGER guard_app_role BEFORE INSERT OR UPDATE OR DELETE ON public.app_roles
  FOR EACH ROW EXECUTE FUNCTION public.guard_app_role();

CREATE OR REPLACE FUNCTION public.guard_role_permission()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor UUID := auth.uid();
BEGIN
  IF actor IS NULL THEN RETURN COALESCE(NEW, OLD); END IF;
  IF TG_OP = 'INSERT' AND NOT public.has_perm(actor, NEW.permission_id) THEN
    RAISE EXCEPTION 'Anda tidak dapat memberikan izin % yang tidak Anda miliki.', NEW.permission_id USING ERRCODE = 'LN403';
  END IF;
  IF NOT public.role_within(actor, COALESCE(NEW.role_id, OLD.role_id)) THEN
    RAISE EXCEPTION 'Anda tidak dapat mengubah peran yang aksesnya melebihi akses Anda.' USING ERRCODE = 'LN403';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;
CREATE TRIGGER guard_role_permission BEFORE INSERT OR UPDATE OR DELETE ON public.app_role_permissions
  FOR EACH ROW EXECUTE FUNCTION public.guard_role_permission();

-- ---------- 6. RLS ----------
-- Catatan: policy UPDATE permissive digabung dengan OR secara terpisah untuk USING dan WITH CHECK,
-- jadi WITH CHECK tiap policy ubah wajib memuat izinnya sendiri (bukan hanya batas front/clearance).
-- Tabel operasional umum: Tambah = izin create; Ubah/Hapus = izin edit/delete pada data sendiri,
-- atau data siapa pun bila peran punya cakupan manage_all (sama seperti super_admin dulu).
DO $$
DECLARE t RECORD;
BEGIN
  FOR t IN SELECT * FROM (VALUES
    ('network_nodes', 'network'), ('network_edges', 'network'), ('movement_waypoints', 'movement'),
    ('entity_profiles', 'profiling'), ('daily_reports', 'reporting')) AS v(tbl, m)
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %1$I ON public.%2$I', t.tbl || '_insert', t.tbl);
    EXECUTE format('DROP POLICY IF EXISTS %1$I ON public.%2$I', t.tbl || '_update', t.tbl);
    EXECUTE format('DROP POLICY IF EXISTS %1$I ON public.%2$I', t.tbl || '_delete', t.tbl);
    EXECUTE format($f$CREATE POLICY %1$I ON public.%2$I FOR INSERT TO authenticated
      WITH CHECK (public.can_write(front, classification) AND created_by = auth.uid() AND public.has_perm(auth.uid(), %3$L))$f$,
      t.tbl || '_insert', t.tbl, t.m || '.create');
    EXECUTE format($f$CREATE POLICY %1$I ON public.%2$I FOR UPDATE TO authenticated
      USING (public.has_perm(auth.uid(), %3$L) AND ((created_by = auth.uid() AND public.can_write(front, classification)) OR public.has_scope(auth.uid(), 'manage_all')))
      WITH CHECK (public.can_write(front, classification) AND public.has_perm(auth.uid(), %3$L) AND (created_by = auth.uid() OR public.has_scope(auth.uid(), 'manage_all')))$f$,
      t.tbl || '_update', t.tbl, t.m || '.edit');
    EXECUTE format($f$CREATE POLICY %1$I ON public.%2$I FOR DELETE TO authenticated
      USING (public.has_perm(auth.uid(), %3$L) AND ((created_by = auth.uid() AND public.can_write(front, classification)) OR public.has_scope(auth.uid(), 'manage_all')))$f$,
      t.tbl || '_delete', t.tbl, t.m || '.delete');
  END LOOP;
END $$;

-- Persetujuan laporan harian (dulu: commander).
DROP POLICY IF EXISTS daily_reports_commander_approve ON public.daily_reports;
CREATE POLICY daily_reports_approve ON public.daily_reports FOR UPDATE TO authenticated
  USING (public.has_perm(auth.uid(), 'reporting.approve') AND public.can_read(front, classification))
  WITH CHECK (public.has_perm(auth.uid(), 'reporting.approve') AND status IN ('approved', 'distributed'));

-- Log intel: dicatat oleh modul operasional mana pun.
DROP POLICY IF EXISTS intel_entries_insert ON public.intel_entries;
DROP POLICY IF EXISTS intel_entries_update ON public.intel_entries;
DROP POLICY IF EXISTS intel_entries_delete ON public.intel_entries;
CREATE POLICY intel_entries_insert ON public.intel_entries FOR INSERT TO authenticated
  WITH CHECK (public.can_write(front, classification) AND created_by = auth.uid() AND public.has_action(auth.uid(), 'create'));
CREATE POLICY intel_entries_update ON public.intel_entries FOR UPDATE TO authenticated
  USING (public.has_action(auth.uid(), 'edit') AND ((created_by = auth.uid() AND public.can_write(front, classification)) OR public.has_scope(auth.uid(), 'manage_all')))
  WITH CHECK (public.can_write(front, classification) AND public.has_action(auth.uid(), 'edit') AND (created_by = auth.uid() OR public.has_scope(auth.uid(), 'manage_all')));
CREATE POLICY intel_entries_delete ON public.intel_entries FOR DELETE TO authenticated
  USING (public.has_action(auth.uid(), 'delete') AND ((created_by = auth.uid() AND public.can_write(front, classification)) OR public.has_scope(auth.uid(), 'manage_all')));

-- Lampiran: mengikuti modul induknya.
DROP POLICY IF EXISTS file_attachments_insert ON public.file_attachments;
DROP POLICY IF EXISTS file_attachments_update ON public.file_attachments;
DROP POLICY IF EXISTS file_attachments_delete ON public.file_attachments;
CREATE POLICY file_attachments_insert ON public.file_attachments FOR INSERT TO authenticated
  WITH CHECK (public.can_write(front, classification) AND uploaded_by = auth.uid()
    AND (public.attachment_perm(auth.uid(), resource_type, 'create') OR public.attachment_perm(auth.uid(), resource_type, 'edit')));
CREATE POLICY file_attachments_update ON public.file_attachments FOR UPDATE TO authenticated
  USING (public.attachment_perm(auth.uid(), resource_type, 'edit')
    AND ((uploaded_by = auth.uid() AND public.can_write(front, classification)) OR public.has_scope(auth.uid(), 'manage_all')))
  WITH CHECK (public.can_write(front, classification) AND public.attachment_perm(auth.uid(), resource_type, 'edit') AND (uploaded_by = auth.uid() OR public.has_scope(auth.uid(), 'manage_all')));
CREATE POLICY file_attachments_delete ON public.file_attachments FOR DELETE TO authenticated
  USING ((public.attachment_perm(auth.uid(), resource_type, 'edit') OR public.attachment_perm(auth.uid(), resource_type, 'delete'))
    AND ((uploaded_by = auth.uid() AND public.can_write(front, classification)) OR public.has_scope(auth.uid(), 'manage_all')));

-- Aksi gangguan keamanan (tanpa hapus, seperti sebelumnya).
DROP POLICY IF EXISTS incidents_insert ON public.security_incidents;
DROP POLICY IF EXISTS incidents_update ON public.security_incidents;
CREATE POLICY incidents_insert ON public.security_incidents FOR INSERT TO authenticated
  WITH CHECK (public.can_write(front, classification) AND created_by = auth.uid() AND public.has_perm(auth.uid(), 'incidents.create'));
CREATE POLICY incidents_update ON public.security_incidents FOR UPDATE TO authenticated
  USING (public.has_perm(auth.uid(), 'incidents.edit') AND (created_by = auth.uid() OR public.has_scope(auth.uid(), 'manage_all')) AND public.can_write(front, classification))
  WITH CHECK (public.can_write(front, classification) AND public.has_perm(auth.uid(), 'incidents.edit') AND (created_by = auth.uid() OR public.has_scope(auth.uid(), 'manage_all')));

-- Butir laporan harian (laphar).
DROP POLICY IF EXISTS laphar_insert ON public.laphar_items;
DROP POLICY IF EXISTS laphar_select ON public.laphar_items;
DROP POLICY IF EXISTS laphar_update_own_draft ON public.laphar_items;
DROP POLICY IF EXISTS laphar_update_leader ON public.laphar_items;
CREATE POLICY laphar_insert ON public.laphar_items FOR INSERT TO authenticated
  WITH CHECK (public.can_write(front, classification) AND created_by = auth.uid() AND status <> 'forwarded' AND public.has_perm(auth.uid(), 'reporting.create'));
CREATE POLICY laphar_select ON public.laphar_items FOR SELECT TO authenticated
  USING (public.can_read(front, classification) AND (public.has_scope(auth.uid(), 'cross_team') OR team_cluster = public.get_user_team_cluster(auth.uid())));
CREATE POLICY laphar_update_own_draft ON public.laphar_items FOR UPDATE TO authenticated
  USING (created_by = auth.uid() AND status = 'draft')
  WITH CHECK (created_by = auth.uid() AND status <> 'forwarded' AND public.can_write(front, classification)
    AND public.has_any_perm(auth.uid(), ARRAY['reporting.create', 'reporting.edit']));
CREATE POLICY laphar_update_leader ON public.laphar_items FOR UPDATE TO authenticated
  USING (public.has_perm(auth.uid(), 'reporting.approve') AND public.can_read(front, classification))
  WITH CHECK (public.has_perm(auth.uid(), 'reporting.approve') AND public.can_read(front, classification));

-- Bangsit.
DROP POLICY IF EXISTS briefs_insert ON public.situation_briefs;
DROP POLICY IF EXISTS briefs_select ON public.situation_briefs;
DROP POLICY IF EXISTS briefs_update_own_draft ON public.situation_briefs;
DROP POLICY IF EXISTS briefs_update_leader ON public.situation_briefs;
CREATE POLICY briefs_insert ON public.situation_briefs FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND status IN ('draft', 'review') AND public.has_perm(auth.uid(), 'bangsit.create')
    AND (public.has_scope(auth.uid(), 'all_fronts') OR front_scope <@ public.get_user_front_access(auth.uid())));
-- Pembuat/penyunting/penyetuju melihat semua status; peran yang hanya punya Lihat melihat yang sudah didistribusikan.
CREATE POLICY briefs_select ON public.situation_briefs FOR SELECT TO authenticated
  USING (public.get_clearance_num(public.get_user_clearance(auth.uid())) >= public.get_clearance_num(classification)
    AND public.has_perm(auth.uid(), 'bangsit.view')
    AND (public.has_scope(auth.uid(), 'all_fronts') OR front_scope <@ public.get_user_front_access(auth.uid()))
    AND (status = 'distributed' OR public.has_any_perm(auth.uid(), ARRAY['bangsit.create', 'bangsit.edit', 'bangsit.approve'])));
CREATE POLICY briefs_update_own_draft ON public.situation_briefs FOR UPDATE TO authenticated
  USING (created_by = auth.uid() AND status = 'draft' AND public.has_any_perm(auth.uid(), ARRAY['bangsit.create', 'bangsit.edit']))
  WITH CHECK (created_by = auth.uid() AND status IN ('draft', 'review'));
CREATE POLICY briefs_update_leader ON public.situation_briefs FOR UPDATE TO authenticated
  USING (public.has_perm(auth.uid(), 'bangsit.approve'))
  WITH CHECK (public.has_perm(auth.uid(), 'bangsit.approve'));

-- Pengguna, peran, audit.
DROP POLICY IF EXISTS profiles_select ON public.user_profiles;
DROP POLICY IF EXISTS profiles_admin_write ON public.user_profiles;
CREATE POLICY profiles_select ON public.user_profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_perm(auth.uid(), 'users.view'));
-- Pemegang users.create boleh mengisi profil akun yang belum punya peran (akun baru / pendaftar).
CREATE POLICY profiles_admin_update ON public.user_profiles FOR UPDATE TO authenticated
  USING (public.has_perm(auth.uid(), 'users.edit') OR (public.has_perm(auth.uid(), 'users.create') AND app_role_id IS NULL))
  WITH CHECK (public.has_any_perm(auth.uid(), ARRAY['users.edit', 'users.create']));

DROP POLICY IF EXISTS audit_admin_read ON public.audit_logs;
CREATE POLICY audit_admin_read ON public.audit_logs FOR SELECT TO authenticated
  USING (public.has_perm(auth.uid(), 'audit.view'));

DROP POLICY IF EXISTS app_roles_select ON public.app_roles;
DROP POLICY IF EXISTS app_roles_admin_write ON public.app_roles;
CREATE POLICY app_roles_select ON public.app_roles FOR SELECT TO authenticated USING (public.is_active_user(auth.uid()));
CREATE POLICY app_roles_insert ON public.app_roles FOR INSERT TO authenticated WITH CHECK (public.has_perm(auth.uid(), 'users.create'));
CREATE POLICY app_roles_update ON public.app_roles FOR UPDATE TO authenticated
  USING (public.has_perm(auth.uid(), 'users.edit')) WITH CHECK (public.has_perm(auth.uid(), 'users.edit'));
CREATE POLICY app_roles_delete ON public.app_roles FOR DELETE TO authenticated USING (public.has_perm(auth.uid(), 'users.delete'));

DROP POLICY IF EXISTS app_role_permissions_select ON public.app_role_permissions;
DROP POLICY IF EXISTS app_role_permissions_admin_write ON public.app_role_permissions;
CREATE POLICY app_role_permissions_select ON public.app_role_permissions FOR SELECT TO authenticated USING (public.is_active_user(auth.uid()));
CREATE POLICY app_role_permissions_write ON public.app_role_permissions FOR ALL TO authenticated
  USING (public.has_any_perm(auth.uid(), ARRAY['users.create', 'users.edit']))
  WITH CHECK (public.has_any_perm(auth.uid(), ARRAY['users.create', 'users.edit']));

DROP POLICY IF EXISTS app_permissions_select ON public.app_permissions;
CREATE POLICY app_permissions_select ON public.app_permissions FOR SELECT TO authenticated USING (public.is_active_user(auth.uid()));

-- Pemeriksaan akhir: tidak ada lagi policy yang bergantung pada nama peran.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
             AND (COALESCE(qual, '') || COALESCE(with_check, '')) ~ '(get_user_role|is_leader|user_role)') THEN
    RAISE EXCEPTION 'Masih ada policy yang memeriksa nama peran';
  END IF;
END $$;
