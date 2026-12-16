# LENSA IMS

Dashboard Information Management System — spesifikasi lengkap di [`docs/LENSA IMS — Technical Documentation.md`](docs/LENSA%20IMS%20—%20Technical%20Documentation.md).
UI/UX bersumber dari project Stitch **LENSA Intelligence Dashboard** (token desain ada di `app/globals.css`).

## Status implementasi

| Phase | Status |
| --- | --- |
| 1 — Foundation (scaffold, schema + RLS, auth + MFA, layout) | **Selesai** (belum diuji end-to-end terhadap Supabase asli) |
| 2 — Core Panels (Peta Jaringan, Mapping Pergerakan) | **Selesai** (build lulus; belum diuji dengan data/DB asli) |
| 3 — Intel Panels (Profiling, Pelaporan) | **Selesai** (kode + build; belum diuji dengan DB asli) |
| 4 — Integrasi & Security (audit viewer, export, notifikasi, lampiran terenkripsi) | **Selesai sebagian** — lihat "Belum dikerjakan" |
| 5 — Testing & Deployment | **Sebagian** — tes otomatis, CI, Docker, skrip load test, runbook. Pentest, UAT, dan load test nyata belum (butuh staging) |

## Setup

```bash
npm install
cp .env.example .env.local   # isi kunci Supabase + DATABASE_URL (password database)
npm run dev
```

### 0. Mode UI-only (default)

Tanpa env apa pun, `npm run dev` berjalan **tanpa login dan tanpa backend**: user tiruan (super_admin), data fiktif (`lib/preview.ts`),
penulisan ditolak (403). Halaman `/login` dan `/signup` bisa dibuka langsung; keduanya hanya tampilan (akun tidak disimpan). Pendaftaran tidak memakai Supabase.
Untuk menyalakan backend nyata set `LENSA_BACKEND=1` (wajib di produksi) dan isi env Supabase.

### 1. Terapkan schema

Terapkan **berurutan** `supabase/migrations/20261215000000_lensa_foundation.sql` lalu `20261216000000_lensa_phase3_4.sql` ke project Supabase
(`supabase db push`, atau jalankan di SQL Editor). Buat juga `FILE_ENCRYPTION_KEY` (`openssl rand -base64 32`) di `.env.local`. Migrasi ini membuat enum, tabel, fungsi helper,
trigger audit, RLS, dan index.

### 1b. Akses data: Drizzle + RLS

`DATABASE_URL` (transaction pooler) terhubung sebagai role `postgres` yang **melewati RLS**. Karena itu seluruh
query data user wajib lewat `withRls(userId, fn)` di `lib/db/index.ts`, yang dalam satu transaksi berpindah ke role
`authenticated` dan mengisi klaim JWT sehingga `auth.uid()` + semua policy berlaku. Jangan memakai client Drizzle langsung.
`drizzle/schema.ts` hanya cermin bertipe; DDL/RLS tetap di `supabase/migrations/`.

### 2. Pengaturan yang hanya bisa diset di dashboard Supabase

Kode tidak dapat menegakkan ini; wajib dikonfigurasi (Authentication → …):

- **MFA**: aktifkan TOTP (enroll & verify).
- **JWT expiry**: `900` detik (15 menit). **Refresh token**: batas 7 hari (aktifkan time-box sessions / inactivity timeout).
- **Password**: panjang minimum 12, wajib huruf besar/kecil/angka/simbol.
- **Sign-ups**: nonaktifkan (sistem tertutup; user dibuat admin). Matikan semua provider sosial.
- **Network restrictions**: IP allowlist bila memungkinkan.

### 3. Buat super admin pertama

Buat user lewat Authentication → Users, lalu naikkan haknya (profil dibuat otomatis sebagai `viewer`):

```sql
update public.user_profiles
set role = 'super_admin', clearance = 'sangat_rahasia',
    front_access = '{politik,bersenjata,clandestine}', full_name = 'Nama Lengkap'
where id = '<uuid user>';
```

## Arsitektur singkat

- `proxy.ts` — gerbang: belum login → `/login`; sesi tanpa MFA (aal1) hanya boleh ke `/login`; rate limit (100 req/mnt per user, 10 req/mnt auth per IP).
- `app/(auth)/login` — login + enrolment/verifikasi TOTP via Server Actions; account lockout 5× gagal → 15 menit (`login_attempts`, service role).
- `app/api/*` — Route Handlers; **client tidak pernah berbicara langsung ke Supabase**.
- `lib/auth/user.ts` — Data Access Layer (`getCurrentUser`); pembacaan sesi harus di dalam `<Suspense>` karena `cacheComponents` aktif.
- RLS: `can_read()` / `can_write()` (clearance ≥ klasifikasi **dan** front diizinkan) pada semua tabel data.

## Panel 1 & 2 (Phase 2)

- **Peta Jaringan** (`components/panels/network-graph.tsx`): vis-network, CRUD node/edge, tag sumber wajib, klaster
  (komponen terhubung ≥ 3), ekspor PNG/SVG, menu klik-kanan, filter 6 sumber, simpan posisi saat drag.
- **Mapping Pergerakan** (`components/panels/movement-map.tsx`): MapLibre GL (satelit Esri / OSM / hybrid), waypoint,
  timeline + animasi, heatmap, rute per entitas, geofence.
- Setiap node/edge/waypoint membuat satu `intel_entries` bertag (sumber, klasifikasi, rating) dalam satu transaksi,
  sehingga muncul di Overview.

## Batasan yang diketahui

- Rute prediksi manual & geofence hanya hidup selama sesi browser (belum ada tabelnya di schema dokumen).
- Peta Jaringan: tanpa minimap (vis-network tidak menyediakannya); alternatif aksesibel berupa daftar entitas.
- Peta memakai OpenFreeMap & Esri publik, diteruskan lewat `app/map-tiles` (browser tidak menghubungi penyedia langsung).
  Untuk produksi/jaringan tertutup gunakan tile server sendiri (ubah `UPSTREAM` di route tersebut dan `lib/map-styles.ts`).
- Belum ada pengujian otomatis; verifikasi UI/RLS terhadap Supabase asli masih harus dilakukan.

- Rate limiter in-memory (per-instance); ganti dengan store terpusat untuk multi-instance.
- CSP memakai `'unsafe-inline'` untuk script (belum nonce-based).
- Ikon Material Symbols dimuat dari Google Fonts (sesuai desain Stitch); untuk jaringan tertutup, self-host fontnya.
- Enkripsi kolom sensitif via `pgcrypto`, E2E file attachment, dan "MFA per sesi" untuk klasifikasi Sangat Rahasia dijadwalkan di Phase 4.

## Phase 3–5: ringkasan

- **Profiling** (`/dashboard/profiling/<front>`): daftar + cari (nama/alias/tag) + filter ancaman, dossier, timeline, afiliasi, mini relationship graph dari Peta Jaringan, lampiran.
- **Pelaporan Harian** (`/dashboard/reporting/<front>`): Draft → Review → Approved → Distributed, auto-populate highlight 24 jam, versioning (`report_versions`), ekspor PDF ber-watermark (nama + waktu), notifikasi saat distribusi.
  Alur status dipaksa di **dua lapis**: API (`lib/reports.ts`) dan trigger DB `guard_report_status` (hanya commander/super_admin yang boleh approve/distribute; laporan approved tak bisa diubah).
- **Admin**: Audit Log Viewer (filter, paginasi, ekspor CSV) dan Manajemen User (peran/clearance/front/aktif) — hanya super_admin, diverifikasi di DB.
- **Lampiran**: AES-256-GCM per file (envelope; kunci master di `FILE_ENCRYPTION_KEY`, bukan di DB/Storage), cek magic-bytes, maks 10 MB, bucket privat tanpa policy (akses hanya via server setelah lolos RLS).
- **Tes**: `npm test` (vitest) — enkripsi, CSV injection, validasi, alur status, gerbang preview, PDF, dan uji struktural bahwa setiap Route Handler memeriksa auth. `npm run typecheck`, `npm run lint`. CI: `.github/workflows/ci.yml`.
- **Deploy**: lihat `docs/DEPLOYMENT.md` (Dockerfile, env, checklist pentest/UAT, `loadtest/k6.js`).

### Belum dikerjakan (jujur)

- **Realtime**: publikasi `supabase_realtime` disiapkan di migrasi, tetapi klien memakai **polling 30 dtk** karena aturan "client tidak pernah berbicara langsung ke Supabase". Realtime sungguhan butuh SSE/WebSocket via server.
- **MFA per sesi untuk "Sangat Rahasia"** (step-up) belum ada. **Pencarian global** lintas panel belum ada (pencarian saat ini per panel).
- **Pembuatan akun/reset MFA** lewat UI belum ada (dashboard Supabase).
- Pentest, UAT, dan load test **tidak dapat saya jalankan** dari sini; hanya disiapkan alat dan checklist-nya.
