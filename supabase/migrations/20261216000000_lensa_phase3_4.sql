-- LENSA IMS — Phase 3–4: versioning laporan, penjagaan alur status, notifikasi, lampiran terenkripsi, realtime.

-- ───────────── Lampiran: metadata enkripsi per-file (envelope encryption, kunci master di env aplikasi) ─────────────
ALTER TABLE public.file_attachments
  ADD COLUMN IF NOT EXISTS enc_iv TEXT,
  ADD COLUMN IF NOT EXISTS enc_tag TEXT,
  ADD COLUMN IF NOT EXISTS enc_key_wrapped TEXT;

-- Bucket privat. Tanpa policy storage.objects → hanya service role (server) yang bisa akses.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('attachments', 'attachments', false, 10485760)
ON CONFLICT (id) DO NOTHING;

-- ───────────── Versioning laporan ─────────────
CREATE TABLE public.report_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES public.daily_reports(id) ON DELETE CASCADE,
  version INT NOT NULL,
  snapshot JSONB NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (report_id, version)
);
ALTER TABLE public.report_versions ENABLE ROW LEVEL SECURITY;
-- Subquery ke daily_reports sudah terfilter RLS-nya sendiri → versi hanya terlihat jika laporannya terlihat.
CREATE POLICY "report_versions_select" ON public.report_versions FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.daily_reports r WHERE r.id = report_id));
CREATE INDEX idx_report_versions_report ON public.report_versions(report_id, version DESC);

CREATE OR REPLACE FUNCTION public.snapshot_report()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v INT;
BEGIN
  SELECT COALESCE(MAX(version), 0) + 1 INTO v FROM public.report_versions WHERE report_id = NEW.id;
  INSERT INTO public.report_versions (report_id, version, snapshot, created_by)
  VALUES (NEW.id, v, to_jsonb(NEW), auth.uid());
  RETURN NEW;
END;
$$;
CREATE TRIGGER report_snapshot AFTER INSERT OR UPDATE ON public.daily_reports
  FOR EACH ROW EXECUTE FUNCTION public.snapshot_report();

-- ───────────── Penjagaan alur status laporan (defense-in-depth di atas API) ─────────────
CREATE OR REPLACE FUNCTION public.guard_report_status()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.user_role := public.get_user_role(auth.uid());
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT ((OLD.status, NEW.status) IN (
      ('draft','review'), ('review','draft'), ('review','approved'), ('approved','distributed'))) THEN
      RAISE EXCEPTION 'Transisi status % -> % tidak diizinkan', OLD.status, NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.status IN ('approved', 'distributed') AND COALESCE(r::text, '') NOT IN ('commander', 'super_admin') THEN
      RAISE EXCEPTION 'Hanya commander/super_admin yang dapat menyetujui atau mendistribusikan' USING ERRCODE = '42501';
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
CREATE TRIGGER report_guard BEFORE UPDATE ON public.daily_reports
  FOR EACH ROW EXECUTE FUNCTION public.guard_report_status();

-- ───────────── Notifikasi (distribusi laporan) ─────────────
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE INDEX idx_notifications_user ON public.notifications(user_id, created_at DESC);

-- ───────────── Pencarian ─────────────
CREATE INDEX idx_entity_profiles_name ON public.entity_profiles USING GIN (to_tsvector('simple', full_name || ' ' || COALESCE(bio, '')));
CREATE INDEX idx_intel_entries_title ON public.intel_entries USING GIN (to_tsvector('simple', title || ' ' || COALESCE(content, '')));

-- ───────────── Realtime: hanya sinyal perubahan; klien tetap membaca data lewat API ber-RLS ─────────────
DO $$
DECLARE t TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH t IN ARRAY ARRAY['intel_entries','network_nodes','network_edges','movement_waypoints','entity_profiles','daily_reports'] LOOP
      BEGIN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END;
    END LOOP;
  END IF;
END $$;
