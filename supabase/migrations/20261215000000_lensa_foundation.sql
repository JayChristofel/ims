-- LENSA IMS — Phase 1 foundation schema
-- Sumber: docs/LENSA IMS — Technical Documentation.md §3–4
--
-- Penyimpangan dari dokumen (disengaja):
--  * Kolom `classification` ditambahkan ke SEMUA tabel data, bukan hanya intel_entries,
--    supaya RLS "clearance >= classification" berlaku di seluruh tabel.
--  * Fungsi SECURITY DEFINER memakai `SET search_path = ''` (mencegah search_path hijack).
--  * audit_trigger_fn meng-cast ke enum audit_action (dokumen menghasilkan type error).
--  * Index GIST geospasial memerlukan PostGIS -> extension diaktifkan di bawah.
--  * Tabel login_attempts ditambahkan untuk account lockout (5 gagal -> 15 menit).

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

-- ───────────────────────── Enums ─────────────────────────
CREATE TYPE front_type AS ENUM ('politik', 'bersenjata', 'clandestine');
CREATE TYPE source_type AS ENUM ('tim_khusus', 'men_on_street', 'osint', 'surveilans_udara', 'koordinasi', 'sigint');
CREATE TYPE classification_level AS ENUM ('biasa', 'terbatas', 'rahasia', 'sangat_rahasia');
CREATE TYPE node_type AS ENUM ('person', 'organization', 'location', 'event', 'asset');
CREATE TYPE edge_type AS ENUM ('affiliation', 'communication', 'financial', 'kinship', 'command');
CREATE TYPE report_status AS ENUM ('draft', 'review', 'approved', 'distributed');
CREATE TYPE threat_level AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE user_role AS ENUM ('super_admin', 'commander', 'analyst', 'field_operator', 'viewer');
CREATE TYPE audit_action AS ENUM ('CREATE', 'READ', 'UPDATE', 'DELETE', 'EXPORT', 'LOGIN', 'LOGOUT');
CREATE TYPE reliability_rating AS ENUM ('A', 'B', 'C', 'D', 'E', 'F');
CREATE TYPE info_rating AS ENUM ('1', '2', '3', '4', '5', '6');

-- ───────────────────────── Tables ─────────────────────────
CREATE TABLE public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'viewer',
  clearance classification_level NOT NULL DEFAULT 'biasa',
  front_access front_type[] NOT NULL DEFAULT '{}',
  unit TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.intel_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  panel TEXT NOT NULL CHECK (panel IN ('network_map', 'movement', 'profiling', 'reporting')),
  front front_type NOT NULL,
  source source_type NOT NULL,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  reliability reliability_rating,
  info_quality info_rating,
  title TEXT NOT NULL,
  content TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.network_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  front front_type NOT NULL,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  node_type node_type NOT NULL,
  label TEXT NOT NULL,
  description TEXT,
  photo_url TEXT,
  properties JSONB NOT NULL DEFAULT '{}',
  position_x DOUBLE PRECISION,
  position_y DOUBLE PRECISION,
  intel_entry_id UUID REFERENCES public.intel_entries(id),
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.network_edges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  front front_type NOT NULL,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  source_node UUID NOT NULL REFERENCES public.network_nodes(id) ON DELETE CASCADE,
  target_node UUID NOT NULL REFERENCES public.network_nodes(id) ON DELETE CASCADE,
  edge_type edge_type NOT NULL,
  label TEXT,
  weight DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  evidence TEXT,
  intel_entry_id UUID REFERENCES public.intel_entries(id),
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.movement_waypoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  front front_type NOT NULL,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  entity_id UUID REFERENCES public.network_nodes(id),
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  altitude DOUBLE PRECISION,
  "timestamp" TIMESTAMPTZ NOT NULL,
  description TEXT,
  source source_type NOT NULL,
  evidence_url TEXT,
  intel_entry_id UUID REFERENCES public.intel_entries(id),
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.entity_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  node_id UUID UNIQUE REFERENCES public.network_nodes(id),
  front front_type NOT NULL,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  full_name TEXT NOT NULL,
  aliases TEXT[],
  bio TEXT,
  photo_url TEXT,
  threat_level threat_level NOT NULL DEFAULT 'low',
  affiliations JSONB NOT NULL DEFAULT '[]',
  timeline JSONB NOT NULL DEFAULT '[]',
  documents TEXT[],
  tags TEXT[],
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.daily_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date DATE NOT NULL,
  front front_type NOT NULL,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  status report_status NOT NULL DEFAULT 'draft',
  content_politik TEXT,
  content_bersenjata TEXT,
  content_clandestine TEXT,
  summary TEXT,
  attachments TEXT[],
  reviewed_by UUID REFERENCES auth.users(id),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action audit_action NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id UUID,
  old_value JSONB,
  new_value JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.file_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL,
  resource_id UUID NOT NULL,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT,
  mime_type TEXT,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  front front_type NOT NULL,
  uploaded_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Account lockout: hanya diakses service role (RLS aktif tanpa policy).
CREATE TABLE public.login_attempts (
  email TEXT PRIMARY KEY,
  failed_count INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ───────────────────────── Helper functions ─────────────────────────
CREATE OR REPLACE FUNCTION public.get_user_role(uid UUID)
RETURNS user_role LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT role FROM public.user_profiles WHERE id = uid AND is_active;
$$;

CREATE OR REPLACE FUNCTION public.get_user_clearance(uid UUID)
RETURNS classification_level LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT clearance FROM public.user_profiles WHERE id = uid AND is_active;
$$;

CREATE OR REPLACE FUNCTION public.get_clearance_num(c classification_level)
RETURNS INT LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE c
    WHEN 'biasa' THEN 1
    WHEN 'terbatas' THEN 2
    WHEN 'rahasia' THEN 3
    WHEN 'sangat_rahasia' THEN 4
  END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_front_access(uid UUID)
RETURNS front_type[] LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT COALESCE(front_access, '{}') FROM public.user_profiles WHERE id = uid AND is_active;
$$;

-- Satu titik keputusan baca: clearance cukup DAN front diizinkan (atau commander/super_admin).
CREATE OR REPLACE FUNCTION public.can_read(row_front front_type, row_class classification_level)
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT COALESCE(
    public.get_clearance_num(public.get_user_clearance(auth.uid())) >= public.get_clearance_num(row_class)
    AND (
      row_front = ANY (public.get_user_front_access(auth.uid()))
      OR public.get_user_role(auth.uid()) IN ('super_admin', 'commander')
    ),
    false
  );
$$;

-- Tulis: analyst (front yang ditugaskan), field_operator (hanya INSERT), super_admin.
CREATE OR REPLACE FUNCTION public.can_write(row_front front_type, row_class classification_level)
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
  SELECT COALESCE(
    public.get_user_role(auth.uid()) IN ('super_admin', 'analyst', 'field_operator')
    AND public.get_clearance_num(public.get_user_clearance(auth.uid())) >= public.get_clearance_num(row_class)
    AND (
      row_front = ANY (public.get_user_front_access(auth.uid()))
      OR public.get_user_role(auth.uid()) = 'super_admin'
    ),
    false
  );
$$;

-- ───────────────────────── Triggers ─────────────────────────
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.audit_trigger_fn()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  hdrs JSONB := COALESCE(NULLIF(current_setting('request.headers', true), ''), '{}')::jsonb;
  ip   INET;
BEGIN
  BEGIN
    ip := NULLIF(split_part(hdrs ->> 'x-forwarded-for', ',', 1), '')::inet;
  EXCEPTION WHEN OTHERS THEN
    ip := NULL;
  END;

  INSERT INTO public.audit_logs (user_id, action, resource_type, resource_id, old_value, new_value, ip_address, user_agent)
  VALUES (
    auth.uid(),
    (CASE TG_OP WHEN 'INSERT' THEN 'CREATE' WHEN 'UPDATE' THEN 'UPDATE' ELSE 'DELETE' END)::public.audit_action,
    TG_TABLE_NAME,
    COALESCE((CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END ->> 'id')::uuid, NULL),
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) END,
    ip,
    hdrs ->> 'user-agent'
  );
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Profil otomatis (viewer, clearance biasa, tanpa front) saat user dibuat; admin menaikkan hak akses.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.user_profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)));
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['user_profiles','intel_entries','network_nodes','entity_profiles','daily_reports'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at()', 'touch_' || t, t);
  END LOOP;

  FOREACH t IN ARRAY ARRAY['user_profiles','intel_entries','network_nodes','network_edges','movement_waypoints','entity_profiles','daily_reports','file_attachments'] LOOP
    EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_fn()', 'audit_' || t, t);
  END LOOP;
END $$;

-- ───────────────────────── Row-Level Security ─────────────────────────
ALTER TABLE public.user_profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intel_entries       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.network_nodes       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.network_edges       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movement_waypoints  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_profiles     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_reports       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_attachments    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_attempts      ENABLE ROW LEVEL SECURITY;

-- user_profiles: baca milik sendiri; super_admin kelola semua. Tidak ada UPDATE untuk user biasa
-- (mencegah eskalasi role/clearance sendiri).
CREATE POLICY "profiles_select" ON public.user_profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.get_user_role(auth.uid()) = 'super_admin');
CREATE POLICY "profiles_admin_write" ON public.user_profiles FOR ALL TO authenticated
  USING (public.get_user_role(auth.uid()) = 'super_admin')
  WITH CHECK (public.get_user_role(auth.uid()) = 'super_admin');

-- audit_logs: hanya super_admin yang boleh membaca; tidak ada policy tulis (trigger SECURITY DEFINER).
CREATE POLICY "audit_admin_read" ON public.audit_logs FOR SELECT TO authenticated
  USING (public.get_user_role(auth.uid()) = 'super_admin');

-- Tabel data: pola yang sama.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['intel_entries','network_nodes','network_edges','movement_waypoints','entity_profiles','daily_reports','file_attachments'] LOOP
    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I FOR SELECT TO authenticated
        USING (public.can_read(front, classification))$f$, t || '_select', t);

    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I FOR INSERT TO authenticated
        WITH CHECK (public.can_write(front, classification) AND %3$I = auth.uid())$f$,
        t || '_insert', t, CASE WHEN t = 'file_attachments' THEN 'uploaded_by' ELSE 'created_by' END);

    -- UPDATE/DELETE: pemilik (bukan field_operator) atau super_admin.
    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I FOR UPDATE TO authenticated
        USING (
          (%3$I = auth.uid() AND public.get_user_role(auth.uid()) = 'analyst' AND public.can_write(front, classification))
          OR public.get_user_role(auth.uid()) = 'super_admin')
        WITH CHECK (public.can_write(front, classification))$f$,
        t || '_update', t, CASE WHEN t = 'file_attachments' THEN 'uploaded_by' ELSE 'created_by' END);

    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I FOR DELETE TO authenticated
        USING (
          (%3$I = auth.uid() AND public.get_user_role(auth.uid()) = 'analyst' AND public.can_write(front, classification))
          OR public.get_user_role(auth.uid()) = 'super_admin')$f$,
        t || '_delete', t, CASE WHEN t = 'file_attachments' THEN 'uploaded_by' ELSE 'created_by' END);
  END LOOP;
END $$;

-- Commander boleh menyetujui laporan (status review -> approved).
CREATE POLICY "daily_reports_commander_approve" ON public.daily_reports FOR UPDATE TO authenticated
  USING (public.get_user_role(auth.uid()) = 'commander' AND public.can_read(front, classification))
  WITH CHECK (public.get_user_role(auth.uid()) = 'commander' AND status IN ('approved', 'distributed'));

-- Baris yang sudah di-approve/distributed tidak bisa diubah oleh analyst (integritas laporan).
-- (ditegakkan di API layer Phase 3; ditandai di sini sebagai catatan desain)

-- ───────────────────────── Indexes ─────────────────────────
CREATE INDEX idx_intel_entries_panel_front    ON public.intel_entries(panel, front);
CREATE INDEX idx_intel_entries_source         ON public.intel_entries(source);
CREATE INDEX idx_intel_entries_classification ON public.intel_entries(classification);
CREATE INDEX idx_intel_entries_created_at     ON public.intel_entries(created_at DESC);
CREATE INDEX idx_network_nodes_front          ON public.network_nodes(front);
CREATE INDEX idx_network_edges_nodes          ON public.network_edges(source_node, target_node);
CREATE INDEX idx_movement_waypoints_entity    ON public.movement_waypoints(entity_id, "timestamp");
CREATE INDEX idx_movement_waypoints_geo       ON public.movement_waypoints
  USING GIST (extensions.ST_SetSRID(extensions.ST_MakePoint(longitude, latitude), 4326));
CREATE INDEX idx_entity_profiles_threat       ON public.entity_profiles(threat_level);
CREATE INDEX idx_daily_reports_date           ON public.daily_reports(report_date DESC, front);
CREATE INDEX idx_audit_logs_user              ON public.audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_resource          ON public.audit_logs(resource_type, resource_id);
CREATE INDEX idx_file_attachments_resource    ON public.file_attachments(resource_type, resource_id);

-- ───────────────────────── Dashboard overview ─────────────────────────
-- SECURITY INVOKER (default): seluruh agregat tunduk pada RLS pemanggil — user hanya menghitung baris yang boleh dibacanya.
CREATE OR REPLACE FUNCTION public.intel_overview(p_front front_type)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'entries',        (SELECT count(*) FROM public.intel_entries WHERE front = p_front),
    'entriesLast24h', (SELECT count(*) FROM public.intel_entries WHERE front = p_front AND created_at > now() - interval '24 hours'),
    'nodes',          (SELECT count(*) FROM public.network_nodes WHERE front = p_front),
    'waypoints',      (SELECT count(*) FROM public.movement_waypoints WHERE front = p_front),
    'pendingReports', (SELECT count(*) FROM public.daily_reports WHERE front = p_front AND status = 'review'),
    'bySource', COALESCE(
      (SELECT jsonb_object_agg(source, n)
         FROM (SELECT source, count(*) AS n FROM public.intel_entries WHERE front = p_front GROUP BY source) s),
      '{}'::jsonb)
  );
$$;

CREATE OR REPLACE FUNCTION public.intel_front_counts()
RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT COALESCE(jsonb_object_agg(front, n), '{}'::jsonb)
  FROM (
    SELECT front, count(*) AS n
    FROM public.intel_entries
    WHERE created_at > now() - interval '24 hours'
    GROUP BY front
  ) c;
$$;

REVOKE ALL ON FUNCTION public.intel_overview(front_type), public.intel_front_counts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.intel_overview(front_type), public.intel_front_counts() TO authenticated;
