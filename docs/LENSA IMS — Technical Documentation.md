# LENSA IMS — Technical Documentation

Dashboard Information Management System

Dec 15, 2026 @JC

---

## 1. Implementation Plan

### 1.1 Project Overview

**Codename:** LENSA — Layanan Eksploitasi, Navigasi, Surveilans, dan Analisis

**Deskripsi:** Dashboard Information Management System untuk pengelolaan intelijen terpadu. Sistem ini mengintegrasikan 4 panel utama (Peta Jaringan, Mapping Pergerakan, Anteseden/Profiling, Pelaporan Harian) dengan 6 sumber input (Tim Khusus, Men on the Street, OSINT, Surveilans Udara, Koordinasi, SIGINT). Setiap panel terbagi dalam 3 front: Politik, Bersenjata, dan Clandestine.

### 1.2 Tech Stack

| Layer | Teknologi | Versi | Fungsi |
| --- | --- | --- | --- |
| Frontend | Next.js (App Router) | latest | SSR, routing, API routes |
| UI Components | shadcn/ui + Radix | latest | Component library |
| Styling | Tailwind CSS | latest | Utility-first CSS |
| State Management | Zustand | latest | Client state |
| Data Fetching | TanStack Query | latest | Server state, caching |
| Network Graph | vis-network | latest | Force-directed graph (Peta Jaringan) |
| Map Engine | MapLibre GL JS | latest | Satellite imagery, movement mapping |
| Backend/DB | Supabase | latest | PostgreSQL, Auth, RLS, Realtime, Storage |
| Auth | Supabase Auth + MFA | — | RBAC, session management |

### 1.3 Architecture Overview

Arsitektur three-tier:

- **Presentation Layer** — Next.js App Router dengan layout per panel. Route structure: `/dashboard/[panel]/[front]` di mana panel = `network-map | movement | profiling | reporting` dan front = `politik | bersenjata | clandestine`.
- **Application Layer** — API Routes (Next.js Route Handlers) + Supabase Edge Functions untuk business logic, validasi, dan transformasi data.
- **Data Layer** — Supabase PostgreSQL dengan Row-Level Security (RLS), audit triggers, dan realtime subscriptions.

### 1.4 Development Phases

**Phase 1 — Foundation (Minggu 1–2)**

- Setup project scaffold (Next.js 15, Tailwind 4, shadcn/ui)
- Konfigurasi Supabase: schema, enums, RLS policies
- Auth flow: login, MFA, RBAC middleware
- Base layout: sidebar navigation, panel/front tab system
- Design system tokens dan base components

**Phase 2 — Core Panels (Minggu 3–5)**

- Panel 1: Peta Jaringan — vis-network integration, node/edge CRUD, manual input form, force-directed layout
- Panel 2: Mapping Pergerakan — MapLibre GL JS, satellite tile layer, waypoint plotting
- Three-front tab system (Politik/Bersenjata/Clandestine) per panel
- Input source tagging system (6 sources)

**Phase 3 — Intel Panels (Minggu 6–7)**

- Panel 3: Anteseden/Profiling — entity profile cards, relationship graph, dossier view, photo/document attachment
- Panel 4: Pelaporan Harian — daily report form builder, structured templates, approval workflow
- Cross-panel entity linking
- Search dan filter engine

**Phase 4 — Integration & Security (Minggu 8–9)**

- Input source integration layer (6 feeds)
- Audit logging system
- Data classification enforcement
- Export/print functionality (PDF reports)
- Realtime collaboration (Supabase Realtime)
- Performance optimization

**Phase 5 — Testing & Deployment (Minggu 10)**

- Security audit dan penetration testing
- Load testing
- UAT (User Acceptance Testing)
- Deployment pipeline setup
- Documentation finalization

### 1.5 Timeline Summary

| Phase | Durasi | Deliverables |
| --- | --- | --- |
| Foundation | 2 minggu | Auth, layout, DB schema |
| Core Panels | 3 minggu | Peta Jaringan, Mapping Pergerakan |
| Intel Panels | 2 minggu | Profiling, Pelaporan Harian |
| Integration | 2 minggu | Source feeds, audit, export |
| Testing | 1 minggu | Security audit, UAT, deploy |
| **Total MVP** | **10 minggu** | **Full system** |

### 1.6 Risk Register

| Risk | Severity | Mitigation |
| --- | --- | --- |
| Data breach intelijen | Critical | E2E encryption, RLS, audit log, MFA wajib |
| Satellite tile latency | High | Tile caching, progressive loading, CDN |
| vis-network performance (>500 nodes) | Medium | Virtual rendering, clustering, lazy load |
| Supabase Realtime connection drops | Medium | Reconnect logic, optimistic updates, offline queue |
| Scope creep panel features | Medium | Strict MVP scope per phase, feature freeze |
| Single point of failure (sole developer) | High | Comprehensive docs, clean code, CI/CD |
| Compliance gap regulasi | Medium | Security architecture review, policy alignment |

---

## 2. Product Requirements Document (PRD)

### 2.1 Problem Statement

Operasi intelijen membutuhkan sistem terpusat untuk mengelola, mengkorelasikan, dan memvisualisasikan data dari berbagai sumber (HUMINT, OSINT, SIGINT, Surveilans Udara) ke dalam 3 front operasional (Politik, Bersenjata, Clandestine). Saat ini data tersebar di berbagai format dan channel tanpa single source of truth.

### 2.2 User Personas

| Persona | Role | Kebutuhan Utama |
| --- | --- | --- |
| Analis Intelijen | Operator panel, input data | Input cepat, korelasi antar-entity, profiling |
| Komandan/Decision Maker | Consumer laporan | Dashboard summary, daily report, trend analysis |
| Field Operator | Pengumpul data lapangan | Mobile-friendly input, offline queue, quick submit |
| Admin Sistem | Kelola user & akses | RBAC management, audit trail, system monitoring |
| Supervisor | Review & approval | Approval workflow, quality gate, cross-panel view |

### 2.3 Panel Features

**Panel 1 — Peta Jaringan (Network Map)**

- Force-directed graph (vis-network) untuk visualisasi hubungan antar-entitas
- Node types: Person, Organization, Location, Event, Asset
- Edge types: Affiliation, Communication, Financial, Kinship, Command
- Manual input form: add/edit node, add/edit edge, attach evidence
- Filter by front (Politik/Bersenjata/Clandestine)
- Cluster detection dan highlighting
- Export graph as PNG/SVG
- Node detail sidebar: klik node untuk lihat profil lengkap

**Panel 2 — Mapping Pergerakan (Movement Mapping)**

- Peta satellite imagery (MapLibre GL JS)
- Tile sources: OpenStreetMap, satellite layer (configurable)
- Waypoint plotting: timestamp, koordinat, deskripsi, evidence
- ~~Timeline slider: animasi pergerakan entity berdasarkan waktu~~ _(dihapus dari scope per 2026-12-15: playback tidak dipakai)_
- Heatmap mode: density visualization area aktivitas
- Route drawing: manual polyline untuk prediksi jalur
- Layer toggle: per-front dan per-source
- Geofence alerts: notifikasi jika entity masuk zona tertentu

**Panel 3 — Anteseden/Profiling**

- Entity profile card: foto, bio, alias, afiliasi, timeline aktivitas
- Relationship graph (mini vis-network per entity)
- Dossier builder: compile evidence dari semua panel
- Document/photo attachment via Supabase Storage
- Risk scoring: threat level assessment (Low/Medium/High/Critical)
- Activity timeline: kronologis semua data terkait entity
- Cross-reference: auto-link entity yang muncul di panel lain
- Tag system: label per front dan per source

**Panel 4 — Pelaporan Harian (Daily Reporting)**

- Structured daily report template
- Section per front (Politik, Bersenjata, Clandestine)
- Auto-populate: tarik highlight dari 3 panel lain (last 24h)
- Approval workflow: Draft → Review → Approved → Distributed
- Attachment support: foto, dokumen, screenshot
- Versioning: revision history per laporan
- Export: PDF report generation
- Distribution list: notify recipients on approval

### 2.4 Input Sources (6 Feeds)

| # | Source | Type | Input Method |
| --- | --- | --- | --- |
| 1 | Tim Khusus | HUMINT | Manual form, structured debrief template |
| 2 | Men on the Street | HUMINT | Simplified form, quick-entry mode |
| 3 | OSINT | OSINT | Manual input + paste URL/text |
| 4 | Surveilans Udara | Aerial | Image upload, coordinate tagging, annotation |
| 5 | Koordinasi | Multi-source | Meeting notes form, action items |
| 6 | SIGINT | SIGINT | Structured intercept form, metadata fields |

Setiap input wajib di-tag dengan:

- Source type (1–6)
- Front assignment (Politik/Bersenjata/Clandestine)
- Classification level (Biasa/Terbatas/Rahasia/Sangat Rahasia)
- Reliability rating (A–F) dan Information rating (1–6)
- Timestamp dan operator ID

### 2.5 Three-Front System

Setiap panel memiliki 3 tab/slide yang identical secara struktur namun terpisah datanya:

- **Front Politik** — Aktivitas politik, lobby, pendanaan, propaganda, jaringan politik
- **Front Bersenjata** — Aktivitas militer/paramiliter, persenjataan, logistik, pergerakan pasukan
- **Front Clandestine** — Aktivitas rahasia, sel tidur, kurir, safe house, komunikasi covert

Data di satu front bisa di-cross-reference ke front lain melalui entity linking, tapi tetap terpisah secara view dan access control.

### 2.6 Acceptance Criteria

- User dapat login dengan MFA dan diarahkan ke dashboard sesuai role
- Setiap panel bisa diakses dengan tab front yang berfungsi (3 tab per panel)
- Input dari 6 sumber bisa di-submit dan langsung muncul di panel terkait
- Network map menampilkan graph interaktif dengan minimal 500 nodes tanpa lag
- Movement map menampilkan satellite imagery dengan waypoint dan timeline
- Profiling panel menampilkan entity card dengan relationship mini-graph
- Daily report bisa di-generate, di-review, dan di-export sebagai PDF
- Audit log mencatat semua operasi CRUD dengan user, timestamp, dan IP
- RLS memastikan user hanya melihat data sesuai role dan clearance level
- Sistem berjalan responsif di desktop (1920×1080 primary target)

---

## 3. Security Architecture

### 3.1 Authentication & Identity

**Primary Auth: Supabase Auth**

- Email/password login (no social login — closed system)
- MFA wajib untuk semua user (TOTP via authenticator app)
- Session management: JWT dengan short-lived access token (15 min) + refresh token (7 hari)
- Password policy: min 12 chars, uppercase, lowercase, number, special char
- Account lockout: 5 failed attempts → 15 menit lockout
- Session invalidation: force logout dari semua device saat password reset

### 3.2 Role-Based Access Control (RBAC)

| Role | Permissions | Clearance |
| --- | --- | --- |
| `super_admin` | Full system access, user management, audit log | Sangat Rahasia |
| `commander` | Read all panels/fronts, approve reports, export | Sangat Rahasia |
| `analyst` | CRUD on assigned panels/fronts, create reports | Rahasia |
| `field_operator` | Input data only, limited read on own submissions | Terbatas |
| `viewer` | Read-only on assigned fronts | Terbatas |

Implementasi:

- Role disimpan di tabel `user_roles` dengan foreign key ke `auth.users`
- Middleware Next.js mengecek role di setiap route
- Supabase RLS policy menggunakan `auth.uid()` + join ke `user_roles`
- Front-level access: user bisa di-assign ke front tertentu (Politik/Bersenjata/Clandestine)

### 3.3 Row-Level Security (RLS)

Setiap tabel data memiliki RLS policy:

```sql
-- Contoh: hanya user dengan clearance >= classification level bisa SELECT
CREATE POLICY "read_by_clearance" ON intel_entries
  FOR SELECT USING (
    get_user_clearance_level(auth.uid()) >= classification_level
    AND (
      get_user_front_access(auth.uid()) @> ARRAY[front]
      OR get_user_role(auth.uid()) IN ('super_admin', 'commander')
    )
  );

-- Contoh: user hanya bisa UPDATE data yang mereka buat
CREATE POLICY "update_own" ON intel_entries
  FOR UPDATE USING (
    created_by = auth.uid()
    OR get_user_role(auth.uid()) IN ('super_admin')
  );
```

Clearance hierarchy: `Biasa (1) < Terbatas (2) < Rahasia (3) < Sangat Rahasia (4)`

### 3.4 Data Classification

| Level | Kode | Deskripsi | Handling |
| --- | --- | --- | --- |
| Biasa | 1 | Informasi umum | Standard access |
| Terbatas | 2 | Internal only | Role-gated |
| Rahasia | 3 | Sensitive intel | Encrypted at rest, audit logged |
| Sangat Rahasia | 4 | Critical intel | E2E encrypted, MFA required per session, full audit |

### 3.5 Encryption

- **At Rest:** Supabase default AES-256 encryption untuk database. Kolom sensitif (content, notes, coordinates) di-encrypt tambahan menggunakan `pgcrypto` extension.
- **In Transit:** TLS 1.3 wajib. HSTS header enabled.
- **Application Level:** File attachments di Supabase Storage dienkripsi dengan per-file key. Metadata tetap queryable, payload encrypted.

### 3.6 Audit Logging

Semua operasi CRUD dicatat dalam tabel `audit_logs`:

| Field | Type | Deskripsi |
| --- | --- | --- |
| `id` | UUID | Primary key |
| `user_id` | UUID | FK ke auth.users |
| `action` | ENUM | CREATE, READ, UPDATE, DELETE, EXPORT, LOGIN, LOGOUT |
| `resource_type` | TEXT | Nama tabel/resource |
| `resource_id` | UUID | ID record yang diakses |
| `old_value` | JSONB | State sebelum perubahan |
| `new_value` | JSONB | State setelah perubahan |
| `ip_address` | INET | IP address user |
| `user_agent` | TEXT | Browser/client info |
| `created_at` | TIMESTAMPTZ | Timestamp UTC |

Implementasi via PostgreSQL trigger function pada setiap tabel data.

### 3.7 Network Security

- Supabase project dengan network restrictions (IP allowlist jika memungkinkan)
- Next.js API routes sebagai proxy — client tidak langsung akses Supabase
- Rate limiting: 100 req/min per user, 10 req/min untuk auth endpoints
- CORS: hanya domain production yang diizinkan
- CSP headers: strict Content-Security-Policy
- Input sanitization: semua user input di-sanitize untuk XSS/SQLi prevention

### 3.8 Threat Model (STRIDE)

| Threat | Category | Mitigation |
| --- | --- | --- |
| Credential theft | Spoofing | MFA wajib, session rotation, password policy |
| Data tampering intel entry | Tampering | Audit log, versioning, digital signature per entry |
| Unauthorized export | Repudiation | Audit log export events, watermark PDF |
| Data leak classified info | Information Disclosure | RLS, clearance-based access, encryption |
| DDoS pada dashboard | Denial of Service | Rate limiting, CDN, Supabase connection pooling |
| Privilege escalation | Elevation of Privilege | RLS, middleware role check, principle of least privilege |

---

## 4. Database Design (Supabase)

### 4.1 Enums

```sql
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
```

### 4.2 Core Tables

**user\_profiles**

```sql
CREATE TABLE user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'viewer',
  clearance classification_level NOT NULL DEFAULT 'biasa',
  front_access front_type[] DEFAULT '{}',
  unit TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

**intel\_entries (Master intelligence data)**

```sql
CREATE TABLE intel_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  panel TEXT NOT NULL CHECK (panel IN ('network_map', 'movement', 'profiling', 'reporting')),
  front front_type NOT NULL,
  source source_type NOT NULL,
  classification classification_level NOT NULL DEFAULT 'terbatas',
  reliability reliability_rating,
  info_quality info_rating,
  title TEXT NOT NULL,
  content TEXT,
  metadata JSONB DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

**network\_nodes (Panel 1: Peta Jaringan)**

```sql
CREATE TABLE network_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  front front_type NOT NULL,
  node_type node_type NOT NULL,
  label TEXT NOT NULL,
  description TEXT,
  photo_url TEXT,
  properties JSONB DEFAULT '{}',
  position_x FLOAT,
  position_y FLOAT,
  intel_entry_id UUID REFERENCES intel_entries(id),
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

**network\_edges**

```sql
CREATE TABLE network_edges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  front front_type NOT NULL,
  source_node UUID REFERENCES network_nodes(id) ON DELETE CASCADE NOT NULL,
  target_node UUID REFERENCES network_nodes(id) ON DELETE CASCADE NOT NULL,
  edge_type edge_type NOT NULL,
  label TEXT,
  weight FLOAT DEFAULT 1.0,
  evidence TEXT,
  intel_entry_id UUID REFERENCES intel_entries(id),
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

**movement\_waypoints (Panel 2: Mapping Pergerakan)**

```sql
CREATE TABLE movement_waypoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  front front_type NOT NULL,
  entity_id UUID REFERENCES network_nodes(id),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  altitude DOUBLE PRECISION,
  timestamp TIMESTAMPTZ NOT NULL,
  description TEXT,
  source source_type NOT NULL,
  evidence_url TEXT,
  intel_entry_id UUID REFERENCES intel_entries(id),
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

**entity\_profiles (Panel 3: Anteseden/Profiling)**

```sql
CREATE TABLE entity_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  node_id UUID REFERENCES network_nodes(id) UNIQUE,
  front front_type NOT NULL,
  full_name TEXT NOT NULL,
  aliases TEXT[],
  bio TEXT,
  photo_url TEXT,
  threat_level threat_level DEFAULT 'low',
  affiliations JSONB DEFAULT '[]',
  timeline JSONB DEFAULT '[]',
  documents TEXT[],
  tags TEXT[],
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

**daily\_reports (Panel 4: Pelaporan Harian)**

```sql
CREATE TABLE daily_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date DATE NOT NULL,
  front front_type NOT NULL,
  status report_status DEFAULT 'draft',
  content_politik TEXT,
  content_bersenjata TEXT,
  content_clandestine TEXT,
  summary TEXT,
  attachments TEXT[],
  reviewed_by UUID REFERENCES auth.users(id),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

**audit\_logs**

```sql
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  action audit_action NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id UUID,
  old_value JSONB,
  new_value JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

**file\_attachments**

```sql
CREATE TABLE file_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL,
  resource_id UUID NOT NULL,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT,
  mime_type TEXT,
  classification classification_level DEFAULT 'terbatas',
  uploaded_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

### 4.3 Key RLS Policies

```sql
-- user_profiles: users read own, admins read all
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON user_profiles
  FOR SELECT USING (id = auth.uid() OR get_user_role(auth.uid()) = 'super_admin');

-- intel_entries: clearance + front access
ALTER TABLE intel_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read by clearance and front" ON intel_entries
  FOR SELECT USING (
    get_clearance_num(get_user_clearance(auth.uid())) >= get_clearance_num(classification)
    AND (
      front = ANY(get_user_front_access(auth.uid()))
      OR get_user_role(auth.uid()) IN ('super_admin', 'commander')
    )
  );

-- audit_logs: only super_admin can read
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins only" ON audit_logs
  FOR SELECT USING (get_user_role(auth.uid()) = 'super_admin');
```

### 4.4 Database Functions

```sql
-- Helper: get user role
CREATE OR REPLACE FUNCTION get_user_role(uid UUID)
RETURNS user_role AS $$
  SELECT role FROM user_profiles WHERE id = uid;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Helper: get user clearance
CREATE OR REPLACE FUNCTION get_user_clearance(uid UUID)
RETURNS classification_level AS $$
  SELECT clearance FROM user_profiles WHERE id = uid;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Helper: clearance to number
CREATE OR REPLACE FUNCTION get_clearance_num(c classification_level)
RETURNS INT AS $$
  SELECT CASE c
    WHEN 'biasa' THEN 1
    WHEN 'terbatas' THEN 2
    WHEN 'rahasia' THEN 3
    WHEN 'sangat_rahasia' THEN 4
  END;
$$ LANGUAGE sql IMMUTABLE;

-- Helper: get user front access
CREATE OR REPLACE FUNCTION get_user_front_access(uid UUID)
RETURNS front_type[] AS $$
  SELECT front_access FROM user_profiles WHERE id = uid;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Audit trigger function
CREATE OR REPLACE FUNCTION audit_trigger_fn()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO audit_logs (user_id, action, resource_type, resource_id, old_value, new_value)
  VALUES (
    auth.uid(),
    CASE TG_OP WHEN 'INSERT' THEN 'CREATE' WHEN 'UPDATE' THEN 'UPDATE' WHEN 'DELETE' THEN 'DELETE' END,
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) END
  );
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### 4.5 Indexes

```sql
CREATE INDEX idx_intel_entries_panel_front ON intel_entries(panel, front);
CREATE INDEX idx_intel_entries_source ON intel_entries(source);
CREATE INDEX idx_intel_entries_classification ON intel_entries(classification);
CREATE INDEX idx_intel_entries_created_at ON intel_entries(created_at DESC);
CREATE INDEX idx_network_nodes_front ON network_nodes(front);
CREATE INDEX idx_network_edges_nodes ON network_edges(source_node, target_node);
CREATE INDEX idx_movement_waypoints_entity ON movement_waypoints(entity_id, timestamp);
CREATE INDEX idx_movement_waypoints_geo ON movement_waypoints USING GIST (
  ST_MakePoint(longitude, latitude)
);
CREATE INDEX idx_entity_profiles_threat ON entity_profiles(threat_level);
CREATE INDEX idx_daily_reports_date ON daily_reports(report_date DESC, front);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
CREATE INDEX idx_file_attachments_resource ON file_attachments(resource_type, resource_id);
```

---

## 5. UI/UX Design

### 5.1 Design System

**Color Palette (Dark Theme Primary — intel/military aesthetic)**

| Token | Hex | Usage |
| --- | --- | --- |
| `--bg-primary` | `#0a0e17` | Main background |
| `--bg-secondary` | `#111827` | Card/panel background |
| `--bg-tertiary` | `#1e293b` | Hover, elevated surfaces |
| `--border` | `#334155` | Borders, dividers |
| `--text-primary` | `#f1f5f9` | Primary text |
| `--text-secondary` | `#94a3b8` | Secondary/muted text |
| `--accent-blue` | `#3b82f6` | Interactive elements, links |
| `--accent-green` | `#22c55e` | Success, active status |
| `--accent-amber` | `#f59e0b` | Warning, medium threat |
| `--accent-red` | `#ef4444` | Error, high/critical threat |
| `--front-politik` | `#8b5cf6` | Front Politik indicator |
| `--front-bersenjata` | `#ef4444` | Front Bersenjata indicator |
| `--front-clandestine` | `#f59e0b` | Front Clandestine indicator |

**Typography:** Inter untuk UI, JetBrains Mono untuk data/code. Size scale: 12/14/16/20/24/32px.

**Spacing:** 4px base unit. Scale: 4/8/12/16/20/24/32/40/48/64px.

**Border Radius:** 6px default, 8px cards, 12px modals, full untuk avatar.

### 5.2 Layout Structure

```
┌────────────────────────────────────────────────────────┐
│  Top Bar: Logo | Search | Notifications | User    │
├──────────┬─────────────────────────────────────────────┤
│ Sidebar  │  Front Tabs: [Politik] [Bersenjata] [Clandestine] │
│          ├─────────────────────────────────────────────┤
│ ◉ Peta   │                                               │
│   Jaring │           PANEL CONTENT AREA                   │
│ ○ Mapping │                                               │
│ ○ Profile │     (Graph / Map / Cards / Report Form)        │
│ ○ Laporan │                                               │
│          │                                               │
│──────────│                                               │
│ Source   │                                               │
│ Filter   ├─────────────────────────────────────────────┤
│ [✓] TK   │  Detail Sidebar (slide-in from right)          │
│ [✓] MOTS │  - Entity detail / Report preview / Input form │
│ [✓] OSINT│                                               │
└──────────┴─────────────────────────────────────────────┘
```

### 5.3 Navigation

**Sidebar (Left, collapsible, 240px expanded / 64px collapsed)**

- Logo LENSA (top)
- Panel navigation (4 items, icon + label)
- Divider
- Source filter checkboxes (6 sources)
- Divider
- Quick actions: New Entry, Daily Report
- Bottom: Settings, Logout

**Front Tabs (Horizontal, below top bar)**

- 3 tabs: Politik (purple), Bersenjata (red), Clandestine (amber)
- Active tab: filled background with front color
- Badge count: jumlah entry baru (last 24h) per front
- Tabs persist across panel switches (state preserved via Zustand)

### 5.4 Panel-Specific UI

**Panel 1 — Peta Jaringan**

- Full-width graph canvas (vis-network)
- Toolbar atas: Add Node, Add Edge, Zoom, Fit, Cluster, Export
- Node colors by type (Person=blue, Org=green, Location=amber, Event=purple, Asset=gray)
- Right-click context menu: Edit, Delete, View Profile, Add Connection
- Double-click node: open detail sidebar
- Minimap di corner kanan bawah

**Panel 2 — Mapping Pergerakan**

- Full-width map (MapLibre GL JS)
- Layer control (top-right): Satellite, Street, Hybrid
- ~~Timeline slider (bottom): date range selector + play/pause animasi~~ _(dihapus dari scope per 2026-12-15: playback tidak dipakai)_
- Toolbar: Add Waypoint, Draw Route, Heatmap Toggle, Geofence
- Popup on waypoint click: timestamp, deskripsi, source, evidence link
- Entity color coding per front

**Panel 3 — Anteseden/Profiling**

- Grid layout: entity cards (responsive, 3-4 columns)
- Card: foto, nama, threat badge, alias count, last activity
- Click card: expand ke full profile view
- Profile view: tab system (Bio, Timeline, Relations, Documents, Tags)
- Mini network graph di tab Relations
- Search + filter bar (threat level, front, source)

**Panel 4 — Pelaporan Harian**

- Left: list of reports (sortable by date, status badge)
- Right: report editor/viewer
- Editor: rich text sections per front, attachment dropzone
- Status bar: Draft → Review → Approved → Distributed (stepper)
- Action buttons: Save Draft, Submit for Review, Approve, Export PDF

### 5.5 Component Hierarchy

```
app/
├── layout.tsx              # Root layout (providers, fonts)
├── (auth)/
│   ├── login/page.tsx       # Login + MFA
│   └── layout.tsx           # Auth layout (centered card)
├── dashboard/
│   ├── layout.tsx           # Dashboard shell (sidebar + topbar)
│   ├── page.tsx             # Overview/summary
│   ├── network-map/
│   │   └── [front]/page.tsx  # Peta Jaringan per front
│   ├── movement/
│   │   └── [front]/page.tsx  # Mapping Pergerakan per front
│   ├── profiling/
│   │   └── [front]/page.tsx  # Anteseden/Profiling per front
│   ├── reporting/
│   │   └── [front]/page.tsx  # Pelaporan Harian per front
│   └── admin/
│       ├── users/page.tsx   # User management
│       └── audit/page.tsx   # Audit log viewer
└── api/
    ├── intel/route.ts       # Intel CRUD
    ├── reports/route.ts     # Report operations
    └── export/route.ts      # PDF export

components/
├── ui/                      # shadcn/ui primitives
├── layout/
│   ├── Sidebar.tsx
│   ├── TopBar.tsx
│   ├── FrontTabs.tsx
│   └── DetailSidebar.tsx
├── panels/
│   ├── NetworkGraph.tsx
│   ├── MovementMap.tsx
│   ├── EntityGrid.tsx
│   └── ReportEditor.tsx
├── forms/
│   ├── IntelEntryForm.tsx
│   ├── NodeForm.tsx
│   ├── WaypointForm.tsx
│   └── ProfileForm.tsx
└── shared/
    ├── SourceBadge.tsx
    ├── FrontBadge.tsx
    ├── ClassificationBadge.tsx
    └── ThreatLevelBadge.tsx
```

### 5.6 Responsive Strategy

- **Primary target:** Desktop 1920×1080 (full experience)
- **Secondary:** Tablet landscape 1024×768 (collapsed sidebar, 2-column grid)
- **Tertiary:** Tablet portrait 768×1024 (stacked layout, bottom nav)
- **Mobile:** 375px+ (input-only mode via field operator view, simplified forms)
- Sidebar: auto-collapse di <1280px
- Map/Graph: responsive canvas, min-height 500px
- Tables: horizontal scroll di viewport kecil

---

## 6. Claude Code Prompt

Berikut adalah prompt lengkap yang bisa digunakan untuk membangun sistem LENSA dari nol menggunakan Claude Code:

---

**PROMPT:**

Bangun Dashboard Information Management System dengan codename LENSA (Layanan Eksploitasi, Navigasi, Surveilans, dan Analisis). Ini adalah sistem pengelolaan intelijen terpadu berbasis web.

**TECH STACK:**

- Next.js 15 (App Router, TypeScript strict mode)
- Tailwind CSS 4 + shadcn/ui (dark theme, intel/military aesthetic)
- Zustand 5 untuk state management
- TanStack Query v5 untuk server state
- vis-network 9.x untuk force-directed graph
- MapLibre GL JS untuk map dengan satellite imagery
- Supabase (PostgreSQL, Auth, RLS, Realtime, Storage)
- Inter font untuk UI, JetBrains Mono untuk data

**ARSITEKTUR:**

4 Panel utama:

1. Peta Jaringan (Network Map) — vis-network force-directed graph, node types: Person/Organization/Location/Event/Asset, edge types: Affiliation/Communication/Financial/Kinship/Command, manual input, minimap
2. Mapping Pergerakan (Movement Mapping) — MapLibre satellite map, waypoint plotting dengan timestamp, heatmap mode, route drawing, geofence alerts
3. Anteseden/Profiling — entity profile cards (foto, bio, alias, threat level), relationship mini-graph, dossier builder, document attachment, risk scoring (Low/Medium/High/Critical), activity timeline
4. Pelaporan Harian (Daily Reporting) — structured report template per front, approval workflow (Draft>Review>Approved>Distributed), auto-populate highlights dari panel lain (last 24h), PDF export, versioning

6 Input Sources (setiap input wajib di-tag):

1. Tim Khusus (HUMINT) — structured debrief template
2. Men on the Street (HUMINT) — simplified quick-entry form
3. OSINT — manual input + paste URL/text
4. Surveilans Udara — image upload, coordinate tagging, annotation
5. Koordinasi — meeting notes form, action items
6. SIGINT — structured intercept form, metadata fields

Setiap panel terbagi 3 tab (Three-Front System):

- Front Politik (warna: purple #8b5cf6)
- Front Bersenjata (warna: red #ef4444)
- Front Clandestine (warna: amber #f59e0b)

Data terpisah per front tapi bisa cross-reference via entity linking.

**ROUTE STRUCTURE:**

```
/dashboard/network-map/[front]
/dashboard/movement/[front]
/dashboard/profiling/[front]
/dashboard/reporting/[front]
/dashboard/admin/users
/dashboard/admin/audit
```

di mana `[front]` = politik | bersenjata | clandestine

**DATABASE (Supabase PostgreSQL):**

Enums: front\_type, source\_type, classification\_level, node\_type, edge\_type, report\_status, threat\_level, user\_role, audit\_action, reliability\_rating, info\_rating

Tabel utama:

- user\_profiles (role RBAC: super\_admin/commander/analyst/field\_operator/viewer, clearance level, front\_access array)
- intel\_entries (master data, panel+front+source+classification tagging)
- network\_nodes + network\_edges (Panel 1: graph data)
- movement\_waypoints (Panel 2: geo data dengan lat/long/timestamp)
- entity\_profiles (Panel 3: profiling data, threat\_level, aliases, timeline JSONB)
- daily\_reports (Panel 4: status workflow, content per front, approval chain)
- audit\_logs (semua CRUD logged via trigger)
- file\_attachments (Supabase Storage reference)

Semua tabel wajib RLS enabled. Policy berdasarkan: clearance level >= classification, front\_access match, role permissions.

Helper functions: get\_user\_role(), get\_user\_clearance(), get\_clearance\_num(), get\_user\_front\_access(), audit\_trigger\_fn()

**SECURITY (NON-NEGOTIABLE):**

- MFA wajib (TOTP)
- JWT: access token 15 min, refresh 7 hari
- Password: min 12 chars, complexity enforced
- Account lockout: 5 attempts = 15 min lock
- RLS pada setiap tabel
- Audit log via PostgreSQL trigger
- TLS 1.3, HSTS, strict CSP headers
- Rate limiting: 100 req/min user, 10 req/min auth
- Input sanitization: XSS/SQLi prevention
- Sensitive columns encrypted via pgcrypto
- Classification levels: Biasa(1) < Terbatas(2) < Rahasia(3) < Sangat Rahasia(4)

**UI/UX:**

- Dark theme military aesthetic (bg: #0a0e17, card: #111827)
- Sidebar kiri collapsible (240px/64px): 4 panel nav + 6 source filter checkboxes
- Front tabs horizontal di bawah topbar (3 tabs dengan warna front)
- Detail sidebar slide-in dari kanan
- Responsive: desktop 1920x1080 primary, tablet landscape secondary
- Badges: SourceBadge, FrontBadge, ClassificationBadge, ThreatLevelBadge

**COMPONENT HIERARCHY:**

- Layout: Sidebar, TopBar, FrontTabs, DetailSidebar
- Panels: NetworkGraph, MovementMap, EntityGrid, ReportEditor
- Forms: IntelEntryForm, NodeForm, WaypointForm, ProfileForm
- Shared: badge components, filter components

**PHASE IMPLEMENTATION:**

1. Foundation (minggu 1-2): scaffold, Supabase schema + RLS, auth + MFA, base layout + front tabs, design tokens
2. Core Panels (minggu 3-5): Peta Jaringan (vis-network CRUD), Mapping Pergerakan (MapLibre GL JS), three-front tab system, source tagging
3. Intel Panels (minggu 6-7): Profiling (entity cards + mini graph), Pelaporan Harian (report builder + approval), cross-panel linking, search/filter
4. Integration (minggu 8-9): 6 source feed integration, audit system, classification enforcement, PDF export, realtime, performance
5. Testing (minggu 10): security audit, load test, UAT, deploy

**CONSTRAINTS:**

- TypeScript strict mode, no `any`
- Semua API calls melalui Next.js Route Handlers (client tidak langsung ke Supabase)
- Error boundaries di setiap panel
- Loading skeletons untuk async content
- Optimistic updates untuk UX
- vis-network: virtual rendering jika >500 nodes
- Map tiles: lazy loading + caching
- Gunakan Supabase Realtime untuk live updates antar-user

Mulai dari Phase 1: setup project, buat Supabase schema lengkap (semua tabel, enums, RLS, functions, triggers, indexes), lalu implementasi auth flow dengan MFA dan base layout dashboard.

---

## 7. Google Stitch Prompt

Berikut adalah prompt yang dioptimalkan untuk Google Stitch (AI app builder) untuk membangun sistem LENSA.

---

**PROMPT:**

Buatkan aplikasi web bernama **LENSA** (Layanan Eksploitasi, Navigasi, Surveilans, dan Analisis) — sebuah Dashboard Information Management System untuk pengelolaan intelijen terpadu.

**OVERVIEW APLIKASI:**\
Aplikasi ini memiliki 4 panel utama dan 6 sumber input intelijen. Setiap panel memiliki 3 tab berdasarkan kategori front: Front Politik, Front Bersenjata, dan Front Clandestine. Data terpisah per front tetapi bisa saling referensi melalui entity linking.

**AUTENTIKASI & KEAMANAN:**

- Gunakan Firebase Auth dengan MFA (TOTP) wajib untuk semua user
- 5 role user: Super Admin (full access), Commander (view all + approve reports), Analyst (CRUD intel entries), Field Operator (create entries only), Viewer (read only)
- Setiap user memiliki clearance level (1-4) dan front\_access array yang menentukan data mana yang bisa diakses
- 4 level klasifikasi data: Biasa (1), Terbatas (2), Rahasia (3), Sangat Rahasia (4)
- User hanya bisa melihat data dengan classification level <= clearance level mereka
- Semua operasi CRUD harus di-log ke tabel audit\_logs

**PANEL 1 — PETA JARINGAN (Network Map):** Panel interaktif yang menampilkan force-directed graph untuk memvisualisasikan jaringan hubungan antar-entitas.

- Tipe node: Person, Organization, Location, Event, Asset — masing-masing dengan ikon dan warna berbeda
- Tipe edge/hubungan: Affiliation, Communication, Financial, Kinship, Command — dengan gaya garis berbeda (solid, dashed, dotted)
- Fitur: zoom, pan, drag node, minimap navigator, search/filter node, detail panel saat klik node
- Input manual: form untuk tambah node baru dan definisikan hubungan antar-node
- Setiap node dan edge memiliki tag front (Politik/Bersenjata/Clandestine) dan source tag
- Gunakan library graph visualization seperti vis.js atau Cytoscape.js

**PANEL 2 — MAPPING PERGERAKAN (Movement Mapping):** Panel peta interaktif dengan satellite imagery untuk melacak pergerakan entitas.

- Gunakan Google Maps API dengan layer satellite
- Fitur waypoint plotting: user menandai titik-titik pergerakan dengan timestamp
- ~~Timeline slider untuk animasi pergerakan berdasarkan waktu~~ _(dihapus dari scope per 2026-12-15: playback tidak dipakai)_
- Heatmap mode untuk visualisasi konsentrasi aktivitas
- Route drawing: gambar jalur pergerakan antar waypoint
- Geofence alerts: definisikan area dan notifikasi jika ada waypoint masuk area tersebut
- Setiap waypoint memiliki koordinat (lat/long), timestamp, deskripsi, source tag, dan front tag
- Input manual: klik pada peta untuk tambah waypoint baru

**PANEL 3 — ANTESEDEN/PROFILING:** Panel untuk mengelola profil mendalam dari entitas yang dimonitor.

- Entity profile cards: foto, nama, alias (array), bio, threat level (Low/Medium/High/Critical)
- Relationship mini-graph: tampilkan koneksi entitas ini dengan entitas lain (subset dari Panel 1)
- Dossier builder: kompilasi semua intel terkait satu entitas dari semua panel
- Document attachment: upload dan attach file ke profil entitas via Cloud Storage
- Risk scoring visual: badge warna berdasarkan threat level
- Activity timeline: kronologis semua aktivitas dan intel terkait entitas

**PANEL 4 — PELAPORAN HARIAN (Daily Reporting):** Panel untuk membuat, review, dan mendistribusikan laporan harian per front.

- Structured report template: judul, ringkasan situasi, detail per front, rekomendasi
- Approval workflow: Draft → Review → Approved → Distributed (status badge visual)
- Auto-populate highlights: tarik data signifikan dari 3 panel lainnya dalam 24 jam terakhir
- Versioning: simpan histori setiap versi laporan
- Export: generate PDF dari laporan yang sudah approved

**6 SUMBER INPUT (wajib di-tag pada setiap entry):**

1. Tim Khusus (HUMINT) — form debrief terstruktur: tanggal, lokasi, detail pengamatan, assessment, lampiran
2. Men on the Street (HUMINT) — form quick-entry: lokasi, waktu, observasi singkat, foto opsional
3. OSINT — form: URL source, platform, konten, screenshot, analisis
4. Surveilans Udara — upload gambar aerial, coordinate tagging, drawing annotation
5. Koordinasi — meeting notes: peserta, agenda, keputusan, action items
6. SIGINT — form intercept: tipe sinyal, frekuensi, metadata, konten, analisis

Setiap input memiliki:

- Reliability rating (A–F)
- Information rating (1–6)
- Classification level: Biasa/Terbatas/Rahasia/Sangat Rahasia
- Front assignment: Politik/Bersenjata/Clandestine
- Timestamp otomatis

**DESIGN & UI:**

- Dark theme dengan estetika militer/intelijen
- Background: #0a0e17, card: #111827
- Warna per front: Politik = Purple (#8b5cf6), Bersenjata = Red (#ef4444), Clandestine = Amber (#f59e0b)
- Sidebar kiri collapsible untuk navigasi 4 panel + 6 source filter checkboxes
- Front tabs horizontal di bawah topbar dengan indikator warna front
- Detail sidebar slide-in dari kanan
- Font: Inter untuk UI, monospace untuk data
- Responsive: desktop 1920×1080 primary, tablet landscape secondary

**DATABASE (Firestore atau Cloud SQL):**

Koleksi/Tabel utama:

- **users** — id, email, displayName, role, clearanceLevel, frontAccess\[\], avatarUrl, createdAt, updatedAt
- **intelEntries** — id, title, content, panelType, frontType, sourceType, classificationLevel, reliabilityRating, infoRating, locationName, latitude, longitude, reportedBy, createdAt, updatedAt
- **networkNodes** — id, label, nodeType, frontType, description, metadata{}, posX, posY, intelEntryId, createdAt
- **networkEdges** — id, sourceNodeId, targetNodeId, edgeType, frontType, label, weight, intelEntryId, createdAt
- **movementWaypoints** — id, entityId, latitude, longitude, altitude, recordedAt, description, frontType, sourceType, intelEntryId, createdAt
- **entityProfiles** — id, name, aliases\[\], photoUrl, bio, frontType, threatLevel, classificationLevel, riskScore, activityTimeline\[\], createdAt, updatedAt
- **dailyReports** — id, reportDate, title, frontType, content, status, authorId, reviewerId, approvedAt, version, previousVersionId, createdAt, updatedAt
- **auditLogs** — id, userId, action, tableName, recordId, oldValues{}, newValues{}, ipAddress, timestamp
- **fileAttachments** — id, fileName, filePath, fileSize, mimeType, uploadedBy, linkedTable, linkedRecordId, classificationLevel, createdAt

Security rules: user hanya bisa read data dimana classificationLevel <= user.clearanceLevel DAN frontType ada di user.frontAccess array.

**FITUR TAMBAHAN:**

- Real-time listeners untuk live updates antar user
- Search global full-text across semua koleksi
- Filter gabungan: front, source, classification, date range, threat level
- Dashboard summary: statistik entries per panel, per front, per source
- Notification untuk laporan pending review dan entry baru

**HALAMAN:**

- /login — login dengan MFA
- /dashboard — overview dengan summary cards
- /dashboard/network-map/:front — Panel 1
- /dashboard/movement/:front — Panel 2
- /dashboard/profiling/:front — Panel 3
- /dashboard/reporting/:front — Panel 4
- /dashboard/admin/users — manajemen user (Super Admin)
- /dashboard/admin/audit — audit log viewer

Mulai dari halaman login, layout dashboard dengan sidebar dan front tabs, kemudian Panel 1 (Peta Jaringan) sebagai panel pertama yang fungsional.
