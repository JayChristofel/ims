-- LENSA rev 1.2 — klaster tim, butir laporan harian, aksi gangguan keamanan, Bangsit.
-- Sumber: docs/LENSA IMS — Technical Documentation.md §4.2–4.5, disesuaikan dengan aplikasi saat ini:
--  * Klaster tim = 7 tim pada enum source_type (rev 1.5), bukan enum team_cluster 3 nilai.
--  * Pimpinan tanpa klaster boleh membuat butir laporan; klasternya diambil dari tim yang dipilih (kolom source).
--  * Tanpa CHECK cluster_required: akun baru dibuat sebagai viewer tanpa tim, lalu dilengkapi admin.
--  * informant/key_figure berupa TEXT biasa (dilindungi RLS). Enkripsi kolom pgcrypto belum diterapkan.
--  * Kolom yang belum dipakai aplikasi (tautan node, daily_report_id, koordinat butir) belum dibuat.

CREATE TYPE laphar_substance AS ENUM (
  'pergerakan', 'konsolidasi', 'pengadaan_senamu', 'bahan_makanan',
  'pendanaan', 'aksi_gangguan', 'provokasi_media', 'lainnya');
CREATE TYPE laphar_status AS ENUM ('draft', 'submitted', 'forwarded');
CREATE TYPE incident_method AS ENUM (
  'penembakan', 'penyerangan_senjata_tajam', 'pembakaran', 'penghadangan',
  'penyanderaan', 'peledakan', 'perusakan', 'ancaman_intimidasi', 'lainnya');

ALTER TABLE public.user_profiles ADD COLUMN team_cluster source_type;

CREATE TABLE public.laphar_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date DATE NOT NULL,
  front front_type NOT NULL,
  team_cluster source_type NOT NULL,
  officer_code TEXT NOT NULL,
  informant TEXT,
  key_figure TEXT,
  substance_primary laphar_substance NOT NULL,
  substances laphar_substance[] NOT NULL,
  substance_note TEXT,
  summary TEXT NOT NULL,
  remarks TEXT,
  location_name TEXT,
  source source_type NOT NULL,
  classification classification_level NOT NULL DEFAULT 'terbatas' CHECK (classification <> 'biasa'),
  reliability reliability_rating,
  info_quality info_rating,
  status laphar_status NOT NULL DEFAULT 'draft',
  forwarded_at TIMESTAMPTZ,
  forwarded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  forwarded_to TEXT,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT substances_has_primary CHECK (substance_primary = ANY (substances)),
  CONSTRAINT other_needs_note CHECK (NOT ('lainnya' = ANY (substances)) OR coalesce(btrim(substance_note), '') <> ''),
  CONSTRAINT forwarded_consistent CHECK ((status = 'forwarded') = (forwarded_at IS NOT NULL))
);

CREATE TABLE public.security_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at TIMESTAMPTZ NOT NULL,
  front front_type NOT NULL,
  team_cluster source_type,
  location_name TEXT NOT NULL,
  district TEXT,
  regency TEXT NOT NULL,
  province TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  perpetrator TEXT NOT NULL,
  method incident_method NOT NULL,
  method_note TEXT,
  victims_migrant INT NOT NULL DEFAULT 0 CHECK (victims_migrant >= 0),
  victims_oap INT NOT NULL DEFAULT 0 CHECK (victims_oap >= 0),
  victims_security INT NOT NULL DEFAULT 0 CHECK (victims_security >= 0),
  chronology TEXT,
  source source_type NOT NULL,
  classification classification_level NOT NULL DEFAULT 'rahasia',
  reliability reliability_rating,
  info_quality info_rating,
  laphar_item_id UUID UNIQUE REFERENCES public.laphar_items(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT other_method_needs_note CHECK (method <> 'lainnya' OR coalesce(btrim(method_note), '') <> '')
);

CREATE TABLE public.situation_briefs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  front_scope front_type[] NOT NULL,
  cluster_scope source_type[] NOT NULL,
  snapshot JSONB NOT NULL,
  narrative JSONB NOT NULL DEFAULT '{}',
  status report_status NOT NULL DEFAULT 'draft',
  version INT NOT NULL DEFAULT 1,
  classification classification_level NOT NULL DEFAULT 'rahasia',
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT period_valid CHECK (period_end >= period_start)
);

-- ───────────── Fungsi & trigger ─────────────
CREATE OR REPLACE FUNCTION public.get_user_team_cluster(uid UUID)
RETURNS source_type LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT team_cluster FROM public.user_profiles WHERE id = uid AND is_active;
$$;

CREATE OR REPLACE FUNCTION public.is_leader(uid UUID)
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT COALESCE(public.get_user_role(uid) IN ('super_admin', 'commander'), false);
$$;

-- Klaster selalu dari profil pembuat, bukan input klien. Hanya pimpinan tanpa klaster yang memakai tim pilihannya.
CREATE OR REPLACE FUNCTION public.set_team_cluster()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  NEW.team_cluster := public.get_user_team_cluster(auth.uid());
  IF NEW.team_cluster IS NULL AND public.is_leader(auth.uid()) THEN
    NEW.team_cluster := NEW.source;
  END IF;
  IF NEW.team_cluster IS NULL AND TG_TABLE_NAME = 'laphar_items' THEN
    RAISE EXCEPTION 'Akun tanpa tim tidak dapat membuat butir laporan harian' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER set_cluster_laphar BEFORE INSERT ON public.laphar_items
  FOR EACH ROW EXECUTE FUNCTION public.set_team_cluster();
CREATE TRIGGER set_cluster_incidents BEFORE INSERT ON public.security_incidents
  FOR EACH ROW EXECUTE FUNCTION public.set_team_cluster();

-- Penerusan hanya oleh pimpinan; klaster tidak bisa dipindah lewat UPDATE.
CREATE OR REPLACE FUNCTION public.guard_laphar_forward()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF (NEW.forwarded_at, NEW.forwarded_by, NEW.forwarded_to)
       IS DISTINCT FROM (OLD.forwarded_at, OLD.forwarded_by, OLD.forwarded_to)
     AND NOT public.is_leader(auth.uid()) THEN
    RAISE EXCEPTION 'Hanya pimpinan yang dapat meneruskan laporan' USING ERRCODE = '42501';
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
CREATE TRIGGER laphar_forward_guard BEFORE UPDATE ON public.laphar_items
  FOR EACH ROW EXECUTE FUNCTION public.guard_laphar_forward();

-- Bangsit: alur status sama dengan laporan harian; snapshot & narasi dikunci setelah disetujui.
CREATE OR REPLACE FUNCTION public.guard_brief_status()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT ((OLD.status, NEW.status) IN (
      ('draft','review'), ('review','draft'), ('review','approved'), ('approved','distributed'))) THEN
      RAISE EXCEPTION 'Transisi status % -> % tidak diizinkan', OLD.status, NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.status IN ('approved', 'distributed') AND NOT public.is_leader(auth.uid()) THEN
      RAISE EXCEPTION 'Hanya commander/super_admin yang dapat menyetujui atau mendistribusikan' USING ERRCODE = '42501';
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
CREATE TRIGGER brief_guard BEFORE UPDATE ON public.situation_briefs
  FOR EACH ROW EXECUTE FUNCTION public.guard_brief_status();

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['laphar_items','security_incidents','situation_briefs'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at()', 'touch_' || t, t);
    EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_fn()', 'audit_' || t, t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- ───────────── RLS ─────────────
-- Butir laporan: clearance + front, dan field_operator/viewer hanya klaster sendiri (§2.7).
CREATE POLICY "laphar_select" ON public.laphar_items FOR SELECT TO authenticated
  USING (public.can_read(front, classification)
         AND (public.is_leader(auth.uid())
              OR public.get_user_role(auth.uid()) = 'analyst'
              OR team_cluster = public.get_user_team_cluster(auth.uid())));
CREATE POLICY "laphar_insert" ON public.laphar_items FOR INSERT TO authenticated
  WITH CHECK (public.can_write(front, classification) AND created_by = auth.uid() AND status <> 'forwarded');
CREATE POLICY "laphar_update_own_draft" ON public.laphar_items FOR UPDATE TO authenticated
  USING (created_by = auth.uid() AND status = 'draft')
  WITH CHECK (created_by = auth.uid() AND status <> 'forwarded' AND public.can_write(front, classification));
CREATE POLICY "laphar_update_leader" ON public.laphar_items FOR UPDATE TO authenticated
  USING (public.is_leader(auth.uid()) AND public.can_read(front, classification))
  WITH CHECK (public.is_leader(auth.uid()) AND public.can_read(front, classification));

-- Aksi gangguan: fakta kejadian, tidak dibatasi klaster.
CREATE POLICY "incidents_select" ON public.security_incidents FOR SELECT TO authenticated
  USING (public.can_read(front, classification));
CREATE POLICY "incidents_insert" ON public.security_incidents FOR INSERT TO authenticated
  WITH CHECK (public.can_write(front, classification) AND created_by = auth.uid());
CREATE POLICY "incidents_update" ON public.security_incidents FOR UPDATE TO authenticated
  USING ((created_by = auth.uid() OR public.get_user_role(auth.uid()) = 'super_admin') AND public.can_write(front, classification))
  WITH CHECK (public.can_write(front, classification));

-- Bangsit: seluruh front pada cakupannya harus boleh dibaca; viewer hanya yang sudah didistribusikan.
CREATE POLICY "briefs_select" ON public.situation_briefs FOR SELECT TO authenticated
  USING (
    public.get_clearance_num(public.get_user_clearance(auth.uid())) >= public.get_clearance_num(classification)
    AND (public.is_leader(auth.uid())
         OR (front_scope <@ public.get_user_front_access(auth.uid())
             AND (public.get_user_role(auth.uid()) = 'analyst'
                  OR (public.get_user_role(auth.uid()) = 'viewer' AND status = 'distributed')))));
CREATE POLICY "briefs_insert" ON public.situation_briefs FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND status IN ('draft', 'review')
              AND (public.get_user_role(auth.uid()) = 'super_admin'
                   OR (public.get_user_role(auth.uid()) = 'analyst' AND front_scope <@ public.get_user_front_access(auth.uid()))));
CREATE POLICY "briefs_update_own_draft" ON public.situation_briefs FOR UPDATE TO authenticated
  USING (created_by = auth.uid() AND status = 'draft')
  WITH CHECK (created_by = auth.uid() AND status IN ('draft', 'review'));
CREATE POLICY "briefs_update_leader" ON public.situation_briefs FOR UPDATE TO authenticated
  USING (public.is_leader(auth.uid())) WITH CHECK (public.is_leader(auth.uid()));

-- ───────────── Index ─────────────
CREATE INDEX idx_laphar_items_kpi ON public.laphar_items(report_date DESC, team_cluster, front);
CREATE INDEX idx_security_incidents_time ON public.security_incidents(occurred_at DESC, front);
CREATE INDEX idx_situation_briefs_period ON public.situation_briefs(period_end DESC, status);
