# LENSA IMS — Technical Documentation

Dashboard Information Management System

Dec 15, 2026 @JC

**Riwayat revisi**

| Versi | Tanggal | Perubahan |
| --- | --- | --- |
| 1.0 | 2026-12-15 | Dokumen awal (4 panel, 6 sumber, 3 front) |
| 1.1 | 2026-12-15 | Peta Jaringan memakai Three.js (3d-force-graph); playback Mapping Pergerakan dihapus; basemap MapLibre (OpenFreeMap + Esri) |
| 1.2 | 2026-12-15 | **Tambahan:** (1) Klaster Tim untuk akun & pelaporan — Timsus, Penggalangan, Bantuan Teknologi; (2) KPI jumlah laporan & jumlah laporan diteruskan; (3) Bangsit (Bangun Situasi); (4) Panel 5 — Aksi Gangguan Keamanan (peta geografis + grafik waktu & korban); (5) Klaster substansi Laporan Harian. Lihat §2.3, §2.7–§2.10, §3.2, §4, §5.4 |
| 1.4 | 2026-12-16 | **Penyederhanaan & Dashboard:** (1) sumber input disederhanakan dari 6 menjadi 3, yaitu Tim Khusus, Galangan, Bantuan Teknologi, selaras dengan klaster tim (migrasi `20261217000000_lensa_sources_3.sql`); (2) setiap profil di Anteseden/Profiling punya input foto; (3) semua grafik punya tooltip (hover, ketuk, atau fokus keyboard); (4) halaman "/" menjadi **Dashboard** yang merangkum data Peta Jaringan, Mapping Pergerakan, Anteseden/Profiling, Pelaporan Harian, Aksi Gangguan Keamanan, dan Bangsit; (5) seluruh halaman mobile-first & responsif. Lihat §2.4, §2.11 |
| 1.5 | 2026-12-16 | **Revisi (menggantikan bagian terkait di 1.2 & 1.4):** (1) sumber input = klaster tim = 7 tim: `tim_1`…`tim_5`, `timsus`, `bantek`; (2) jumlah aksi gangguan per pelaku; (3) Mapping Pergerakan menampilkan tanggal & urutan di titik, panah arah, dan perkiraan arah berikutnya; (4) peringkat personil pelapor paling produktif per tim; (5) Dashboard: Situasi Keamanan di atas Indikator Utama; (6) halaman `/signup`; login & pendaftaran tidak akan memakai Supabase (penggantinya belum ditentukan). Migrasi: `20261217000000_lensa_teams_7.sql`. |
| 1.3 | 2026-12-15 | **Mapping Pergerakan per orang:** setiap waypoint wajib milik satu orang. Orang dipilih dari profil di Profiling, atau ditambahkan baru langsung dari Mapping Pergerakan, yang otomatis membuat profil ringkas di Profiling. Lihat §2.3, §2.6, §2.10, §4.2–§4.5, §5.4 |

---

## 1. Implementation Plan

### 1.1 Project Overview

**Codename:** LENSA — Layanan Eksploitasi, Navigasi, Surveilans, dan Analisis

**Deskripsi:** Dashboard Information Management System untuk pengelolaan intelijen terpadu. Sistem ini mengintegrasikan 5 panel utama (Peta Jaringan, Mapping Pergerakan, Anteseden/Profiling, Pelaporan Harian, Aksi Gangguan Keamanan) dengan 3 sumber input (Tim Khusus, Galangan, Bantuan Teknologi — rev 1.4; sebelumnya 6 sumber). Setiap panel terbagi dalam 3 front: Politik, Bersenjata, dan Clandestine.

Sejak revisi 1.2:

- Setiap akun dan setiap laporan dikelompokkan ke salah satu dari 3 **Klaster Tim**: Timsus, Penggalangan, dan Bantuan Teknologi.
- Setiap butir laporan harian diklasterkan berdasarkan **inti substansinya**.
- Kinerja pelaporan diukur dengan **KPI**: jumlah laporan dan jumlah laporan diteruskan.
- Halaman **Bangsit (Bangun Situasi)** menyusun gambaran situasi terpadu untuk pimpinan dari seluruh panel.

### 1.2 Tech Stack

| Layer | Teknologi | Versi | Fungsi |
| --- | --- | --- | --- |
| Frontend | Next.js (App Router) | latest | SSR, routing, API routes |
| UI Components | shadcn/ui + Radix | latest | Component library |
| Styling | Tailwind CSS | latest | Utility-first CSS |
| State Management | Zustand | latest | Client state |
| Data Fetching | TanStack Query | latest | Server state, caching |
| Network Graph | Three.js + 3d-force-graph | 0.187 / 1.80 | Force-directed graph 3D/2D (Peta Jaringan) — menggantikan vis-network |
| Map Engine | MapLibre GL JS | 6.x | Satellite imagery, movement mapping, peta sebaran Aksi Gangguan Keamanan |
| Charts | Komponen SVG React kustom | — | Grafik tren waktu, korban, sebaran wilayah, KPI (tanpa library chart tambahan) |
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

**Phase 6 — Revisi 1.2: Klaster, KPI, Aksi Gangguan & Bangsit (Minggu 11–13)**

- Klaster Tim (Timsus / Penggalangan / Bantuan Teknologi):
  - kolom klaster pada akun dan laporan;
  - filter klaster di seluruh panel;
  - aturan visibilitas lintas klaster (§2.7, §3.2).
- Laporan harian per butir:
  - tabel `laphar_items` dengan klaster substansi multi-label (§2.8);
  - tampilan tabel bergaya spreadsheet;
  - impor dari rekap Excel yang sudah ada.
- KPI pelaporan:
  - jumlah laporan dan jumlah laporan diteruskan;
  - dipecah per klaster tim, per front, dan per periode;
  - kartu KPI di Overview dan Bangsit (§2.9).
- Panel 5 — Aksi Gangguan Keamanan:
  - CRUD kejadian;
  - peta sebaran MapLibre;
  - grafik tren waktu, korban, dan sebaran wilayah (§2.3).
- Bangsit:
  - halaman gambaran situasi terpadu untuk pimpinan;
  - narasi analis;
  - ekspor PDF (§2.3).
- Mapping Pergerakan per orang (rev 1.3):
  - waypoint wajib milik orang;
  - pilih dari Profiling atau tambah orang baru (profil ringkas otomatis);
  - cegah duplikat;
  - tab Pergerakan di profil.
- Migrasi DB, RLS, dan audit trigger untuk tabel baru, lalu UAT ulang per klaster.

### 1.5 Timeline Summary

| Phase | Durasi | Deliverables |
| --- | --- | --- |
| Foundation | 2 minggu | Auth, layout, DB schema |
| Core Panels | 3 minggu | Peta Jaringan, Mapping Pergerakan |
| Intel Panels | 2 minggu | Profiling, Pelaporan Harian |
| Integration | 2 minggu | Source feeds, audit, export |
| Testing | 1 minggu | Security audit, UAT, deploy |
| **Total MVP** | **10 minggu** | **Full system** |
| Revisi 1.2 | 3 minggu | Klaster Tim, laporan harian bersubstansi, KPI, Panel Aksi Gangguan Keamanan, Bangsit |

### 1.6 Risk Register

| Risk | Severity | Mitigation |
| --- | --- | --- |
| Data breach intelijen | Critical | E2E encryption, RLS, audit log, MFA wajib |
| Satellite tile latency | High | Tile caching, progressive loading, CDN |
| Performa graf 3D (>500 nodes) | Medium | Mode 2D, clustering, batasi label/glow, lazy load |
| Salah klasifikasi substansi laporan harian / klaster tim | Medium | Pilihan wajib + kategori "Lainnya" dengan keterangan, review supervisor, laporan distribusi substansi per periode |
| Data korban (pendatang/OAP/aparat) bocor atau disalahgunakan | High | Klasifikasi minimal Rahasia untuk detail kejadian, RLS, audit READ, agregat saja di Bangsit untuk peran viewer |
| Hitung ganda aksi gangguan (laporan harian + panel Aksi) | Medium | Kejadian dibuat dari butir laporan harian (tautan `laphar_item_id`), deteksi duplikat tanggal + lokasi + metode |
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

Setiap persona di atas juga tergabung dalam satu **Klaster Tim**: Timsus, Penggalangan, atau Bantuan Teknologi (lihat §2.7). Persona menentukan *apa yang boleh dilakukan* (role RBAC). Klaster menentukan *laporan milik tim mana* dan menjadi dimensi pengelompokan KPI.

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
- **Pelacakan per orang (rev 1.3).** Mapping Pergerakan berbasis orang, bukan titik lepas.
  - **Setiap waypoint wajib milik satu orang.** Rute otomatis menghubungkan waypoint orang itu sesuai urutan waktu. Garis prediksi jalur (route drawing) juga milik satu orang.
  - **Sumber data orang ada dua:**

    | Cara | Alur |
    | --- | --- |
    | **Pilih dari Profiling** | Cari profil yang sudah ada di Panel 3 (nama/alias), lalu tambahkan ke daftar orang yang dilacak di peta |
    | **Tambah orang baru** | Form ringkas langsung di Mapping Pergerakan. Sistem otomatis membuat profil di Profiling dan node *person* di Peta Jaringan, sehingga datanya tetap satu sumber |

  - **Profil ringkas.** Orang yang ditambahkan dari Mapping Pergerakan ditandai **"Profil perlu dilengkapi"** di Profiling, sampai analis melengkapi bio, afiliasi, dan dokumennya.
  - **Cegah duplikat.** Sebelum orang baru disimpan, sistem menampilkan profil yang namanya atau aliasnya mirip. Petugas memilih "pakai profil ini" atau tetap "buat baru".
  - **Tampilan per orang:**
    - setiap orang punya warna rute sendiri;
    - orang bisa ditampilkan/disembunyikan satu per satu, atau dilihat beberapa sekaligus untuk dibandingkan;
    - posisi terakhir tiap orang diberi penanda khusus.
  - **Riwayat per orang.** Klik orang di daftar akan memfokuskan peta ke rutenya dan menampilkan daftar waypoint-nya secara kronologis. Ini daftar statis, bukan playback.
  - **Terhubung ke Profiling.** Profil di Panel 3 mendapat tab **Pergerakan** berisi peta mini dan daftar waypoint orang tersebut, serta tombol "Buka di Mapping Pergerakan".
  - **Dari laporan harian (opsional).** Butir laporan harian bersubstansi *pergerakan* yang sudah ditautkan ke seseorang bisa dijadikan waypoint orang itu ("Jadikan waypoint").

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
- **Butir laporan harian (rev 1.2):** laporan harian terdiri dari butir-butir laporan yang strukturnya mengikuti rekap Excel yang saat ini dikerjakan manual ([contoh](contoh%20poin%204%20yang%20manual%20dilakukan.jpeg)). Kolomnya:

  | Kolom | Isi |
  | --- | --- |
  | No | Nomor urut |
  | Tanggal | Tanggal laporan |
  | Petugas | Pelapor |
  | Sumber | Sumber keterangan |
  | Tokoh YDM / Sasaran Antara | Tokoh yang dimaksud |
  | Klaster Substansi | Lihat §2.8 |
  | Inti Laporan | Ringkasan isi |
  | Keterangan | Catatan tambahan |

- **Klaster substansi (rev 1.2):** setiap butir wajib diberi ≥1 klaster inti substansi (§2.8). Tampilan laporan harian bisa difilter, dikelompokkan, dan dihitung per substansi.
- **Klaster tim (rev 1.2):** setiap butir dan setiap laporan harian bertanda klaster tim penyusunnya (Timsus / Penggalangan / Bantuan Teknologi). Rekap tersedia per klaster.
- **Diteruskan (rev 1.2):** butir yang sudah diteruskan ke pimpinan/satuan atas dicatat waktunya (`forwarded_at`) dan tujuannya (`forwarded_to`). Data ini menjadi dasar KPI "jumlah laporan diteruskan" (§2.9).
- **Promosi ke Aksi Gangguan (rev 1.2):** butir bersubstansi *Aksi Gangguan Keamanan* bisa langsung dijadikan record kejadian di Panel 5. Tautannya disimpan agar kejadian tidak terhitung ganda.
- **Impor Excel/CSV (rev 1.2):** rekap bulanan yang sudah ada bisa diimpor sekali jalan. Pemetaan kolom ditinjau dulu sebelum disimpan.

**Panel 5 — Aksi Gangguan Keamanan (rev 1.2)**

Daftar kejadian gangguan keamanan yang ditampilkan dalam peta geografis dan grafik. Acuan visual: [contoh poin 3](Contoh%20poin%203.jpeg) (Indikator Eskalasi Ancaman, Peta Kerawanan & Pergeseran Sasaran).

- **Daftar kejadian.** Setiap kejadian memuat:

  | Field | Isi |
  | --- | --- |
  | Tanggal | Tanggal & jam kejadian |
  | Tempat | Nama lokasi, distrik, kabupaten, provinsi, dan koordinat |
  | Pelaku | Teks bebas, opsional ditautkan ke node/entitas di Peta Jaringan & Profiling |
  | Metode | Lihat §4.1 `incident_method`, plus keterangan bila "Lainnya" |
  | Korban pendatang | Jumlah |
  | Korban OAP | Jumlah |
  | Korban aparat | Jumlah |

  Juga tersedia front, sumber, klasifikasi, kronologi singkat, dan lampiran.
- **Peta geografis (MapLibre).**
  - Titik kejadian diberi warna sesuai metode dan berukuran sesuai total korban.
  - Mode heatmap menampilkan kepadatan kejadian.
  - Agregasi per kabupaten berupa choropleth/gelembung, untuk menjawab "Sebaran Wilayah".
  - Klik titik membuka popup ringkas kejadian.
- **Grafik berdasarkan waktu:**
  - Tren jumlah aksi per bulan/minggu, bisa dibandingkan year-over-year (mis. Agustus 2025 vs Agustus 2026).
  - Tren korban per kategori dari waktu ke waktu.
  - Lonjakan pada tanggal tertentu (mis. 16–17 Agustus).
- **Grafik berdasarkan korban:**
  - Komposisi korban aparat (*hard target*) vs sipil (*soft target* = pendatang + OAP).
  - Rincian korban pendatang vs OAP.
  - Top-N kabupaten berdasarkan jumlah aksi dan jumlah korban.
- **Filter.** Rentang tanggal, front, kabupaten/distrik, metode, pelaku, dan klaster tim pelapor.
- **Ekspor.** CSV daftar kejadian, serta PNG/PDF untuk peta + grafik (masuk ke Bangsit).

**Bangsit — Bangun Situasi (rev 1.2)**

Halaman ringkasan situasi terpadu untuk pimpinan (commander) dan bahan paparan. Isinya disusun otomatis dari seluruh panel untuk periode yang dipilih (harian/mingguan/bulanan/kustom), lalu dilengkapi narasi analis.

- KPI pelaporan (§2.9): jumlah laporan, jumlah diteruskan, dan rasio, dipecah per klaster tim.
- Indikator eskalasi:
  - tren aksi gangguan dan perbandingan dengan periode sebelumnya (%);
  - lonjakan pada tanggal penting.
- Peta kerawanan: sebaran aksi per wilayah dan pergeseran sasaran (aparat → sipil).
- Distribusi substansi laporan harian: mis. "pergerakan naik 40% minggu ini".
- Entitas paling berpengaruh dari Peta Jaringan (top power score) dan pergerakan terbaru.
- Kotak narasi analis, wajib direview supervisor sebelum diteruskan:
  - "Alarm Intelijen";
  - "Kesimpulan";
  - "Insight".
- Ekspor PDF ber-watermark dan bernomor halaman (mis. 3/7). Bangsit yang diterbitkan mendapat versi dan tercatat di audit log.

### 2.4 Input Sources (3 Feeds — rev 1.4)

Sejak rev 1.4 sumber input disederhanakan menjadi 3, selaras dengan klaster tim (§2.7). Nilai enum `source_type`: `tim_khusus`, `galangan`, `bantuan_teknologi`.

| # | Source | Klaster tim | Cakupan | Input Method |
| --- | --- | --- | --- | --- |
| 1 | Tim Khusus | Timsus | HUMINT, debrief | Manual form, structured debrief template |
| 2 | Galangan | Penggalangan | Jaring lapangan, tokoh, koordinasi | Simplified quick-entry form, meeting notes |
| 3 | Bantuan Teknologi | Bantek | SIGINT, OSINT, surveilans udara | Intercept form, paste URL/teks, upload citra + coordinate tagging |

Pemetaan data lama (migrasi `20261217000000_lensa_sources_3.sql`): `tim_khusus` → Tim Khusus; `men_on_street`, `koordinasi` → Galangan; `osint`, `sigint`, `surveilans_udara` → Bantuan Teknologi.

Setiap input wajib di-tag dengan:

- Source type (1–3)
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
- Input dari 3 sumber bisa di-submit dan langsung muncul di panel terkait
- Network map menampilkan graph interaktif dengan minimal 500 nodes tanpa lag
- Movement map menampilkan satellite imagery dengan waypoint, rute, heatmap, dan geofence
- Profiling panel menampilkan entity card dengan relationship mini-graph
- Daily report bisa di-generate, di-review, dan di-export sebagai PDF
- Audit log mencatat semua operasi CRUD dengan user, timestamp, dan IP
- RLS memastikan user hanya melihat data sesuai role dan clearance level
- Sistem berjalan responsif di desktop (1920×1080 primary target)

Tambahan revisi 1.2:

- **Klaster tim:**
  - Setiap akun memiliki tepat satu klaster tim.
  - Setiap butir laporan harian dan dokumen laporan harian otomatis bertanda klaster penyusunnya.
  - Filter klaster tersedia di Pelaporan, Aksi Gangguan, Overview, dan Bangsit.
- **Klaster substansi laporan harian:**
  - Butir laporan harian tidak bisa disimpan tanpa minimal satu klaster substansi.
  - Pilihan "Lainnya" wajib disertai keterangan.
- **KPI:** "Jumlah Laporan" dan "Jumlah Laporan Diteruskan" tampil di Overview dan Bangsit. Angkanya sama dengan hasil query langsung ke database untuk periode, front, dan klaster yang sama.
- **Aksi Gangguan Keamanan:**
  - Kejadian bisa dibuat, diubah, dan dihapus.
  - Setiap kejadian tampil sebagai titik di peta.
  - Grafik tren waktu dan grafik korban (pendatang/OAP/aparat) ikut berubah sesuai filter.
  - Total korban di grafik sama dengan jumlah di daftar.
- **Bangsit:**
  - Bangsit bisa disusun untuk periode tertentu, diberi narasi, direview, dan diekspor ke PDF ber-watermark.
  - Ekspor tercatat di audit log.

Tambahan revisi 1.3:

- **Waypoint per orang.** Waypoint tidak bisa disimpan tanpa orang. Orangnya harus berupa entitas *person*, bukan organisasi atau lokasi.
- **Pilih dari Profiling.** Orang dari Profiling bisa ditambahkan ke peta, dan seluruh waypoint-nya langsung tampil.
- **Tambah orang baru.** Orang yang ditambahkan dari Mapping Pergerakan langsung muncul di Profiling (berlabel "Profil perlu dilengkapi") dan sebagai node *person* di Peta Jaringan.
- **Peringatan duplikat.** Saat menambah orang yang nama/aliasnya mirip profil yang sudah ada, peringatan duplikat muncul sebelum data disimpan.
- **Tampilan per orang.** Setiap orang tampil dengan warna rute sendiri. Tab Pergerakan di profil menampilkan waypoint yang sama dengan di Mapping Pergerakan.

### 2.7 Klaster Tim (Akun & Pelaporan) — rev 1.2

Akun dan pelaporan dikelompokkan ke dalam 3 klaster tim. Klaster adalah **dimensi organisasi** yang berdiri di samping role RBAC (§3.2): role mengatur hak akses, klaster mengatur kepemilikan laporan dan pengelompokan KPI.

| Kode | Klaster | Cakupan (indikatif, perlu konfirmasi) |
| --- | --- | --- |
| `timsus` | Timsus (Tim Khusus) | Pengumpulan keterangan di lapangan, debrief, pengamatan langsung |
| `penggalangan` | Penggalangan | Penggalangan tokoh/sasaran antara, pembinaan jaringan, cipta kondisi |
| `bantek` | Bantuan Teknologi | Dukungan teknis: SIGINT, OSINT, surveilans udara, analisis digital, pemetaan |

Aturan:

- **Satu klaster per akun.**
  - Disimpan di `user_profiles.team_cluster`.
  - Hanya `super_admin` yang bisa mengubahnya, dan perubahannya tercatat di audit log.
  - Akun pimpinan (`commander`, `super_admin`) boleh tanpa klaster (`NULL`), karena mereka melihat lintas klaster.
- **Laporan mewarisi klaster pembuat.**
  - Berlaku untuk butir laporan harian, laporan harian, kejadian Aksi Gangguan, dan Bangsit.
  - Klaster diisi di server dari profil pembuat, bukan dari input klien, agar tidak bisa dipalsukan.
- **Visibilitas default:**

  | Role | Baca | Tulis |
  | --- | --- | --- |
  | `field_operator`, `viewer` | Laporan klaster sendiri | Sesuai role |
  | `analyst`, supervisor | Lintas klaster, untuk korelasi | Hanya klaster sendiri |
  | `commander`, `super_admin` | Semua | Semua |

  Aturan clearance dan front tetap berlaku di atas aturan klaster.
- **Bukan sumber input.** Klaster `timsus` berbeda dari sumber input "Tim Khusus" (§2.4). Sumber input menjelaskan *dari mana informasi berasal*. Klaster menjelaskan *tim mana yang melaporkan*.

### 2.8 Klaster Substansi Laporan Harian — rev 1.2

Setiap butir laporan harian diklasterkan berdasarkan inti substansinya. Ini menggantikan kolom "Klaster" yang selama ini diisi manual di rekap Excel.

| Kode | Klaster substansi | Cakupan |
| --- | --- | --- |
| `pergerakan` | Pergerakan / Perpindahan Tempat | Perpindahan individu/kelompok, rencana bergeser ke wilayah lain, posisi terakhir |
| `konsolidasi` | Konsolidasi / Pertemuan | Rapat, pertemuan, konsolidasi atau pengukuhan kelompok |
| `pengadaan_senamu` | Pengadaan Senamu | Senjata & amunisi: pembelian, penyelundupan, perampasan, penyimpanan |
| `bahan_makanan` | Bahan Makanan | Pengadaan/pengumpulan logistik bahan makanan |
| `pendanaan` | Pendanaan | Pencarian/pengumpulan dana, iuran, pemerasan, aliran dana |
| `aksi_gangguan` | Aksi Gangguan Keamanan | Penyerangan, penembakan, pembakaran, ancaman. Bisa dipromosikan menjadi kejadian di Panel 5 |
| `provokasi_media` | Provokasi di Media | Propaganda, disinformasi, hasutan, ajakan aksi di media sosial/massa |
| `lainnya` | Lainnya | Tidak masuk kategori di atas. **Wajib** diisi keterangan |

Aturan:

- **Multi-label.** Satu butir bisa memiliki lebih dari satu substansi (mis. konsolidasi + pendanaan). Salah satunya ditandai sebagai **substansi utama**.
  - KPI dan grafik utama menghitung berdasarkan substansi utama, sehingga jumlahnya sama dengan total butir.
  - Tampilan rincian bisa menghitung semua label. Total di tampilan ini bisa melebihi jumlah butir, dan hal itu diberi catatan di UI.
- **Saran otomatis (opsional, fase lanjut).** Sistem bisa menyarankan substansi dari kata kunci pada "Inti Laporan", mis. "bergeser" → pergerakan, "rapat" → konsolidasi. Saran tidak pernah disimpan tanpa konfirmasi petugas.
- **Daftar bisa diperluas.** Daftar dikelola sebagai enum. Penambahan kategori dilakukan lewat migrasi dan di-review admin.

### 2.9 KPI Pelaporan — rev 1.2

| KPI | Definisi | Rumus |
| --- | --- | --- |
| **Jumlah Laporan** | Butir laporan harian yang sudah dikirim (status ≠ `draft`), dengan tanggal laporan dalam periode | `COUNT(*) WHERE status <> 'draft' AND report_date BETWEEN :from AND :to` |
| **Jumlah Laporan Diteruskan** | Butir laporan harian yang sudah diteruskan ke pimpinan/satuan atas dalam periode | `COUNT(*) WHERE forwarded_at IS NOT NULL AND report_date BETWEEN :from AND :to` |
| Rasio diteruskan (turunan) | Persentase laporan yang diteruskan | `diteruskan / jumlah × 100%` |

- **Kapan sebuah butir "diteruskan":**
  - Pimpinan (role `commander`/`super_admin`; persona Supervisor) menekan aksi **Teruskan** dan mengisi tujuan (`forwarded_to`), atau
  - laporan harian yang memuat butir tersebut mencapai status `distributed`. Semua butirnya otomatis ditandai diteruskan.
  - Setiap penerusan tercatat di audit log dengan aksi `UPDATE`, dengan `new_value.forwarded_at`.
- **Dimensi pemecah:**
  - periode (harian / mingguan / bulanan / kustom);
  - klaster tim (Timsus / Penggalangan / Bantuan Teknologi);
  - front;
  - petugas;
  - klaster substansi.
- **Tampilan:**
  - Kartu KPI di Overview dan Bangsit, dengan delta terhadap periode sebelumnya (▲/▼ %) dan sparkline.
  - Tabel rekap per klaster tim, dengan kolom jumlah, diteruskan, dan rasio.
- **Zona waktu.** Batas hari/minggu/bulan dihitung pada zona waktu acuan operasi. Default yang diusulkan adalah WIT (`Asia/Jayapura`); perlu konfirmasi (§2.10).
- **Konsistensi angka.** KPI dihitung di database (view/fungsi pada §4.4) dan tunduk pada RLS. Akibatnya, user dengan cakupan klaster/front terbatas melihat KPI sesuai cakupannya.

### 2.10 Hal yang Perlu Dikonfirmasi — rev 1.2

Asumsi yang dipakai di dokumen ini, dan pertanyaan yang perlu dijawab pengguna sebelum implementasi:

1. **Klaster tim vs role.**
   - Dokumen ini mengasumsikan Timsus/Penggalangan/Bantuan Teknologi adalah dimensi **tambahan** di samping role RBAC, bukan pengganti.
   - Apakah satu akun boleh berada di lebih dari satu klaster?
   - Apakah aturan visibilitas lintas klaster di §2.7 sudah sesuai?
2. **"Laporan diteruskan".**
   - Diteruskan ke siapa (pimpinan Satgas, komando atas, instansi lain)?
   - KPI di sini menghitung **butir laporan harian**. Apakah yang dimaksud justru jumlah dokumen laporan harian?
3. **Bangsit.**
   - Bentuk keluaran yang diharapkan: dashboard di aplikasi, PDF, atau slide paparan (PPTX)?
   - Berapa frekuensi penyusunannya, dan siapa yang menyetujui?
4. **Korban.**
   - Perlu dipisah meninggal dunia / luka-luka?
   - Perlu kategori lain, mis. korban di pihak pelaku?
5. **Kode "SBM".** Kolom "Klaster" pada rekap Excel contoh berisi kode "SBM". Apa artinya, dan bagaimana pemetaannya ke 8 klaster substansi untuk impor data lama?
6. **Zona waktu.** Zona waktu acuan periode KPI dan Bangsit: WIT atau WIB?
7. **Metode aksi.** Finalisasi daftar metode aksi gangguan (§4.1 `incident_method`).
8. **Referensi wilayah.**
   - Referensi kode wilayah kabupaten/distrik yang dipakai.
   - Sumber batas wilayah (GeoJSON) untuk peta sebaran. Datanya disimpan lokal, tidak diambil dari layanan pihak ketiga.
9. **Pelacakan kelompok (rev 1.3).** Saat ini Mapping Pergerakan hanya melacak orang. Rekap laporan harian juga sering mencatat pergerakan **kelompok** (mis. "Pok …"). Perlukah kelompok/organisasi bisa dilacak juga, atau cukup dicatat lewat anggota-anggotanya?
10. **Data minimal orang baru (rev 1.3).** Form ringkas saat ini mewajibkan nama dan front. Alias, foto, tingkat ancaman, dan afiliasi bersifat opsional. Apakah ada field lain yang wajib diisi sejak awal?

### 2.11 Dashboard, Foto Profil & Tooltip Grafik (rev 1.4)

- **Dashboard ("/")**: ringkasan front aktif yang diambil dari query yang sama dengan halaman modulnya, sehingga angka selalu cocok:
  - kartu per modul: node & relasi Peta Jaringan, waypoint & orang dilacak, profil & ancaman tinggi/kritis, laporan & antrean review, aksi gangguan 30 hari & korban, serta dokumen Bangsit;
  - tren aksi 12 bulan vs tahun sebelumnya, postur ancaman (donat + profil teratas), aktor paling berpengaruh (skor pengaruh power map), aktivitas pergerakan 7 hari per orang, alur status laporan harian, KPI pelaporan (butir laporan harian), Bangsit terbaru, distribusi 3 sumber input, dan aktivitas terbaru lintas modul.
  - Filter sumber input di sidebar berlaku seperti di Peta Jaringan & Mapping Pergerakan.
- **Foto profil**: form profil dan "Orang Baru" (Mapping Pergerakan) punya input foto (unggah/seret-lepas, pratinjau, ganti, hapus).
  - Berkas JPG/PNG/WebP ≤ 8 MB dipotong persegi dan diperkecil ke 480 px di browser, lalu disimpan ulang sebagai JPEG. Metadata EXIF/GPS ikut terbuang.
  - Hasilnya disimpan di kolom `entity_profiles.photo_url` yang sudah ada, sebagai data URL tervalidasi (≤ 500 ribu karakter) di bawah RLS yang sama dengan profil.
- **Tooltip grafik**: semua grafik (tren, batang bertumpuk, batang peringkat, sparkline, donat, proporsi, mini-graf relasi & jalur) menampilkan tooltip saat hover, ketuk di perangkat sentuh, atau fokus keyboard. Ringkasan aria-label tetap ada untuk pembaca layar.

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

**Klaster tim (rev 1.2).** Selain role, setiap akun memiliki atribut `team_cluster`:

| Atribut | Nilai |
| --- | --- |
| `timsus` | Timsus |
| `penggalangan` | Penggalangan |
| `bantek` | Bantuan Teknologi |
| `NULL` | Hanya untuk `commander` dan `super_admin` |

Role menentukan *apa yang boleh dilakukan*. Klaster menentukan *laporan klaster mana yang terlihat dan dimiliki*. Matriks visibilitasnya ada di §2.7. Aturan clearance dan front tetap berlaku lebih dulu.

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

Catatan rev 1.2:

- **Detail kejadian Aksi Gangguan Keamanan** (pelaku, lokasi presisi, korban per kategori) default berklasifikasi `rahasia`.
- **Agregat tanpa identitas** di Bangsit (jumlah per kabupaten/bulan) boleh diturunkan ke `terbatas`. Penurunan ini harus dilakukan oleh `commander` dan tercatat di audit log.
- **Butir laporan harian** mengikuti klasifikasi yang dipilih petugas, minimal `terbatas`. Field "Sumber" dan "Tokoh YDM / Sasaran Antara" menyangkut identitas narasumber, jadi kolomnya dienkripsi dengan `pgcrypto` seperti kolom sensitif lainnya (§3.5).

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

-- rev 1.2
CREATE TYPE team_cluster AS ENUM ('timsus', 'penggalangan', 'bantek');
CREATE TYPE laphar_substance AS ENUM (
  'pergerakan', 'konsolidasi', 'pengadaan_senamu', 'bahan_makanan',
  'pendanaan', 'aksi_gangguan', 'provokasi_media', 'lainnya'
);
CREATE TYPE laphar_status AS ENUM ('draft', 'submitted', 'forwarded');
-- Daftar awal, final menunggu konfirmasi (§2.10 no. 7)
CREATE TYPE incident_method AS ENUM (
  'penembakan', 'penyerangan_senjata_tajam', 'pembakaran', 'penghadangan',
  'penyanderaan', 'peledakan', 'perusakan', 'ancaman_intimidasi', 'lainnya'
);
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
  team_cluster team_cluster,                 -- rev 1.2: Timsus / Penggalangan / Bantuan Teknologi
  unit TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  -- hanya pimpinan yang boleh tanpa klaster
  CONSTRAINT cluster_required CHECK (team_cluster IS NOT NULL OR role IN ('commander', 'super_admin'))
);
```

**intel\_entries (Master intelligence data)**

```sql
CREATE TABLE intel_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  panel TEXT NOT NULL CHECK (panel IN ('network_map', 'movement', 'profiling', 'reporting', 'security_incident')),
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
  -- rev 1.3: asal profil & status kelengkapan
  origin TEXT NOT NULL DEFAULT 'profiling' CHECK (origin IN ('profiling', 'movement')),
  needs_completion BOOLEAN NOT NULL DEFAULT false,  -- true untuk profil ringkas dari Mapping Pergerakan
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

**movement\_waypoints (Panel 2: Mapping Pergerakan)** — rev 1.3: didefinisikan setelah `entity_profiles` karena `person_id` merujuk ke sana

```sql
CREATE TABLE movement_waypoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  front front_type NOT NULL,
  -- rev 1.3: wajib milik satu orang (profil Profiling bertipe person); dulu entity_id → network_nodes, opsional
  person_id UUID NOT NULL REFERENCES entity_profiles(id) ON DELETE RESTRICT,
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

**daily\_reports (Panel 4: Pelaporan Harian)**

```sql
CREATE TABLE daily_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date DATE NOT NULL,
  front front_type NOT NULL,
  team_cluster team_cluster,                 -- rev 1.2: klaster penyusun (diisi server)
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

**laphar\_items (rev 1.2 — Butir Laporan Harian, Panel 4)**

Satu baris sama dengan satu baris rekap laphar. Kolom "No" tidak disimpan; nomor diturunkan dari urutan tampilan.

```sql
CREATE TABLE laphar_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date DATE NOT NULL,                              -- "Tanggal"
  front front_type NOT NULL,
  team_cluster team_cluster NOT NULL,                     -- diisi trigger dari profil pembuat
  daily_report_id UUID REFERENCES daily_reports(id) ON DELETE SET NULL,
  officer_code TEXT NOT NULL,                             -- "Petugas" (kode/inisial)
  informant BYTEA,                                        -- "Sumber" (pgcrypto)
  key_figure BYTEA,                                       -- "Tokoh YDM / Sasaran Antara" (pgcrypto)
  key_figure_node_id UUID REFERENCES network_nodes(id),   -- tautan opsional ke entitas
  substance_primary laphar_substance NOT NULL,            -- klaster substansi utama
  substances laphar_substance[] NOT NULL,                 -- semua label, termasuk yang utama
  substance_note TEXT,                                    -- wajib bila 'lainnya'
  summary TEXT NOT NULL,                                  -- "Inti Laporan"
  remarks TEXT,                                           -- "Ket"
  location_name TEXT,
  latitude DOUBLE PRECISION CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION CHECK (longitude BETWEEN -180 AND 180),
  source source_type NOT NULL,
  classification classification_level NOT NULL DEFAULT 'terbatas' CHECK (classification <> 'biasa'),
  reliability reliability_rating,
  info_quality info_rating,
  status laphar_status NOT NULL DEFAULT 'draft',
  forwarded_at TIMESTAMPTZ,                               -- dasar KPI "diteruskan"
  forwarded_by UUID REFERENCES auth.users(id),
  forwarded_to TEXT,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT substances_has_primary CHECK (substance_primary = ANY (substances)),
  CONSTRAINT other_needs_note CHECK (NOT ('lainnya' = ANY (substances)) OR coalesce(btrim(substance_note), '') <> ''),
  CONSTRAINT forwarded_consistent CHECK ((status = 'forwarded') = (forwarded_at IS NOT NULL))
);
```

**security\_incidents (rev 1.2 — Panel 5: Aksi Gangguan Keamanan)**

```sql
CREATE TABLE security_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at TIMESTAMPTZ NOT NULL,                       -- tanggal & jam kejadian
  front front_type NOT NULL,
  team_cluster team_cluster,                              -- klaster pelapor (NULL bila diinput pimpinan)
  -- tempat
  location_name TEXT NOT NULL,
  district TEXT,                                          -- distrik
  regency TEXT NOT NULL,                                  -- kabupaten/kota (agregasi "Sebaran Wilayah")
  province TEXT NOT NULL,
  region_code TEXT,                                       -- kode wilayah resmi (§2.10 no. 8)
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  -- pelaku & metode
  perpetrator TEXT NOT NULL,
  perpetrator_node_ids UUID[] NOT NULL DEFAULT '{}',      -- tautan ke network_nodes (divalidasi API)
  method incident_method NOT NULL,
  method_note TEXT,
  -- korban
  victims_migrant INT NOT NULL DEFAULT 0 CHECK (victims_migrant >= 0),   -- korban pendatang
  victims_oap INT NOT NULL DEFAULT 0 CHECK (victims_oap >= 0),           -- korban OAP
  victims_security INT NOT NULL DEFAULT 0 CHECK (victims_security >= 0), -- korban aparat
  victims_civilian INT GENERATED ALWAYS AS (victims_migrant + victims_oap) STORED,            -- soft target
  victims_total INT GENERATED ALWAYS AS (victims_migrant + victims_oap + victims_security) STORED,
  chronology TEXT,
  source source_type NOT NULL,
  classification classification_level NOT NULL DEFAULT 'rahasia',
  laphar_item_id UUID UNIQUE REFERENCES laphar_items(id) ON DELETE SET NULL,  -- cegah hitung ganda
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT other_method_needs_note CHECK (method <> 'lainnya' OR coalesce(btrim(method_note), '') <> '')
);
```

**situation\_briefs (rev 1.2 — Bangsit)**

```sql
CREATE TABLE situation_briefs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL CHECK (period_end >= period_start),
  front_scope front_type[] NOT NULL DEFAULT '{politik,bersenjata,clandestine}',
  cluster_scope team_cluster[] NOT NULL DEFAULT '{timsus,penggalangan,bantek}',
  snapshot JSONB NOT NULL,          -- angka KPI & data grafik saat disusun (dibekukan agar PDF konsisten)
  narrative JSONB NOT NULL DEFAULT '{}',  -- { alarm, kesimpulan, insight: [] }
  status report_status NOT NULL DEFAULT 'draft',  -- alur sama dengan laporan harian
  version INT NOT NULL DEFAULT 1,
  classification classification_level NOT NULL DEFAULT 'rahasia',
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

-- rev 1.3 ------------------------------------------------------------------

-- movement_waypoints: hanya terlihat bila profil orangnya juga terlihat
-- (subquery ke entity_profiles ikut tunduk RLS entity_profiles)
ALTER TABLE movement_waypoints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Waypoint read via person" ON movement_waypoints
  FOR SELECT USING (
    (
      front = ANY(get_user_front_access(auth.uid()))
      OR get_user_role(auth.uid()) IN ('super_admin', 'commander')
    )
    AND EXISTS (SELECT 1 FROM entity_profiles p WHERE p.id = person_id)
  );
CREATE POLICY "Waypoint insert" ON movement_waypoints
  FOR INSERT WITH CHECK (
    created_by = auth.uid()
    AND get_user_role(auth.uid()) <> 'viewer'
    AND EXISTS (SELECT 1 FROM entity_profiles p WHERE p.id = person_id)
  );

-- rev 1.2 ------------------------------------------------------------------

-- laphar_items: clearance + front + klaster tim (§2.7)
ALTER TABLE laphar_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Laphar read" ON laphar_items
  FOR SELECT USING (
    get_clearance_num(get_user_clearance(auth.uid())) >= get_clearance_num(classification)
    AND (
      front = ANY(get_user_front_access(auth.uid()))
      OR get_user_role(auth.uid()) IN ('super_admin', 'commander')
    )
    AND (
      team_cluster = get_user_team_cluster(auth.uid())
      OR get_user_role(auth.uid()) IN ('super_admin', 'commander', 'analyst')
    )
  );
CREATE POLICY "Laphar insert own cluster" ON laphar_items
  FOR INSERT WITH CHECK (
    created_by = auth.uid()
    AND get_user_role(auth.uid()) <> 'viewer'
    AND (
      front = ANY(get_user_front_access(auth.uid()))
      OR get_user_role(auth.uid()) IN ('super_admin', 'commander')
    )
  );  -- team_cluster dipaksa trigger set_team_cluster_fn
CREATE POLICY "Laphar update own draft or commander" ON laphar_items
  FOR UPDATE USING (
    (created_by = auth.uid() AND status = 'draft')
    OR get_user_role(auth.uid()) IN ('super_admin', 'commander')
  );  -- kolom forwarded_* hanya boleh diubah commander/super_admin (trigger laphar_forward_guard_fn)

-- security_incidents: clearance + front (fakta kejadian tidak dibatasi klaster)
ALTER TABLE security_incidents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Incident read" ON security_incidents
  FOR SELECT USING (
    get_clearance_num(get_user_clearance(auth.uid())) >= get_clearance_num(classification)
    AND (
      front = ANY(get_user_front_access(auth.uid()))
      OR get_user_role(auth.uid()) IN ('super_admin', 'commander')
    )
  );
CREATE POLICY "Incident write" ON security_incidents
  FOR INSERT WITH CHECK (
    created_by = auth.uid()
    AND get_user_role(auth.uid()) IN ('super_admin', 'commander', 'analyst', 'field_operator')
  );
CREATE POLICY "Incident update" ON security_incidents
  FOR UPDATE USING (
    created_by = auth.uid()
    OR get_user_role(auth.uid()) IN ('super_admin', 'commander')
  );

-- situation_briefs (Bangsit): pimpinan & analis; viewer hanya yang sudah distributed
ALTER TABLE situation_briefs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Bangsit read" ON situation_briefs
  FOR SELECT USING (
    get_clearance_num(get_user_clearance(auth.uid())) >= get_clearance_num(classification)
    AND (
      get_user_role(auth.uid()) IN ('super_admin', 'commander', 'analyst')
      OR (status = 'distributed' AND get_user_role(auth.uid()) = 'viewer')
    )
  );
CREATE POLICY "Bangsit write" ON situation_briefs
  FOR INSERT WITH CHECK (
    created_by = auth.uid()
    AND get_user_role(auth.uid()) IN ('super_admin', 'commander', 'analyst')
  );
CREATE POLICY "Bangsit update" ON situation_briefs
  FOR UPDATE USING (
    (created_by = auth.uid() AND status = 'draft')
    OR get_user_role(auth.uid()) IN ('super_admin', 'commander')
  );  -- transisi status mengikuti trigger alur laporan yang sama dengan daily_reports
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

-- rev 1.2 ------------------------------------------------------------------

-- Helper: get user team cluster
CREATE OR REPLACE FUNCTION get_user_team_cluster(uid UUID)
RETURNS team_cluster AS $$
  SELECT team_cluster FROM user_profiles WHERE id = uid;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Klaster laporan selalu diambil dari profil pembuat, bukan dari input klien
CREATE OR REPLACE FUNCTION set_team_cluster_fn()
RETURNS TRIGGER AS $$
BEGIN
  NEW.team_cluster := get_user_team_cluster(auth.uid());
  IF NEW.team_cluster IS NULL AND TG_TABLE_NAME = 'laphar_items' THEN
    RAISE EXCEPTION 'Akun tanpa klaster tim tidak dapat membuat butir laporan harian';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- BEFORE INSERT pada laphar_items, daily_reports, security_incidents

-- Hanya commander/super_admin yang boleh meneruskan (mengisi forwarded_*)
CREATE OR REPLACE FUNCTION laphar_forward_guard_fn()
RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.forwarded_at, NEW.forwarded_by, NEW.forwarded_to)
     IS DISTINCT FROM (OLD.forwarded_at, OLD.forwarded_by, OLD.forwarded_to)
     AND get_user_role(auth.uid()) NOT IN ('commander', 'super_admin') THEN
    RAISE EXCEPTION 'Hanya pimpinan yang dapat meneruskan laporan';
  END IF;
  IF NEW.forwarded_at IS NOT NULL AND OLD.forwarded_at IS NULL THEN
    NEW.forwarded_by := auth.uid();
    NEW.status := 'forwarded';
  END IF;
  NEW.team_cluster := OLD.team_cluster;  -- klaster tidak bisa dipindah lewat UPDATE
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- BEFORE UPDATE pada laphar_items

-- Laporan harian berstatus distributed → semua butirnya otomatis diteruskan
CREATE OR REPLACE FUNCTION daily_report_forward_items_fn()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'distributed' AND OLD.status IS DISTINCT FROM 'distributed' THEN
    UPDATE laphar_items
       SET forwarded_at = now(), forwarded_by = auth.uid(),
           forwarded_to = COALESCE(forwarded_to, 'Distribusi laporan harian'), status = 'forwarded'
     WHERE daily_report_id = NEW.id AND forwarded_at IS NULL AND status <> 'draft';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- AFTER UPDATE OF status pada daily_reports

-- KPI pelaporan (§2.9). SECURITY INVOKER agar tunduk RLS pemanggil.
-- Baris dengan team_cluster NULL dari ROLLUP = total semua klaster.
CREATE OR REPLACE FUNCTION kpi_laporan(
  p_from DATE, p_to DATE,
  p_cluster team_cluster DEFAULT NULL, p_front front_type DEFAULT NULL
)
RETURNS TABLE (
  team_cluster team_cluster,
  jumlah_laporan BIGINT,
  jumlah_diteruskan BIGINT,
  rasio_diteruskan NUMERIC
) AS $$
  SELECT
    li.team_cluster,
    COUNT(*) FILTER (WHERE li.status <> 'draft'),
    COUNT(*) FILTER (WHERE li.forwarded_at IS NOT NULL),
    ROUND(100.0 * COUNT(*) FILTER (WHERE li.forwarded_at IS NOT NULL)
          / NULLIF(COUNT(*) FILTER (WHERE li.status <> 'draft'), 0), 1)
  FROM laphar_items li
  WHERE li.report_date BETWEEN p_from AND p_to
    AND (p_cluster IS NULL OR li.team_cluster = p_cluster)
    AND (p_front IS NULL OR li.front = p_front)
  GROUP BY ROLLUP (li.team_cluster);
$$ LANGUAGE sql STABLE SECURITY INVOKER;

-- Agregat Aksi Gangguan per bulan & kabupaten (grafik waktu, korban, sebaran wilayah)
CREATE OR REPLACE VIEW v_incident_monthly WITH (security_invoker = true) AS
SELECT
  date_trunc('month', occurred_at AT TIME ZONE 'Asia/Jayapura')::date AS bulan,  -- zona waktu: §2.10 no. 6
  front,
  regency,
  COUNT(*)              AS jumlah_aksi,
  SUM(victims_migrant)  AS korban_pendatang,
  SUM(victims_oap)      AS korban_oap,
  SUM(victims_security) AS korban_aparat,
  SUM(victims_civilian) AS korban_sipil,
  SUM(victims_total)    AS korban_total
FROM security_incidents
GROUP BY 1, 2, 3;

-- Audit trigger untuk tabel baru
CREATE TRIGGER audit_laphar_items AFTER INSERT OR UPDATE OR DELETE ON laphar_items
  FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();
CREATE TRIGGER audit_security_incidents AFTER INSERT OR UPDATE OR DELETE ON security_incidents
  FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();
CREATE TRIGGER audit_situation_briefs AFTER INSERT OR UPDATE OR DELETE ON situation_briefs
  FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();

-- rev 1.3: Mapping Pergerakan per orang --------------------------------------

-- Waypoint hanya boleh untuk entitas bertipe person
CREATE OR REPLACE FUNCTION waypoint_person_check_fn()
RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM entity_profiles p JOIN network_nodes n ON n.id = p.node_id
     WHERE p.id = NEW.person_id AND n.node_type = 'person'
  ) THEN
    RAISE EXCEPTION 'Waypoint harus milik entitas bertipe person';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
CREATE TRIGGER waypoint_person_check BEFORE INSERT OR UPDATE OF person_id ON movement_waypoints
  FOR EACH ROW EXECUTE FUNCTION waypoint_person_check_fn();

-- "Tambah orang baru" dari Mapping Pergerakan: node person + profil ringkas dalam satu transaksi.
-- SECURITY INVOKER: tetap tunduk RLS insert network_nodes & entity_profiles milik pemanggil.
CREATE OR REPLACE FUNCTION create_person_quick(
  p_front front_type, p_full_name TEXT,
  p_aliases TEXT[] DEFAULT '{}', p_threat threat_level DEFAULT 'low', p_photo_url TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE v_node UUID; v_profile UUID;
BEGIN
  INSERT INTO network_nodes (front, node_type, label, photo_url, created_by)
  VALUES (p_front, 'person', btrim(p_full_name), p_photo_url, auth.uid())
  RETURNING id INTO v_node;

  INSERT INTO entity_profiles (node_id, front, full_name, aliases, photo_url, threat_level,
                               origin, needs_completion, created_by)
  VALUES (v_node, p_front, btrim(p_full_name), p_aliases, p_photo_url, p_threat,
          'movement', true, auth.uid())
  RETURNING id INTO v_profile;

  RETURN v_profile;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER;

-- Kandidat duplikat (nama/alias mirip) sebelum membuat orang baru; butuh ekstensi pg_trgm
CREATE OR REPLACE FUNCTION find_similar_persons(p_name TEXT, p_limit INT DEFAULT 5)
RETURNS TABLE (id UUID, full_name TEXT, aliases TEXT[], front front_type, score REAL) AS $$
  SELECT p.id, p.full_name, p.aliases, p.front,
         GREATEST(similarity(p.full_name, p_name),
                  COALESCE((SELECT MAX(similarity(a, p_name)) FROM unnest(p.aliases) a), 0)) AS score
  FROM entity_profiles p
  JOIN network_nodes n ON n.id = p.node_id AND n.node_type = 'person'
  WHERE p.full_name % p_name OR EXISTS (SELECT 1 FROM unnest(p.aliases) a WHERE a % p_name)
  ORDER BY score DESC
  LIMIT p_limit;
$$ LANGUAGE sql STABLE SECURITY INVOKER;

-- Trigger klaster & penerusan
CREATE TRIGGER set_cluster_laphar BEFORE INSERT ON laphar_items
  FOR EACH ROW EXECUTE FUNCTION set_team_cluster_fn();
CREATE TRIGGER set_cluster_daily_reports BEFORE INSERT ON daily_reports
  FOR EACH ROW EXECUTE FUNCTION set_team_cluster_fn();
CREATE TRIGGER set_cluster_incidents BEFORE INSERT ON security_incidents
  FOR EACH ROW EXECUTE FUNCTION set_team_cluster_fn();
CREATE TRIGGER laphar_forward_guard BEFORE UPDATE ON laphar_items
  FOR EACH ROW EXECUTE FUNCTION laphar_forward_guard_fn();
CREATE TRIGGER daily_report_forward_items AFTER UPDATE OF status ON daily_reports
  FOR EACH ROW EXECUTE FUNCTION daily_report_forward_items_fn();
```

### 4.5 Indexes

```sql
CREATE INDEX idx_intel_entries_panel_front ON intel_entries(panel, front);
CREATE INDEX idx_intel_entries_source ON intel_entries(source);
CREATE INDEX idx_intel_entries_classification ON intel_entries(classification);
CREATE INDEX idx_intel_entries_created_at ON intel_entries(created_at DESC);
CREATE INDEX idx_network_nodes_front ON network_nodes(front);
CREATE INDEX idx_network_edges_nodes ON network_edges(source_node, target_node);
CREATE INDEX idx_movement_waypoints_person ON movement_waypoints(person_id, timestamp);  -- rev 1.3 (dulu entity_id)
CREATE INDEX idx_movement_waypoints_geo ON movement_waypoints USING GIST (
  ST_MakePoint(longitude, latitude)
);
CREATE INDEX idx_entity_profiles_threat ON entity_profiles(threat_level);
CREATE INDEX idx_daily_reports_date ON daily_reports(report_date DESC, front);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
CREATE INDEX idx_file_attachments_resource ON file_attachments(resource_type, resource_id);

-- rev 1.3
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_entity_profiles_name_trgm ON entity_profiles USING GIN (full_name gin_trgm_ops);
CREATE INDEX idx_entity_profiles_needs_completion ON entity_profiles(needs_completion) WHERE needs_completion;

-- rev 1.2
CREATE INDEX idx_user_profiles_cluster ON user_profiles(team_cluster);
CREATE INDEX idx_laphar_items_kpi ON laphar_items(report_date DESC, team_cluster, front);
CREATE INDEX idx_laphar_items_substance ON laphar_items(substance_primary, report_date DESC);
CREATE INDEX idx_laphar_items_substances ON laphar_items USING GIN (substances);
CREATE INDEX idx_laphar_items_forwarded ON laphar_items(forwarded_at) WHERE forwarded_at IS NOT NULL;
CREATE INDEX idx_laphar_items_report ON laphar_items(daily_report_id);
CREATE INDEX idx_security_incidents_time ON security_incidents(occurred_at DESC, front);
CREATE INDEX idx_security_incidents_region ON security_incidents(regency, occurred_at DESC);
CREATE INDEX idx_security_incidents_geo ON security_incidents USING GIST (
  ST_MakePoint(longitude, latitude)
);
CREATE INDEX idx_situation_briefs_period ON situation_briefs(period_end DESC, status);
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
- Panel navigation (5 items, icon + label). Rev 1.2 menambah **5. Aksi Gangguan Keamanan**.
- **Bangsit** (rev 1.2): link ke halaman gambaran situasi; terlihat oleh `commander`, `super_admin`, `analyst`, dan oleh `viewer` bila sudah ada Bangsit yang didistribusikan.
- Chip klaster tim pengguna yang sedang login (Timsus / Penggalangan / Bantuan Teknologi) di kartu profil (rev 1.2)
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
- **Panel "Orang Dilacak" (rev 1.3).** Panel di sisi kiri peta, bisa diciutkan.
  - **Daftar orang yang sedang dilacak.** Tiap baris berisi foto/inisial, nama, swatch warna rute, jumlah waypoint, waktu posisi terakhir, dan toggle tampil/sembunyi.
  - **Tombol "+ Pilih dari Profiling".** Membuka dialog pencarian profil bertipe person (nama/alias, front, tingkat ancaman), bisa memilih lebih dari satu.
  - **Tombol "+ Tambah Orang Baru".** Membuka form ringkas: nama (wajib), alias, front (wajib, default front aktif), tingkat ancaman, dan foto. Saat nama diketik, muncul kartu "Mungkin sudah ada" berisi profil mirip, dengan tombol "Pakai profil ini".
  - **Klik baris orang.** Peta di-*fit* ke rute orang itu, dan daftar waypoint kronologisnya tampil di detail sidebar, dengan tautan "Buka profil".
- **Tambah Waypoint (rev 1.3).** Sebelum klik di peta, pilih dulu orangnya (default: orang yang sedang dipilih di daftar). Mode ini tidak aktif bila belum ada orang yang dipilih.
- **Gaya rute per orang (rev 1.3).**
  - Rute aktual: garis solid berwarna orang tersebut.
  - Prediksi jalur: garis putus-putus dengan warna yang sama.
  - Posisi terakhir: penanda berdenyut dengan inisial.
  - Penanda tetap bisa dibedakan saat beberapa orang ditampilkan sekaligus.

**Panel 3 — Anteseden/Profiling**

- Grid layout: entity cards (responsive, 3-4 columns)
- Card: foto, nama, threat badge, alias count, last activity
- Click card: expand ke full profile view
- Profile view: tab system (Bio, Timeline, Relations, **Pergerakan** (rev 1.3), Documents, Tags)
- Tab Pergerakan (rev 1.3): peta mini rute orang + daftar waypoint + tombol "Buka di Mapping Pergerakan"
- Badge "Profil perlu dilengkapi" (rev 1.3) pada kartu profil yang dibuat dari Mapping Pergerakan, dengan filter khusus
- Mini network graph di tab Relations
- Search + filter bar (threat level, front, source)

**Panel 4 — Pelaporan Harian**

- Left: list of reports (sortable by date, status badge)
- Right: report editor/viewer
- Editor: rich text sections per front, attachment dropzone
- Status bar: Draft → Review → Approved → Distributed (stepper)
- Action buttons: Save Draft, Submit for Review, Approve, Export PDF
- **Tab "Butir Laporan Harian" (rev 1.2).** Tabel bergaya spreadsheet yang mengikuti kolom rekap manual:

  | Kolom |
  | --- |
  | No |
  | Tanggal |
  | Petugas |
  | Sumber |
  | Tokoh YDM / Sasaran Antara |
  | Klaster Substansi |
  | Inti Laporan |
  | Ket |
  | Status / Diteruskan |

  - **Pengelompokan per bulan.** Header bulan dibuat seperti contoh Excel ("SEPTEMBER").
  - **Chip filter klaster substansi.** Setiap chip punya warna dan ikon sendiri, plus hitungan jumlah butir.
  - **Filter lainnya.** Klaster tim, front, petugas, status diteruskan, dan rentang tanggal.
  - **Form tambah butir.** Klaster substansi dipilih lewat multi-select chip, dengan satu substansi bertanda ★ utama. Field keterangan muncul wajib saat "Lainnya" dipilih.
  - **Aksi baris:**
    - Teruskan (khusus pimpinan, dengan dialog tujuan);
    - Jadikan Kejadian Aksi Gangguan (bila substansi = aksi gangguan);
    - Tautkan ke entitas.
  - **Panel ringkas di atas tabel.** Bar distribusi substansi untuk periode terpilih, serta kartu KPI jumlah laporan dan jumlah diteruskan.
  - **Impor Excel/CSV.** Ada langkah pemetaan kolom dan pratinjau sebelum data disimpan.

**Panel 5 — Aksi Gangguan Keamanan (rev 1.2)**

- **Header:** PageHeader dan filter bar, berisi rentang tanggal, kabupaten, metode, pelaku, dan klaster tim.
- **Baris KPI kejadian:**
  - total aksi, dengan Δ% terhadap periode sebelumnya;
  - total korban;
  - korban aparat;
  - korban sipil (pendatang + OAP);
  - kabupaten paling rawan.
- **Area utama dua kolom:**
  - Kiri: peta MapLibre dengan basemap Taktis Gelap/Satelit.
    - Titik kejadian berwarna per metode, dengan ukuran sebanding total korban.
    - Toggle heatmap.
    - Toggle agregasi per kabupaten.
  - Kanan: tumpukan grafik.
    1. Tren aksi per bulan (garis, dengan opsi pembanding tahun lalu).
    2. Korban per kategori dari waktu ke waktu (stacked bar: pendatang / OAP / aparat).
    3. Sebaran wilayah, top-N kabupaten (bar horizontal; kabupaten teratas disorot merah seperti contoh).
    4. Komposisi sasaran: hard target (aparat) vs soft target (sipil).
- **Tabel daftar kejadian** di bawah. Kolomnya:

  | Kolom |
  | --- |
  | Tanggal |
  | Tempat (distrik, kabupaten) |
  | Pelaku |
  | Metode |
  | Pendatang |
  | OAP |
  | Aparat |
  | Total |
  | Sumber |

  - Klik baris akan memfokuskan peta ke kejadian itu dan membuka detail sidebar.
- **Interaksi silang.**
  - Klik bar kabupaten atau titik bulan pada grafik memfilter peta dan tabel.
  - Brush rentang waktu pada grafik tren mengubah filter tanggal.
- **Warna korban konsisten di semua grafik:** aparat = biru baja, pendatang = amber, OAP = teal. Selalu ada legenda dan angka di ujung bar, sehingga informasi tidak bergantung pada warna saja.

**Bangsit — Bangun Situasi (rev 1.2)**

- **Pemilih periode** (harian/mingguan/bulanan/kustom) dan cakupan front/klaster, lalu tombol "Susun Bangsit". Sistem kemudian membuat snapshot angka.
- **Tata letak bergaya slide paparan**, mengikuti contoh poin 3. Setiap bagian adalah kartu ber-bingkai HUD:
  1. KPI Pelaporan per klaster tim.
  2. Indikator Eskalasi Ancaman: tren dan lonjakan.
  3. Peta Kerawanan dan Pergeseran Sasaran.
  4. Distribusi Substansi Laphar.
  5. Entitas & Pergerakan Kunci.
- **Kotak narasi** "Alarm Intelijen", "Kesimpulan", dan "Insight Box". Isinya teks bebas analis dan wajib diisi sebelum review.
- **Stepper status** sama dengan laporan harian. Ekspor PDF ber-watermark dengan nomor halaman (n/N).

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
│   │   └── [front]/page.tsx  # Pelaporan Harian per front (+ tab Butir Laporan Harian, rev 1.2)
│   ├── security-incidents/
│   │   └── [front]/page.tsx  # Panel 5 — Aksi Gangguan Keamanan (rev 1.2)
│   ├── bangsit/
│   │   ├── page.tsx         # Daftar & penyusunan Bangsit (rev 1.2)
│   │   └── [id]/page.tsx    # Tampilan/ekspor satu Bangsit
│   └── admin/
│       ├── users/page.tsx   # User management
│       └── audit/page.tsx   # Audit log viewer
└── api/
    ├── intel/route.ts       # Intel CRUD
    ├── reports/route.ts     # Report operations
    ├── laphar/route.ts      # Butir laporan harian CRUD, teruskan, impor (rev 1.2)
    ├── incidents/route.ts   # Aksi Gangguan Keamanan CRUD + agregat grafik (rev 1.2)
    ├── kpi/route.ts         # KPI pelaporan → kpi_laporan() (rev 1.2)
    ├── bangsit/route.ts     # Susun snapshot, narasi, alur status (rev 1.2)
    └── export/route.ts      # PDF export (laporan & Bangsit)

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
│   ├── ReportEditor.tsx
│   ├── TrackedPersonsPanel.tsx   # rev 1.3: daftar orang dilacak di Mapping Pergerakan
│   ├── LapharTable.tsx           # rev 1.2
│   ├── SecurityIncidents.tsx     # rev 1.2: peta + grafik + tabel
│   └── BangsitBoard.tsx          # rev 1.2
├── charts/                       # rev 1.2: SVG React kustom
│   ├── TrendLine.tsx
│   ├── StackedBars.tsx
│   ├── RankedBars.tsx
│   └── KpiCard.tsx
├── forms/
│   ├── IntelEntryForm.tsx
│   ├── NodeForm.tsx
│   ├── WaypointForm.tsx
│   ├── ProfileForm.tsx
│   ├── QuickPersonForm.tsx       # rev 1.3: tambah orang baru dari Mapping Pergerakan
│   ├── LapharItemForm.tsx        # rev 1.2
│   ├── IncidentForm.tsx          # rev 1.2
│   └── LapharImport.tsx          # rev 1.2
└── shared/
    ├── SourceBadge.tsx
    ├── FrontBadge.tsx
    ├── ClassificationBadge.tsx
    ├── ThreatLevelBadge.tsx
    ├── TeamClusterBadge.tsx      # rev 1.2
    └── SubstanceChip.tsx         # rev 1.2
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

**TAMBAHAN REVISI 1.2 (kerjakan sebagai Phase 6 setelah Phase 1–5):**

1. **Klaster Tim.**
   - Tambah enum `team_cluster` (`timsus`, `penggalangan`, `bantek`) dan kolom `user_profiles.team_cluster`. Kolom ini wajib kecuali untuk `commander`/`super_admin`.
   - Setiap laporan (laphar_items, daily_reports, security_incidents) mewarisi klaster pembuat lewat trigger, bukan dari input klien.
   - RLS: `field_operator`/`viewer` hanya membaca klasternya sendiri; `analyst` membaca lintas klaster; pimpinan membaca semua.
   - Filter klaster ada di semua panel.
2. **Butir Laporan Harian.**
   - Tabel `laphar_items` dengan kolom: tanggal, petugas, sumber (pgcrypto), tokoh YDM / sasaran antara (pgcrypto), inti laporan, keterangan.
   - Klaster substansi multi-label (`laphar_substance`) dengan satu substansi utama. Nilainya: pergerakan, konsolidasi, pengadaan senamu, bahan makanan, pendanaan, aksi gangguan, provokasi media, lainnya (wajib keterangan).
   - Tabel UI bergaya spreadsheet, dengan aksi Teruskan (khusus pimpinan) dan impor Excel/CSV.
3. **KPI.**
   - Fungsi `kpi_laporan(from, to, cluster, front)` (SECURITY INVOKER) menghasilkan jumlah laporan, jumlah diteruskan, dan rasio per klaster, termasuk baris total.
   - Tampilkan sebagai kartu KPI di Overview dan Bangsit, dengan delta terhadap periode sebelumnya.
4. **Panel 5 — Aksi Gangguan Keamanan.**
   - Route `/dashboard/security-incidents/[front]`, dengan tabel `security_incidents`. Isinya: tanggal, tempat (lokasi, distrik, kabupaten, provinsi, koordinat), pelaku (teks + tautan node), metode (enum), korban pendatang, korban OAP, korban aparat (+ kolom generated: sipil & total).
   - Peta sebaran MapLibre (titik + heatmap + agregasi kabupaten).
   - Grafik SVG kustom: tren aksi per bulan, korban per kategori per waktu, top kabupaten, dan hard vs soft target.
5. **Bangsit.**
   - Route `/dashboard/bangsit` dengan tabel `situation_briefs`. Snapshot JSONB dibekukan saat disusun, ditambah narasi analis (Alarm Intelijen / Kesimpulan / Insight).
   - Alur status sama dengan laporan harian. Ekspor PDF ber-watermark.
6. Semua tabel baru: RLS enabled, audit trigger, index sesuai §4.5, dan unit test untuk KPI serta agregasi korban.
7. **Mapping Pergerakan per orang (rev 1.3).**
   - `movement_waypoints.person_id` wajib, merujuk `entity_profiles` bertipe person (trigger `waypoint_person_check_fn`).
   - Panel "Orang Dilacak" punya dua aksi:
     - **Pilih dari Profiling**: cari nama/alias, bisa memilih lebih dari satu;
     - **Tambah Orang Baru**: fungsi `create_person_quick()` membuat node person dan profil ringkas `needs_completion = true` dalam satu transaksi, setelah menampilkan kandidat duplikat dari `find_similar_persons()` (pg_trgm).
   - Setiap orang punya warna rute sendiri, dan rute otomatis mengikuti urutan waktu waypoint.
   - Profil mendapat tab Pergerakan.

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
- **Per orang (rev 1.3).** Setiap waypoint milik satu orang. Panel kiri "Orang Dilacak" berisi daftar orang dengan warna rute masing-masing, plus tombol "Pilih dari Profiling" dan "Tambah Orang Baru". Orang baru otomatis tersimpan sebagai profil ringkas di Panel 3.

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
- **movementWaypoints** — id, personId (wajib, ref entityProfiles bertipe person — rev 1.3), latitude, longitude, altitude, recordedAt, description, frontType, sourceType, intelEntryId, createdAt
- **entityProfiles** — id, name, aliases\[\], photoUrl, bio, frontType, threatLevel, classificationLevel, riskScore, activityTimeline\[\], origin ('profiling' | 'movement'), needsCompletion, createdAt, updatedAt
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

**TAMBAHAN REVISI 1.2 (layar baru untuk Stitch):**

- **Akun & laporan diklasterkan** menjadi Timsus, Penggalangan, dan Bantuan Teknologi. Tampilkan chip klaster pada profil user, filter klaster di setiap panel, dan kolom klaster di tabel laporan.
- **Pelaporan Harian — tab "Butir Laporan Harian".**
  - Tabel bergaya spreadsheet dengan kolom: No, Tanggal, Petugas, Sumber, Tokoh YDM / Sasaran Antara, Klaster Substansi, Inti Laporan, Ket, Status/Diteruskan. Baris dikelompokkan per bulan.
  - Chip filter substansi: Pergerakan, Konsolidasi/Pertemuan, Pengadaan Senamu, Bahan Makanan, Pendanaan, Aksi Gangguan Keamanan, Provokasi di Media, Lainnya.
  - Kartu KPI "Jumlah Laporan" dan "Jumlah Laporan Diteruskan".
- **Panel 5 — Aksi Gangguan Keamanan.**
  - Baris KPI (total aksi, total korban, korban aparat, korban sipil).
  - Peta sebaran kejadian (dark tactical map) di kiri, dan di kanan grafik: tren aksi per bulan, korban per kategori (pendatang / OAP / aparat), top kabupaten (bar horizontal), hard vs soft target.
  - Tabel kejadian di bawah dengan kolom: tanggal, tempat, pelaku, metode, korban pendatang, korban OAP, korban aparat.
- **Bangsit (Bangun Situasi).**
  - Halaman paparan bergaya slide berbingkai HUD. Bagiannya: KPI pelaporan per klaster, indikator eskalasi ancaman, peta kerawanan & pergeseran sasaran, distribusi substansi laphar.
  - Kotak "Alarm Intelijen" berbingkai merah dan "Insight Box".
  - Tombol Ekspor PDF.
