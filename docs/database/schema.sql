-- ════════════════════════════════════════════════════════════════════════════
-- LENSA IMS — Rancangan skema database
-- Target   : PostgreSQL 16+ di server sendiri (tanpa Supabase).
-- Status   : RANCANGAN. Belum diterapkan ke database mana pun dan bukan migrasi;
--            aplikasi masih berjalan di mode UI (data fiktif).
-- Penjelasan: docs/database/LENSA-Database-Design.md
-- ════════════════════════════════════════════════════════════════════════════

BEGIN;

CREATE EXTENSION IF NOT EXISTS citext;    -- email tidak peka huruf besar/kecil
CREATE EXTENSION IF NOT EXISTS pg_trgm;   -- pencarian nama/teks bebas (ILIKE cepat)

CREATE SCHEMA IF NOT EXISTS app;          -- fungsi bantu keamanan (RLS)

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Enum (nilai tetap yang dipakai UI)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TYPE front_type           AS ENUM ('politik', 'bersenjata', 'clandestine');
-- Urutan enum = urutan tingkat, sehingga `klasifikasi <= clearance` langsung bisa dibandingkan.
CREATE TYPE classification_level AS ENUM ('biasa', 'terbatas', 'rahasia', 'sangat_rahasia');
CREATE TYPE reliability_rating   AS ENUM ('A', 'B', 'C', 'D', 'E', 'F');
CREATE TYPE info_rating          AS ENUM ('1', '2', '3', '4', '5', '6');
CREATE TYPE node_type            AS ENUM ('person', 'organization', 'location', 'event', 'asset');
CREATE TYPE edge_type            AS ENUM ('affiliation', 'communication', 'financial', 'kinship', 'command');
CREATE TYPE threat_level         AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE report_status        AS ENUM ('draft', 'review', 'approved', 'distributed');
CREATE TYPE laphar_status        AS ENUM ('draft', 'submitted', 'forwarded');
CREATE TYPE laphar_substance     AS ENUM ('pergerakan', 'konsolidasi', 'pengadaan_senamu', 'bahan_makanan',
                                          'pendanaan', 'aksi_gangguan', 'provokasi_media', 'lainnya');
CREATE TYPE incident_method      AS ENUM ('penembakan', 'penyerangan_senjata_tajam', 'pembakaran', 'penghadangan',
                                          'penyanderaan', 'peledakan', 'perusakan', 'ancaman_intimidasi', 'lainnya');
CREATE TYPE attachment_kind      AS ENUM ('photo', 'video', 'document');
CREATE TYPE user_status          AS ENUM ('pending', 'active', 'suspended');
CREATE TYPE audit_action         AS ENUM ('CREATE', 'READ', 'UPDATE', 'DELETE', 'EXPORT', 'LOGIN', 'LOGOUT');
CREATE TYPE intel_panel          AS ENUM ('network_map', 'movement', 'profiling', 'reporting', 'security_incidents');
CREATE TYPE target_link_role     AS ENUM ('key_figure', 'mentioned');

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Data acuan
-- ─────────────────────────────────────────────────────────────────────────────

-- Tim = sumber input. Tabel (bukan enum) karena daftarnya sudah dua kali berubah (6 → 3 → 7).
CREATE TABLE teams (
  code        text PRIMARY KEY CHECK (code ~ '^[a-z0-9_]{2,20}$'),
  label       text NOT NULL,
  short_label text NOT NULL,
  kind        text NOT NULL,
  color       char(7) NOT NULL CHECK (color ~ '^#[0-9a-f]{6}$'),
  icon        text,
  sort_order  smallint NOT NULL DEFAULT 0,
  is_active   boolean NOT NULL DEFAULT true
);

CREATE TABLE provinces (
  id   smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE
);

CREATE TABLE regencies (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  province_id smallint NOT NULL REFERENCES provinces(id),
  name        text NOT NULL,
  capital     text,
  latitude    double precision CHECK (latitude BETWEEN -90 AND 90),
  longitude   double precision CHECK (longitude BETWEEN -180 AND 180),
  UNIQUE (province_id, name)
);

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Pengguna, peran & izin, sesi (login/sign up sendiri, tanpa Supabase Auth)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE roles (
  id          text PRIMARY KEY CHECK (id ~ '^[a-z0-9_]{2,40}$'),
  label       text NOT NULL,
  description text NOT NULL DEFAULT '',
  is_system   boolean NOT NULL DEFAULT false,   -- peran bawaan tidak bisa dihapus
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE permissions (
  id     text PRIMARY KEY,                      -- mis. 'reporting.approve'
  module text NOT NULL,
  action text NOT NULL CHECK (action IN ('view', 'create', 'edit', 'delete', 'approve')),
  UNIQUE (module, action),
  CHECK (id = module || '.' || action)
);

CREATE TABLE role_permissions (
  role_id       text NOT NULL REFERENCES roles(id) ON DELETE CASCADE ON UPDATE CASCADE,
  permission_id text NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE users (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email               citext NOT NULL UNIQUE CHECK (length(email) <= 254),
  full_name           text NOT NULL CHECK (length(full_name) BETWEEN 1 AND 120),
  role_id             text NOT NULL DEFAULT 'viewer' REFERENCES roles(id) ON UPDATE CASCADE,
  clearance           classification_level NOT NULL DEFAULT 'biasa',
  front_access        front_type[] NOT NULL DEFAULT '{}',
  team_code           text REFERENCES teams(code) ON UPDATE CASCADE,  -- null = pimpinan lintas tim
  unit                text CHECK (length(unit) <= 120),
  status              user_status NOT NULL DEFAULT 'pending',          -- hasil sign up menunggu aktivasi admin
  approved_by         uuid REFERENCES users(id) ON DELETE SET NULL,
  approved_at         timestamptz,
  last_login_at       timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_users_role ON users(role_id);
CREATE INDEX idx_users_team ON users(team_code);

-- Kredensial dipisah: peran aplikasi (lensa_app) sama sekali tidak bisa membacanya.
CREATE TABLE user_credentials (
  user_id             uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  password_hash       text NOT NULL,          -- argon2id (string PHC); tidak pernah teks asli
  password_changed_at timestamptz NOT NULL DEFAULT now(),
  mfa_secret_enc      bytea,                  -- rahasia TOTP, terenkripsi kunci aplikasi
  mfa_enabled_at      timestamptz
);

CREATE TABLE mfa_recovery_codes (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  used_at   timestamptz
);
CREATE INDEX idx_mfa_recovery_user ON mfa_recovery_codes(user_id) WHERE used_at IS NULL;

CREATE TABLE user_sessions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash      bytea NOT NULL UNIQUE,      -- SHA-256 token cookie; token asli hanya di browser
  mfa_verified_at timestamptz,                -- null = baru lolos kata sandi (langkah 1 dari 2)
  ip_address      inet,
  user_agent      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  last_seen_at    timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL,
  revoked_at      timestamptz
);
CREATE INDEX idx_sessions_user ON user_sessions(user_id) WHERE revoked_at IS NULL;

-- Penguncian akun: 5 gagal → terkunci 15 menit (lib/auth/lockout.ts).
CREATE TABLE login_attempts (
  email          citext PRIMARY KEY,
  failed_count   integer NOT NULL DEFAULT 0 CHECK (failed_count >= 0),
  locked_until   timestamptz,
  last_failed_at timestamptz
);

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Entri intel (umpan "entri terbaru" di Dashboard & penghitung front)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE intel_entries (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  panel          intel_panel NOT NULL,
  front          front_type NOT NULL,
  source_team    text NOT NULL REFERENCES teams(code) ON UPDATE CASCADE,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  reliability    reliability_rating,
  info_quality   info_rating,
  title          text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  content        text,
  metadata       jsonb NOT NULL DEFAULT '{}',
  created_by     uuid NOT NULL REFERENCES users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_intel_front_time ON intel_entries(front, created_at DESC);
CREATE INDEX idx_intel_search ON intel_entries USING gin (to_tsvector('simple', title || ' ' || coalesce(content, '')));

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Peta Jaringan: entitas (node) & relasi (edge)
--    Node person/organization = "Sasaran" (Perorangan / Organisasi).
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE network_nodes (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  front          front_type NOT NULL,
  node_type      node_type NOT NULL,
  label          text NOT NULL CHECK (length(label) BETWEEN 1 AND 120),
  description    text CHECK (length(description) <= 2000),
  position_x     double precision,
  position_y     double precision,
  source_team    text NOT NULL REFERENCES teams(code) ON UPDATE CASCADE,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  reliability    reliability_rating,
  info_quality   info_rating,
  intel_entry_id uuid REFERENCES intel_entries(id) ON DELETE SET NULL,
  created_by     uuid NOT NULL REFERENCES users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, front)                          -- target FK komposit: relasi/jejak/profil wajib satu front
);
CREATE INDEX idx_nodes_front_type ON network_nodes(front, node_type);
CREATE INDEX idx_nodes_label_trgm ON network_nodes USING gin (label gin_trgm_ops);

CREATE TABLE network_edges (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  front          front_type NOT NULL,
  source_node    uuid NOT NULL,
  target_node    uuid NOT NULL,
  edge_type      edge_type NOT NULL,
  label          text CHECK (length(label) <= 120),
  weight         double precision NOT NULL DEFAULT 1 CHECK (weight BETWEEN 0.1 AND 10),
  evidence       text CHECK (length(evidence) <= 2000),
  source_team    text NOT NULL REFERENCES teams(code) ON UPDATE CASCADE,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  reliability    reliability_rating,
  info_quality   info_rating,
  intel_entry_id uuid REFERENCES intel_entries(id) ON DELETE SET NULL,
  created_by     uuid NOT NULL REFERENCES users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (source_node <> target_node),
  FOREIGN KEY (source_node, front) REFERENCES network_nodes(id, front) ON DELETE CASCADE,
  FOREIGN KEY (target_node, front) REFERENCES network_nodes(id, front) ON DELETE CASCADE
);
CREATE INDEX idx_edges_source ON network_edges(source_node);
CREATE INDEX idx_edges_target ON network_edges(target_node);

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. Mapping Pergerakan: jejak per orang
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE movement_waypoints (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  front          front_type NOT NULL,
  entity_id      uuid NOT NULL,               -- node person (dicek trigger)
  latitude       double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude      double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  altitude       double precision,
  recorded_at    timestamptz NOT NULL,        -- waktu orang berada di titik itu
  description    text CHECK (length(description) <= 2000),
  evidence_url   text CHECK (evidence_url ~* '^https?://' AND length(evidence_url) <= 2000),
  source_team    text NOT NULL REFERENCES teams(code) ON UPDATE CASCADE,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  reliability    reliability_rating,
  info_quality   info_rating,
  intel_entry_id uuid REFERENCES intel_entries(id) ON DELETE SET NULL,
  created_by     uuid NOT NULL REFERENCES users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (entity_id, front) REFERENCES network_nodes(id, front) ON DELETE CASCADE
);
CREATE INDEX idx_waypoints_entity_time ON movement_waypoints(entity_id, recorded_at DESC);
CREATE INDEX idx_waypoints_front_time ON movement_waypoints(front, recorded_at DESC);

-- Pilihan "Sasaran Prioritas" per pengguna (filter sidebar & halaman Perbandingan).
CREATE TABLE user_target_selections (
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  node_id    uuid NOT NULL REFERENCES network_nodes(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, node_id)
);

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. Lampiran (foto, video, dokumen) — isi file terenkripsi di penyimpanan server
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE attachments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind            attachment_kind NOT NULL,
  file_name       text NOT NULL CHECK (length(file_name) BETWEEN 1 AND 255),
  mime_type       text NOT NULL,
  byte_size       bigint NOT NULL CHECK (byte_size > 0),
  sha256          bytea NOT NULL CHECK (length(sha256) = 32),
  storage_key     text NOT NULL UNIQUE,       -- nama acak (UUID); nama asli hanya metadata
  enc_iv          bytea NOT NULL,             -- AES-256-GCM: kunci data per file, dibungkus kunci master
  enc_tag         bytea NOT NULL,
  enc_key_wrapped bytea NOT NULL,
  front           front_type NOT NULL,
  classification  classification_level NOT NULL DEFAULT 'terbatas',
  -- Tepat satu induk (diisi FK di bagian 12 setelah tabel induk dibuat).
  daily_report_id uuid,
  laphar_item_id  uuid,
  profile_id      uuid,
  incident_id     uuid,
  intel_entry_id  uuid,
  uploaded_by     uuid NOT NULL REFERENCES users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(daily_report_id, laphar_item_id, profile_id, incident_id, intel_entry_id) = 1),
  -- Batas ukuran sama dengan lib/media.ts: Anteseden 100 MB, video 50 MB, lainnya 10 MB.
  CHECK (CASE
           WHEN profile_id IS NOT NULL THEN byte_size <= 104857600
           WHEN kind = 'video'         THEN byte_size <= 52428800
           ELSE                             byte_size <= 10485760
         END)
);
CREATE INDEX idx_att_report  ON attachments(daily_report_id) WHERE daily_report_id IS NOT NULL;
CREATE INDEX idx_att_laphar  ON attachments(laphar_item_id)  WHERE laphar_item_id IS NOT NULL;
CREATE INDEX idx_att_profile ON attachments(profile_id)      WHERE profile_id IS NOT NULL;
CREATE INDEX idx_att_incident ON attachments(incident_id)    WHERE incident_id IS NOT NULL;
CREATE INDEX idx_att_intel   ON attachments(intel_entry_id)  WHERE intel_entry_id IS NOT NULL;

-- ─────────────────────────────────────────────────────────────────────────────
-- 8. Anteseden / Profiling
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE entity_profiles (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  front               front_type NOT NULL,
  node_id             uuid UNIQUE,            -- node person/organization; null = belum masuk Peta Jaringan
  full_name           text NOT NULL CHECK (length(full_name) BETWEEN 1 AND 160),
  aliases             text[] NOT NULL DEFAULT '{}' CHECK (cardinality(aliases) <= 20),
  bio                 text CHECK (length(bio) <= 8000),
  threat_level        threat_level NOT NULL DEFAULT 'low',
  photo_attachment_id uuid REFERENCES attachments(id) ON DELETE SET NULL,
  needs_completion    boolean NOT NULL DEFAULT false,  -- profil ringkas dari Mapping Pergerakan
  tags                text[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 30),
  classification      classification_level NOT NULL DEFAULT 'terbatas',
  created_by          uuid NOT NULL REFERENCES users(id),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (node_id, front) REFERENCES network_nodes(id, front) ON DELETE SET NULL (node_id)
);
CREATE INDEX idx_profiles_front_threat ON entity_profiles(front, threat_level);
CREATE INDEX idx_profiles_name_trgm ON entity_profiles USING gin (full_name gin_trgm_ops);
CREATE INDEX idx_profiles_aliases ON entity_profiles USING gin (aliases);
CREATE INDEX idx_profiles_tags ON entity_profiles USING gin (tags);

CREATE TABLE profile_affiliations (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id           uuid NOT NULL REFERENCES entity_profiles(id) ON DELETE CASCADE,
  organization_node_id uuid REFERENCES network_nodes(id) ON DELETE SET NULL,  -- bila organisasinya ada di jaringan
  name                 text NOT NULL CHECK (length(name) BETWEEN 1 AND 160),
  role                 text CHECK (length(role) <= 120),
  sort_order           smallint NOT NULL DEFAULT 0
);
CREATE INDEX idx_affiliations_profile ON profile_affiliations(profile_id, sort_order);

-- Timeline aktivitas: tanggal wajib, jam & koordinat opsional (seperti waypoint).
CREATE TABLE profile_timeline_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id  uuid NOT NULL REFERENCES entity_profiles(id) ON DELETE CASCADE,
  event_date  date NOT NULL,
  event_at    timestamptz,
  latitude    double precision CHECK (latitude BETWEEN -90 AND 90),
  longitude   double precision CHECK (longitude BETWEEN -180 AND 180),
  description text NOT NULL CHECK (length(description) BETWEEN 1 AND 1000),
  created_by  uuid NOT NULL REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK ((latitude IS NULL) = (longitude IS NULL))
);
CREATE INDEX idx_timeline_profile ON profile_timeline_events(profile_id, event_date DESC);

-- ─────────────────────────────────────────────────────────────────────────────
-- 9. Pelaporan Harian
-- ─────────────────────────────────────────────────────────────────────────────

-- 9a. Laporan harian kompilasi per front, alur Draft → Review → Disetujui → Terdistribusi.
CREATE TABLE daily_reports (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  front          front_type NOT NULL,
  report_date    date NOT NULL,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  status         report_status NOT NULL DEFAULT 'draft',
  content        text NOT NULL DEFAULT '' CHECK (length(content) <= 50000),
  summary        text CHECK (length(summary) <= 4000),
  submitted_by   uuid REFERENCES users(id),
  submitted_at   timestamptz,
  approved_by    uuid REFERENCES users(id),
  approved_at    timestamptz,
  distributed_by uuid REFERENCES users(id),
  distributed_at timestamptz,
  created_by     uuid NOT NULL REFERENCES users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (front, report_date)
);
CREATE INDEX idx_reports_front_date ON daily_reports(front, report_date DESC);

CREATE TABLE report_versions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id      uuid NOT NULL REFERENCES daily_reports(id) ON DELETE CASCADE,
  version        integer NOT NULL CHECK (version > 0),
  status         report_status NOT NULL,
  classification classification_level NOT NULL,
  content        text NOT NULL,
  summary        text,
  created_by     uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (report_id, version)
);

-- 9b. Butir laporan harian (satu baris rekap), sumber KPI & produktivitas personil.
CREATE TABLE laphar_import_batches (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  front       front_type NOT NULL,
  file_name   text NOT NULL,
  row_count   integer NOT NULL CHECK (row_count BETWEEN 1 AND 2000),
  imported_by uuid NOT NULL REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE laphar_items (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  front             front_type NOT NULL,
  report_date       date NOT NULL,
  team_code         text NOT NULL REFERENCES teams(code) ON UPDATE CASCADE,  -- tim = sumber input
  officer_code      text NOT NULL CHECK (length(officer_code) BETWEEN 1 AND 40),
  officer_user_id   uuid REFERENCES users(id) ON DELETE SET NULL,           -- bila petugas punya akun
  informant         text CHECK (length(informant) <= 200),
  key_figure        text CHECK (length(key_figure) <= 200),                 -- Tokoh YDM / Sasaran Antara (teks asli)
  location_name     text CHECK (length(location_name) <= 160),
  substance_primary laphar_substance NOT NULL,
  substances        laphar_substance[] NOT NULL,
  substance_note    text CHECK (length(substance_note) <= 500),
  summary           text NOT NULL CHECK (length(summary) BETWEEN 1 AND 4000),
  remarks           text CHECK (length(remarks) <= 1000),
  classification    classification_level NOT NULL CHECK (classification <> 'biasa'),
  reliability       reliability_rating,
  info_quality      info_rating,
  status            laphar_status NOT NULL DEFAULT 'draft',
  submitted_at      timestamptz,
  forwarded_at      timestamptz,
  forwarded_to      text CHECK (length(forwarded_to) <= 160),
  forwarded_by      uuid REFERENCES users(id),
  import_batch_id   uuid REFERENCES laphar_import_batches(id) ON DELETE SET NULL,
  created_by        uuid NOT NULL REFERENCES users(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (cardinality(substances) BETWEEN 1 AND 8),
  CHECK (substance_primary = ANY (substances)),
  CHECK (NOT ('lainnya' = ANY (substances)) OR substance_note IS NOT NULL),
  CHECK (status <> 'forwarded' OR (forwarded_at IS NOT NULL AND forwarded_to IS NOT NULL))
);
CREATE INDEX idx_laphar_front_date ON laphar_items(front, report_date DESC);
CREATE INDEX idx_laphar_team_date ON laphar_items(team_code, report_date);
CREATE INDEX idx_laphar_officer ON laphar_items(officer_code, report_date);
CREATE INDEX idx_laphar_substances ON laphar_items USING gin (substances);
CREATE INDEX idx_laphar_summary_trgm ON laphar_items USING gin (summary gin_trgm_ops);

-- Kaitan butir ke sasaran (tokoh/kelompok yang disebut). Menggantikan pencocokan lewat nama.
CREATE TABLE laphar_item_targets (
  laphar_item_id uuid NOT NULL REFERENCES laphar_items(id) ON DELETE CASCADE,
  node_id        uuid NOT NULL REFERENCES network_nodes(id) ON DELETE CASCADE,
  role           target_link_role NOT NULL DEFAULT 'mentioned',
  PRIMARY KEY (laphar_item_id, node_id, role)
);
CREATE INDEX idx_laphar_targets_node ON laphar_item_targets(node_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 10. Aksi Gangguan Keamanan
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE security_incidents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  front            front_type NOT NULL,
  occurred_at      timestamptz NOT NULL,
  location_name    text NOT NULL CHECK (length(location_name) BETWEEN 1 AND 160),
  district         text CHECK (length(district) <= 120),
  regency_id       integer NOT NULL REFERENCES regencies(id),   -- provinsi diturunkan dari kabupaten
  latitude         double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude        double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  method           incident_method NOT NULL,
  method_note      text CHECK (length(method_note) <= 300),
  victims_security integer NOT NULL DEFAULT 0 CHECK (victims_security BETWEEN 0 AND 10000),
  victims_migrant  integer NOT NULL DEFAULT 0 CHECK (victims_migrant BETWEEN 0 AND 10000),
  victims_oap      integer NOT NULL DEFAULT 0 CHECK (victims_oap BETWEEN 0 AND 10000),
  chronology       text CHECK (length(chronology) <= 4000),
  laphar_item_id   uuid REFERENCES laphar_items(id) ON DELETE SET NULL,
  source_team      text NOT NULL REFERENCES teams(code) ON UPDATE CASCADE,
  classification   classification_level NOT NULL DEFAULT 'rahasia',
  reliability      reliability_rating,
  info_quality     info_rating,
  created_by       uuid NOT NULL REFERENCES users(id),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CHECK (method <> 'lainnya' OR method_note IS NOT NULL)
);
CREATE INDEX idx_incidents_front_time ON security_incidents(front, occurred_at DESC);
CREATE INDEX idx_incidents_regency ON security_incidents(regency_id, occurred_at DESC);

-- Pelaku: tertaut ke node organisasi/orang bila ada; nama asli selalu disimpan.
CREATE TABLE incident_perpetrators (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES security_incidents(id) ON DELETE CASCADE,
  node_id     uuid REFERENCES network_nodes(id) ON DELETE SET NULL,
  name        text NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  UNIQUE (incident_id, name)
);
CREATE INDEX idx_perpetrators_node ON incident_perpetrators(node_id);
CREATE INDEX idx_perpetrators_name ON incident_perpetrators(lower(name));

-- ─────────────────────────────────────────────────────────────────────────────
-- 11. Bangsit (Bangun Situasi)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE bangsit_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title           text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  period_start    date NOT NULL,
  period_end      date NOT NULL,
  fronts          front_type[] NOT NULL CHECK (cardinality(fronts) >= 1),
  team_codes      text[] NOT NULL CHECK (cardinality(team_codes) >= 1),
  target_node_ids uuid[] NOT NULL DEFAULT '{}',   -- filter sasaran saat disusun (kosong = semua)
  status          report_status NOT NULL DEFAULT 'draft',
  version         integer NOT NULL DEFAULT 1,
  classification  classification_level NOT NULL DEFAULT 'rahasia',
  alarm           text CHECK (length(alarm) <= 2000),
  conclusion      text CHECK (length(conclusion) <= 2000),
  insights        text[] NOT NULL DEFAULT '{}' CHECK (cardinality(insights) <= 8),
  snapshot        jsonb NOT NULL,                 -- angka dibekukan (BangsitSnapshotDto) agar PDF/Excel tidak berubah
  created_by      uuid NOT NULL REFERENCES users(id),
  submitted_at    timestamptz,
  approved_by     uuid REFERENCES users(id),
  approved_at     timestamptz,
  distributed_at  timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (period_end >= period_start)
);
CREATE INDEX idx_bangsit_period ON bangsit_reports(period_end DESC);

CREATE TABLE bangsit_versions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bangsit_id uuid NOT NULL REFERENCES bangsit_reports(id) ON DELETE CASCADE,
  version    integer NOT NULL,
  status     report_status NOT NULL,
  title      text NOT NULL,
  alarm      text,
  conclusion text,
  insights   text[] NOT NULL,
  snapshot   jsonb NOT NULL,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bangsit_id, version)
);

-- ─────────────────────────────────────────────────────────────────────────────
-- 12. Induk lampiran (FK ditunda sampai semua tabel induk ada)
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE attachments
  ADD FOREIGN KEY (daily_report_id) REFERENCES daily_reports(id)      ON DELETE CASCADE,
  ADD FOREIGN KEY (laphar_item_id)  REFERENCES laphar_items(id)       ON DELETE CASCADE,
  ADD FOREIGN KEY (profile_id)      REFERENCES entity_profiles(id)    ON DELETE CASCADE,
  ADD FOREIGN KEY (incident_id)     REFERENCES security_incidents(id) ON DELETE CASCADE,
  ADD FOREIGN KEY (intel_entry_id)  REFERENCES intel_entries(id)      ON DELETE CASCADE;

-- ─────────────────────────────────────────────────────────────────────────────
-- 13. Notifikasi & audit
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       text NOT NULL DEFAULT 'info',     -- mis. report_distributed, laphar_forwarded, account_approved
  title      text NOT NULL,
  body       text,
  link       text,
  read_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications(user_id) WHERE read_at IS NULL;

CREATE TABLE audit_logs (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at    timestamptz NOT NULL DEFAULT now(),
  user_id       uuid REFERENCES users(id) ON DELETE SET NULL,
  action        audit_action NOT NULL,
  resource_type text NOT NULL CHECK (resource_type ~ '^[a-z_]{1,60}$'),
  resource_id   uuid,
  old_value     jsonb,
  new_value     jsonb,
  ip_address    inet,
  user_agent    text
);
CREATE INDEX idx_audit_time ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_user ON audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_action ON audit_logs(action, created_at DESC);

-- ─────────────────────────────────────────────────────────────────────────────
-- 14. Trigger
-- ─────────────────────────────────────────────────────────────────────────────
CREATE FUNCTION app.current_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

CREATE FUNCTION app.set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['roles', 'users', 'intel_entries', 'network_nodes', 'network_edges', 'movement_waypoints',
                           'entity_profiles', 'daily_reports', 'laphar_items', 'security_incidents', 'bangsit_reports'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION app.set_updated_at()', t || '_updated_at', t);
  END LOOP;
END $$;

-- Jenis node yang boleh ditunjuk: jejak → person; profil → person/organization.
CREATE FUNCTION app.assert_node_type() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  col text := TG_ARGV[0];
  wanted node_type[] := TG_ARGV[1]::node_type[];
  target uuid := (to_jsonb(NEW) ->> col)::uuid;
  actual node_type;
BEGIN
  IF target IS NULL THEN RETURN NEW; END IF;
  SELECT n.node_type INTO actual FROM network_nodes n WHERE n.id = target;
  IF actual IS NULL OR NOT actual = ANY (wanted) THEN
    RAISE EXCEPTION '% harus menunjuk node bertipe %', col, wanted USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER waypoint_entity_is_person BEFORE INSERT OR UPDATE OF entity_id ON movement_waypoints
  FOR EACH ROW EXECUTE FUNCTION app.assert_node_type('entity_id', '{person}');
CREATE TRIGGER profile_node_is_target BEFORE INSERT OR UPDATE OF node_id ON entity_profiles
  FOR EACH ROW EXECUTE FUNCTION app.assert_node_type('node_id', '{person,organization}');
CREATE TRIGGER affiliation_is_org BEFORE INSERT OR UPDATE OF organization_node_id ON profile_affiliations
  FOR EACH ROW EXECUTE FUNCTION app.assert_node_type('organization_node_id', '{organization}');

-- Alur status laporan harian + snapshot versi (sama dengan aturan di UI).
CREATE FUNCTION app.has_permission(p text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM users u JOIN role_permissions rp ON rp.role_id = u.role_id
    WHERE u.id = app.current_user_id() AND u.status = 'active' AND rp.permission_id = p)
$$;

CREATE FUNCTION app.guard_report() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF (OLD.status, NEW.status) NOT IN (('draft','review'), ('review','draft'), ('review','approved'), ('approved','distributed')) THEN
      RAISE EXCEPTION 'Transisi status % → % tidak diizinkan', OLD.status, NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.status IN ('approved', 'distributed') AND NOT app.has_permission('reporting.approve') THEN
      RAISE EXCEPTION 'Hanya pemegang izin reporting.approve yang dapat menyetujui/mendistribusikan' USING ERRCODE = '42501';
    END IF;
    CASE NEW.status
      WHEN 'review'      THEN NEW.submitted_by := app.current_user_id(); NEW.submitted_at := now();
      WHEN 'approved'    THEN NEW.approved_by := app.current_user_id(); NEW.approved_at := now();
      WHEN 'distributed' THEN NEW.distributed_by := app.current_user_id(); NEW.distributed_at := now();
      ELSE NULL;
    END CASE;
  ELSIF OLD.status <> 'draft' AND (NEW.content, NEW.summary, NEW.classification) IS DISTINCT FROM (OLD.content, OLD.summary, OLD.classification) THEN
    RAISE EXCEPTION 'Hanya laporan Draft yang dapat disunting' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER daily_reports_guard BEFORE UPDATE ON daily_reports FOR EACH ROW EXECUTE FUNCTION app.guard_report();

CREATE FUNCTION app.snapshot_report() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.status, NEW.content, NEW.summary, NEW.classification)
                          IS NOT DISTINCT FROM (OLD.status, OLD.content, OLD.summary, OLD.classification) THEN
    RETURN NEW;
  END IF;
  INSERT INTO report_versions (report_id, version, status, classification, content, summary, created_by)
  SELECT NEW.id, coalesce(max(version), 0) + 1, NEW.status, NEW.classification, NEW.content, NEW.summary, app.current_user_id()
  FROM report_versions WHERE report_id = NEW.id;
  RETURN NEW;
END $$;
CREATE TRIGGER daily_reports_version AFTER INSERT OR UPDATE ON daily_reports FOR EACH ROW EXECUTE FUNCTION app.snapshot_report();

-- Butir laporan: Draft → Terkirim → Diteruskan.
CREATE FUNCTION app.guard_laphar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'submitted' THEN NEW.submitted_at := now(); END IF;
    IF NEW.status = 'forwarded' THEN RAISE EXCEPTION 'Butir baru tidak bisa langsung diteruskan' USING ERRCODE = '42501'; END IF;
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF (OLD.status, NEW.status) NOT IN (('draft','submitted'), ('submitted','forwarded')) THEN
      RAISE EXCEPTION 'Transisi status % → % tidak diizinkan', OLD.status, NEW.status USING ERRCODE = '42501';
    END IF;
    IF NEW.status = 'submitted' THEN NEW.submitted_at := now(); END IF;
    IF NEW.status = 'forwarded' THEN
      IF NOT app.has_permission('reporting.approve') THEN
        RAISE EXCEPTION 'Hanya pemegang izin reporting.approve yang dapat meneruskan' USING ERRCODE = '42501';
      END IF;
      NEW.forwarded_at := now(); NEW.forwarded_by := app.current_user_id();
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER laphar_guard BEFORE INSERT OR UPDATE ON laphar_items FOR EACH ROW EXECUTE FUNCTION app.guard_laphar();

-- Bangsit: versi naik setiap isi/status berubah, riwayat disalin ke bangsit_versions.
CREATE FUNCTION app.version_bangsit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.status, NEW.title, NEW.alarm, NEW.conclusion, NEW.insights, NEW.snapshot)
       IS NOT DISTINCT FROM (OLD.status, OLD.title, OLD.alarm, OLD.conclusion, OLD.insights, OLD.snapshot) THEN
      RETURN NEW;
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved', 'distributed') AND NOT app.has_permission('bangsit.approve') THEN
      RAISE EXCEPTION 'Hanya pemegang izin bangsit.approve yang dapat menyetujui' USING ERRCODE = '42501';
    END IF;
    NEW.version := OLD.version + 1;
    IF NEW.status = 'review' AND OLD.status <> 'review' THEN NEW.submitted_at := now(); END IF;
    IF NEW.status = 'approved' AND OLD.status <> 'approved' THEN NEW.approved_by := app.current_user_id(); NEW.approved_at := now(); END IF;
    IF NEW.status = 'distributed' AND OLD.status <> 'distributed' THEN NEW.distributed_at := now(); END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER bangsit_version BEFORE INSERT OR UPDATE ON bangsit_reports FOR EACH ROW EXECUTE FUNCTION app.version_bangsit();

CREATE FUNCTION app.archive_bangsit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO bangsit_versions (bangsit_id, version, status, title, alarm, conclusion, insights, snapshot, created_by)
  VALUES (NEW.id, NEW.version, NEW.status, NEW.title, NEW.alarm, NEW.conclusion, NEW.insights, NEW.snapshot, app.current_user_id())
  ON CONFLICT (bangsit_id, version) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER bangsit_archive AFTER INSERT OR UPDATE ON bangsit_reports FOR EACH ROW EXECUTE FUNCTION app.archive_bangsit();

-- Audit log hanya bisa ditambah.
CREATE FUNCTION app.audit_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'audit_logs hanya bisa ditambah' USING ERRCODE = '42501'; END $$;
CREATE TRIGGER audit_logs_immutable BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION app.audit_append_only();

-- ─────────────────────────────────────────────────────────────────────────────
-- 15. Tampilan turunan (dihitung, tidak disimpan). security_invoker → RLS tabel tetap berlaku.
--     Tanggal operasi memakai zona WIT (Asia/Jayapura), sama dengan lib/metrics.ts.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE VIEW v_laphar_kpi_daily WITH (security_invoker = true) AS
SELECT front, team_code, report_date,
       count(*) FILTER (WHERE status <> 'draft')     AS total,
       count(*) FILTER (WHERE status = 'forwarded')  AS forwarded
FROM laphar_items
GROUP BY front, team_code, report_date;

CREATE VIEW v_officer_productivity WITH (security_invoker = true) AS
SELECT front, team_code, officer_code, max(officer_user_id::text)::uuid AS officer_user_id, report_date,
       count(*) FILTER (WHERE status <> 'draft')     AS total,
       count(*) FILTER (WHERE status = 'forwarded')  AS forwarded
FROM laphar_items
GROUP BY front, team_code, officer_code, report_date;

CREATE VIEW v_incident_perpetrator_stats WITH (security_invoker = true) AS
SELECT i.front, p.node_id, min(p.name) AS perpetrator,
       count(DISTINCT i.id) AS incidents,
       sum(i.victims_security + i.victims_migrant + i.victims_oap) AS victims,
       max(i.occurred_at) AS last_incident_at
FROM incident_perpetrators p JOIN security_incidents i ON i.id = p.incident_id
GROUP BY i.front, p.node_id, coalesce(p.node_id::text, lower(p.name));

CREATE VIEW v_incidents_monthly WITH (security_invoker = true) AS
SELECT front, regency_id,
       to_char(occurred_at AT TIME ZONE 'Asia/Jayapura', 'YYYY-MM') AS month,
       count(*) AS incidents,
       sum(victims_security) AS victims_security,
       sum(victims_migrant)  AS victims_migrant,
       sum(victims_oap)      AS victims_oap
FROM security_incidents
GROUP BY front, regency_id, month;

CREATE VIEW v_incidents_with_region WITH (security_invoker = true) AS
SELECT i.*, r.name AS regency, p.name AS province
FROM security_incidents i JOIN regencies r ON r.id = i.regency_id JOIN provinces p ON p.id = r.province_id;

-- ─────────────────────────────────────────────────────────────────────────────
-- 16. Keamanan baris (RLS)
--     Aplikasi terhubung sebagai peran `lensa_app` (bukan pemilik tabel), lalu di setiap
--     transaksi: SET LOCAL app.user_id = '<uuid pengguna>'. Tanpa itu, tidak ada baris yang terlihat.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE FUNCTION app.can_read(f front_type, c classification_level) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = app.current_user_id() AND u.status = 'active'
      AND f = ANY (u.front_access) AND c <= u.clearance)
$$;

CREATE FUNCTION app.can_read_all(fs front_type[], c classification_level) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = app.current_user_id() AND u.status = 'active'
      AND fs <@ u.front_access AND c <= u.clearance)
$$;

-- Tabel data utama: baca = akses front + clearance + izin modul; tulis = izin aksi modul.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
      ('network_nodes', 'network', 'created_by'), ('network_edges', 'network', 'created_by'),
      ('movement_waypoints', 'movement', 'created_by'), ('entity_profiles', 'profiling', 'created_by'),
      ('daily_reports', 'reporting', 'created_by'), ('laphar_items', 'reporting', 'created_by'),
      ('security_incidents', 'incidents', 'created_by'), ('intel_entries', 'dashboard', 'created_by'),
      ('attachments', NULL, 'uploaded_by')) AS v(tbl, module, owner_col)
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', r.tbl);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT USING (app.can_read(front, classification)%s)',
      r.tbl || '_select', r.tbl, CASE WHEN r.module IS NULL THEN '' ELSE format(' AND app.has_permission(%L)', r.module || '.view') END);
    EXECUTE format('CREATE POLICY %I ON %I FOR INSERT WITH CHECK (%I = app.current_user_id() AND app.can_read(front, classification)%s)',
      r.tbl || '_insert', r.tbl, r.owner_col,
      CASE WHEN r.module IS NULL OR r.module = 'dashboard' THEN '' ELSE format(' AND app.has_permission(%L)', r.module || '.create') END);
    EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE USING (app.can_read(front, classification) AND %s) WITH CHECK (app.can_read(front, classification))',
      r.tbl || '_update', r.tbl,
      CASE WHEN r.module = 'reporting' THEN '(app.has_permission(''reporting.edit'') OR app.has_permission(''reporting.approve''))'
           WHEN r.module IS NULL OR r.module = 'dashboard' THEN format('%I = app.current_user_id()', r.owner_col)
           ELSE format('app.has_permission(%L)', r.module || '.edit') END);
    EXECUTE format('CREATE POLICY %I ON %I FOR DELETE USING (app.can_read(front, classification) AND %s)',
      r.tbl || '_delete', r.tbl,
      CASE WHEN r.module IS NULL OR r.module = 'dashboard' THEN format('%I = app.current_user_id()', r.owner_col)
           ELSE format('app.has_permission(%L)', r.module || '.delete') END);
  END LOOP;
END $$;

-- Tabel anak: terlihat/berubah hanya bila induknya terlihat (subquery ikut tersaring RLS induk).
ALTER TABLE profile_affiliations    ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_timeline_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_versions         ENABLE ROW LEVEL SECURITY;
ALTER TABLE laphar_item_targets     ENABLE ROW LEVEL SECURITY;
ALTER TABLE incident_perpetrators   ENABLE ROW LEVEL SECURITY;
ALTER TABLE laphar_import_batches   ENABLE ROW LEVEL SECURITY;
CREATE POLICY profile_affiliations_all ON profile_affiliations
  USING (EXISTS (SELECT 1 FROM entity_profiles p WHERE p.id = profile_id))
  WITH CHECK (EXISTS (SELECT 1 FROM entity_profiles p WHERE p.id = profile_id) AND app.has_permission('profiling.edit'));
CREATE POLICY profile_timeline_all ON profile_timeline_events
  USING (EXISTS (SELECT 1 FROM entity_profiles p WHERE p.id = profile_id))
  WITH CHECK (EXISTS (SELECT 1 FROM entity_profiles p WHERE p.id = profile_id) AND app.has_permission('profiling.edit'));
CREATE POLICY report_versions_select ON report_versions FOR SELECT
  USING (EXISTS (SELECT 1 FROM daily_reports r WHERE r.id = report_id));
CREATE POLICY report_versions_insert ON report_versions FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM daily_reports r WHERE r.id = report_id));
CREATE POLICY laphar_targets_all ON laphar_item_targets
  USING (EXISTS (SELECT 1 FROM laphar_items i WHERE i.id = laphar_item_id))
  WITH CHECK (EXISTS (SELECT 1 FROM laphar_items i WHERE i.id = laphar_item_id));
CREATE POLICY perpetrators_all ON incident_perpetrators
  USING (EXISTS (SELECT 1 FROM security_incidents i WHERE i.id = incident_id))
  WITH CHECK (EXISTS (SELECT 1 FROM security_incidents i WHERE i.id = incident_id) AND app.has_permission('incidents.edit'));
CREATE POLICY laphar_batches_all ON laphar_import_batches
  USING (app.can_read(front, 'terbatas') AND app.has_permission('reporting.view'))
  WITH CHECK (imported_by = app.current_user_id() AND app.has_permission('reporting.create'));

-- Bangsit: izin modul + akses ke SEMUA front yang dicakup.
ALTER TABLE bangsit_reports  ENABLE ROW LEVEL SECURITY;
ALTER TABLE bangsit_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY bangsit_select ON bangsit_reports FOR SELECT
  USING (app.has_permission('bangsit.view') AND app.can_read_all(fronts, classification));
CREATE POLICY bangsit_insert ON bangsit_reports FOR INSERT
  WITH CHECK (created_by = app.current_user_id() AND app.has_permission('bangsit.create') AND app.can_read_all(fronts, classification));
CREATE POLICY bangsit_update ON bangsit_reports FOR UPDATE
  USING (app.can_read_all(fronts, classification) AND (app.has_permission('bangsit.edit') OR app.has_permission('bangsit.approve')));
CREATE POLICY bangsit_versions_select ON bangsit_versions FOR SELECT
  USING (EXISTS (SELECT 1 FROM bangsit_reports b WHERE b.id = bangsit_id));
CREATE POLICY bangsit_versions_insert ON bangsit_versions FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM bangsit_reports b WHERE b.id = bangsit_id));

-- Milik pribadi.
ALTER TABLE notifications          ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_target_selections ENABLE ROW LEVEL SECURITY;
CREATE POLICY notifications_own ON notifications USING (user_id = app.current_user_id());
CREATE POLICY target_selections_own ON user_target_selections
  USING (user_id = app.current_user_id()) WITH CHECK (user_id = app.current_user_id());

-- Pengguna & peran: diri sendiri, atau pemegang izin Manajemen User.
ALTER TABLE users            ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY users_select ON users FOR SELECT USING (id = app.current_user_id() OR app.has_permission('users.view'));
CREATE POLICY users_insert ON users FOR INSERT WITH CHECK (app.has_permission('users.create'));
CREATE POLICY users_update ON users FOR UPDATE USING (app.has_permission('users.edit'));
CREATE POLICY users_delete ON users FOR DELETE USING (app.has_permission('users.delete') AND id <> app.current_user_id());
CREATE POLICY roles_select ON roles FOR SELECT USING (app.current_user_id() IS NOT NULL);
CREATE POLICY roles_write ON roles USING (app.has_permission('users.edit') AND NOT is_system) WITH CHECK (app.has_permission('users.edit'));
CREATE POLICY role_permissions_select ON role_permissions FOR SELECT USING (app.current_user_id() IS NOT NULL);
CREATE POLICY role_permissions_write ON role_permissions USING (app.has_permission('users.edit')) WITH CHECK (app.has_permission('users.edit'));

-- Audit: baca dengan izin; tulis hanya lewat fungsi (alamat & aktor diisi server).
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_select ON audit_logs FOR SELECT USING (app.has_permission('audit.view'));

CREATE FUNCTION app.log_audit(p_action audit_action, p_resource_type text, p_resource_id uuid,
                              p_old jsonb DEFAULT NULL, p_new jsonb DEFAULT NULL, p_ip inet DEFAULT NULL, p_ua text DEFAULT NULL)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  INSERT INTO audit_logs (user_id, action, resource_type, resource_id, old_value, new_value, ip_address, user_agent)
  VALUES (app.current_user_id(), p_action, p_resource_type, p_resource_id, p_old, p_new, p_ip, p_ua)
$$;

-- Hak peran aplikasi. Sesi login, sign up, dan penguncian akun ditangani server dengan peran
-- terpisah (`lensa_auth`) karena terjadi sebelum ada pengguna yang dikenal.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'lensa_app')  THEN CREATE ROLE lensa_app NOLOGIN;  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'lensa_auth') THEN CREATE ROLE lensa_auth NOLOGIN; END IF;
END $$;
GRANT USAGE ON SCHEMA public, app TO lensa_app, lensa_auth;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO lensa_app;
REVOKE INSERT, UPDATE, DELETE ON audit_logs FROM lensa_app;
REVOKE ALL ON user_credentials, user_sessions, login_attempts, mfa_recovery_codes FROM lensa_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO lensa_app, lensa_auth;
GRANT SELECT, INSERT, UPDATE ON users, user_credentials, user_sessions, login_attempts, mfa_recovery_codes TO lensa_auth;
GRANT SELECT ON teams, roles TO lensa_auth;
GRANT INSERT ON audit_logs TO lensa_auth;
-- Login & sign up berjalan sebelum ada pengguna yang dikenal, jadi lensa_auth tidak dibatasi RLS pada tabel ini.
CREATE POLICY users_auth ON users TO lensa_auth USING (true) WITH CHECK (true);
CREATE POLICY roles_auth ON roles FOR SELECT TO lensa_auth USING (true);
CREATE POLICY audit_auth ON audit_logs FOR INSERT TO lensa_auth WITH CHECK (action IN ('LOGIN', 'LOGOUT', 'CREATE'));

-- ─────────────────────────────────────────────────────────────────────────────
-- 17. Data awal (bukan data fiktif: hanya daftar acuan yang dipakai UI)
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO teams (code, label, short_label, kind, color, icon, sort_order) VALUES
  ('tim_1',  'Tim 1',      'TIM 1',  'Tim lapangan',      '#60a5fa', 'groups',        1),
  ('tim_2',  'Tim 2',      'TIM 2',  'Tim lapangan',      '#a78bfa', 'groups',        2),
  ('tim_3',  'Tim 3',      'TIM 3',  'Tim lapangan',      '#f472b6', 'groups',        3),
  ('tim_4',  'Tim 4',      'TIM 4',  'Tim lapangan',      '#fbbf24', 'groups',        4),
  ('tim_5',  'Tim 5',      'TIM 5',  'Tim lapangan',      '#fb923c', 'groups',        5),
  ('timsus', 'Timsus',     'TIMSUS', 'Tim khusus',        '#22d3ee', 'shield_person', 6),
  ('bantek', 'Tim Bantek', 'BANTEK', 'Bantuan teknologi', '#34d399', 'memory',        7);

INSERT INTO provinces (name) VALUES
  ('Papua Pegunungan'), ('Papua Tengah'), ('Papua'), ('Papua Selatan'), ('Papua Barat'), ('Papua Barat Daya');
-- Kabupaten/kota diisi dari kode wilayah resmi (BPS/Kemendagri) saat deploy.

INSERT INTO permissions (id, module, action)
SELECT m || '.' || a, m, a FROM (VALUES
  ('dashboard', '{view}'::text[]),
  ('network',   '{view,create,edit,delete}'), ('movement', '{view,create,edit,delete}'),
  ('profiling', '{view,create,edit,delete}'), ('reporting', '{view,create,edit,delete,approve}'),
  ('incidents', '{view,create,edit,delete}'), ('bangsit', '{view,create,edit,approve}'),
  ('users',     '{view,create,edit,delete}'), ('audit', '{view}')) AS v(m, acts), unnest(acts) AS a;

INSERT INTO roles (id, label, description, is_system) VALUES
  ('super_admin',    'SUPER ADMIN',    'Akses penuh, termasuk pengguna, peran, dan audit log.', true),
  ('commander',      'COMMANDER',      'Pimpinan: membaca semua front, menyetujui dan mendistribusikan laporan.', true),
  ('analyst',        'ANALYST',        'Mengolah data pada front yang ditugaskan.', true),
  ('field_operator', 'FIELD OPERATOR', 'Pengumpul lapangan: melihat dan menambah data, tanpa Bangsit.', true),
  ('viewer',         'VIEWER',         'Hanya membaca.', true);

-- Izin bawaan = lib/access.ts (BUILT_IN).
INSERT INTO role_permissions (role_id, permission_id)
SELECT 'super_admin', id FROM permissions
UNION ALL SELECT 'commander', id FROM permissions WHERE module NOT IN ('users', 'audit') AND action IN ('view', 'approve')
UNION ALL SELECT 'analyst', id FROM permissions WHERE module NOT IN ('users', 'audit') AND action IN ('view', 'create', 'edit', 'delete')
UNION ALL SELECT 'field_operator', id FROM permissions WHERE module NOT IN ('users', 'audit', 'bangsit') AND action IN ('view', 'create')
UNION ALL SELECT 'viewer', id FROM permissions WHERE module NOT IN ('users', 'audit') AND action = 'view';

COMMIT;
