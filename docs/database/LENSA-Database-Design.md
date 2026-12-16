# LENSA IMS — Rancangan Database

**Status:** rancangan. Belum diterapkan ke database mana pun, dan aplikasi masih berjalan di mode UI (data fiktif). DDL lengkap ada di [`schema.sql`](./schema.sql).

**Target:** PostgreSQL 16+ di server sendiri. Rancangan ini tidak bergantung pada Supabase: login, sign up, sesi, dan penyimpanan file ditangani server aplikasi.

---

## 1. Ringkasan

| Kelompok | Tabel |
|---|---|
| Acuan | `teams`, `provinces`, `regencies` |
| Akun & akses | `users`, `user_credentials`, `roles`, `permissions`, `role_permissions`, `user_sessions`, `login_attempts`, `mfa_recovery_codes` |
| Peta Jaringan | `network_nodes`, `network_edges` |
| Sasaran prioritas | `user_target_selections` |
| Mapping Pergerakan | `movement_waypoints` |
| Anteseden / Profiling | `entity_profiles`, `profile_affiliations`, `profile_timeline_events` |
| Pelaporan Harian | `daily_reports`, `report_versions`, `laphar_items`, `laphar_item_targets`, `laphar_import_batches` |
| Aksi Gangguan Keamanan | `security_incidents`, `incident_perpetrators` |
| Bangsit | `bangsit_reports`, `bangsit_versions` |
| Lampiran | `attachments` |
| Dashboard (umpan entri) | `intel_entries` |
| Sistem | `notifications`, `audit_logs` |

Total: 31 tabel dan 5 view turunan. Angka di Dashboard, KPI, Anev, Perbandingan, dan Bangsit **dihitung dari tabel di atas** dan tidak disimpan terpisah. Pengecualiannya Bangsit yang sudah disusun: angkanya dibekukan supaya PDF/Excel lama tidak berubah.

---

## 2. Dari halaman ke tabel

| Halaman | Data yang tampil | Sumber |
|---|---|---|
| **Dashboard** | Indikator utama, entri terbaru, sebaran sumber per tim, laporan menunggu | `intel_entries`, `laphar_items`, `daily_reports`, `security_incidents`, `network_nodes`, `movement_waypoints` |
| **Peta Jaringan** | Node (orang, organisasi, lokasi, peristiwa, aset), relasi, bobot, bukti, posisi graf, tag sumber | `network_nodes`, `network_edges` |
| **Mapping Pergerakan** | Jejak per orang: koordinat, ketinggian, waktu, keterangan, tautan bukti, tim | `movement_waypoints` → node `person` |
| **Anteseden / Profiling** | Nama, alias, bio, foto, tingkat ancaman, afiliasi, timeline (tanggal, jam, koordinat), tag, "perlu dilengkapi", lampiran ≤ 100 MB, koneksi jaringan, jumlah titik gerak | `entity_profiles`, `profile_affiliations`, `profile_timeline_events`, `attachments`; koneksi dan jumlah titik dihitung dari `network_edges`/`movement_waypoints` |
| **Pelaporan Harian: laporan kompilasi** | Tanggal, front, klasifikasi, status Draft → Review → Disetujui → Terdistribusi, isi, ringkasan, riwayat versi, lampiran | `daily_reports`, `report_versions`, `attachments` |
| **Pelaporan Harian: butir laporan** | Tanggal, tim, kode petugas, sumber, tokoh YDM/sasaran antara, klaster substansi (utama + tambahan + catatan "Lainnya"), inti laporan, keterangan, lokasi, status Draft → Terkirim → Diteruskan, tujuan penerusan, lampiran, impor CSV | `laphar_items`, `laphar_item_targets`, `laphar_import_batches`, `attachments` |
| **KPI & Anev** | Total dan diteruskan per tim/hari, rasio, pembanding periode lalu, personil paling produktif | view `v_laphar_kpi_daily`, `v_officer_productivity` |
| **Aksi Gangguan Keamanan** | Waktu, lokasi, distrik, kabupaten, provinsi, koordinat, pelaku, metode (+ keterangan "Lainnya"), korban aparat/pendatang/OAP, kronologi, tautan ke butir laporan, jumlah aksi per pelaku, tren bulanan, sebaran kabupaten | `security_incidents`, `incident_perpetrators`, `regencies`, `provinces`; view `v_incident_perpetrator_stats`, `v_incidents_monthly`, `v_incidents_with_region` |
| **Perbandingan** | Per sasaran: jenis, ancaman, klasifikasi, alias, skor pengaruh, relasi, titik gerak, butir laporan, substansi, aksi gangguan, korban | Gabungan `network_nodes` + `entity_profiles` + `network_edges` + `movement_waypoints` + `laphar_item_targets` + `incident_perpetrators` |
| **Filter Sasaran Prioritas** (sidebar) | Orang/organisasi yang dicentang per pengguna | `user_target_selections` |
| **Bangsit** | Judul, periode, front, tim, sasaran, alarm intelijen, kesimpulan, insight, status, versi, angka paparan; unduh PDF/Excel | `bangsit_reports`, `bangsit_versions` (`snapshot` = `BangsitSnapshotDto`) |
| **Manajemen User** | Nama, email, peran, clearance, akses front, tim, unit, aktif; peran buatan dengan matriks izin per modul | `users`, `roles`, `permissions`, `role_permissions` |
| **Login / Sign up** | Email + kata sandi, MFA (TOTP), penguncian 5× gagal / 15 menit; pendaftaran pilih tim lalu menunggu aktivasi | `users`, `user_credentials`, `user_sessions`, `login_attempts`, `mfa_recovery_codes` |
| **Audit Log** | Waktu, pengguna, aksi, sumber daya, alamat IP | `audit_logs` |
| **Notifikasi** (lonceng) | Judul, isi, tautan, sudah dibaca | `notifications` |

Yang **tidak** disimpan karena memang hanya ada di layar: geofence di Mapping Pergerakan (berlaku selama sesi), pilihan gaya peta, tab front aktif, dan filter periode.

---

## 3. Diagram relasi

```mermaid
erDiagram
  teams ||--o{ users : "tim"
  roles ||--o{ users : "peran"
  roles ||--o{ role_permissions : ""
  permissions ||--o{ role_permissions : ""
  users ||--|| user_credentials : ""
  users ||--o{ user_sessions : ""

  network_nodes ||--o{ network_edges : "asal / tujuan"
  network_nodes ||--o{ movement_waypoints : "orang"
  network_nodes |o--o| entity_profiles : "profil"
  entity_profiles ||--o{ profile_affiliations : ""
  entity_profiles ||--o{ profile_timeline_events : ""
  network_nodes |o--o{ profile_affiliations : "organisasi"
  users ||--o{ user_target_selections : ""
  network_nodes ||--o{ user_target_selections : "sasaran"

  daily_reports ||--o{ report_versions : ""
  laphar_import_batches |o--o{ laphar_items : ""
  laphar_items ||--o{ laphar_item_targets : ""
  network_nodes ||--o{ laphar_item_targets : "disebut"
  teams ||--o{ laphar_items : "tim"

  regencies ||--o{ security_incidents : ""
  provinces ||--o{ regencies : ""
  security_incidents ||--o{ incident_perpetrators : ""
  network_nodes |o--o{ incident_perpetrators : "pelaku"
  laphar_items |o--o{ security_incidents : "asal laporan"

  bangsit_reports ||--o{ bangsit_versions : ""

  daily_reports ||--o{ attachments : ""
  laphar_items ||--o{ attachments : ""
  entity_profiles ||--o{ attachments : ""
  security_incidents ||--o{ attachments : ""
```

---

## 4. Keputusan rancangan

**Tim sebagai tabel, bukan enum.** Daftar tim sudah dua kali berubah (6 sumber → 3 → 7 tim). Di tabel `teams`, menambah atau mengganti nama tim cukup dengan satu baris data, tanpa migrasi enum. Kolom warna dan ikon ikut disimpan agar UI tidak perlu menyalinnya.

**Sasaran ditautkan lewat ID, bukan nama.** Di mode UI, butir laporan dan aksi gangguan dicocokkan ke sasaran dari namanya, jadi salah ejaan membuat datanya tidak terhubung. Di rancangan ini:
- `laphar_item_targets` menautkan butir laporan ke node orang/organisasi yang disebut.
- `incident_perpetrators` menautkan aksi ke node pelaku, dan satu aksi bisa punya lebih dari satu pelaku.

Teks asli (`key_figure`, `name`) tetap disimpan untuk data impor yang belum tertaut. Dengan begitu, filter sasaran dan halaman Perbandingan bisa dihitung di server, termasuk angka KPI dan Bangsit (saat ini hanya bisa di mode UI).

**Satu front per baris, dan dijaga.** Relasi, jejak, dan profil wajib berada di front yang sama dengan node-nya (foreign key komposit `(id, front)`). Jejak hanya boleh menunjuk node `person`. Profil hanya boleh menunjuk `person`/`organization`. Afiliasi hanya boleh menunjuk `organization`.

**Afiliasi dan timeline profil jadi tabel sendiri.** Sebelumnya keduanya JSON di dalam profil. Sebagai tabel, timeline (tanggal, jam, koordinat) bisa ditampilkan di peta dan dicari. Afiliasi juga bisa ditautkan ke organisasi di Peta Jaringan.

**Lampiran dalam satu tabel dengan induk yang jelas.** Tabel `file_attachments` lama memakai `resource_type` + `resource_id` tanpa foreign key. Di sini setiap induk punya kolom sendiri (tepat satu terisi), sehingga lampiran ikut terhapus bersama induknya dan tidak ada lampiran yatim. Batas ukuran dijaga database:

| Lampiran | Batas |
|---|---|
| Anteseden / Profiling (semua jenis) | 100 MB |
| Video (di tempat lain) | 50 MB |
| Foto & dokumen (di tempat lain) | 10 MB |

Isi file disimpan terenkripsi (AES-256-GCM, kunci per file dibungkus kunci master) di penyimpanan server dengan nama acak. Nama asli hanya metadata.

**Foto profil adalah lampiran.** Di mode UI foto disimpan sebagai data URL di kolom teks. Di sini `photo_attachment_id` menunjuk ke `attachments`, jadi foto ikut terenkripsi dan tidak membengkakkan baris profil.

**Laporan kompilasi: satu kolom isi.** Skema lama punya tiga kolom (`content_politik`, `content_bersenjata`, `content_clandestine`), padahal setiap laporan milik satu front. Kini satu kolom `content`, dan satu laporan per front per tanggal.

**Peran dan izin bisa diatur.** Halaman Manajemen User bisa membuat peran baru dan mencentang izin per modul (Lihat/Tambah/Ubah/Hapus/Setujui). Karena itu peran disimpan di tabel `roles` + `role_permissions`, bukan enum. Lima peran bawaan diisi sesuai `lib/access.ts` dan tidak bisa dihapus.

**Angka dihitung, tidak disimpan.** KPI, produktivitas personil, jumlah aksi per pelaku, dan tren bulanan adalah view. Tanggal operasi memakai zona WIT (Asia/Jayapura), sama dengan UI.

---

## 5. Keamanan

**RLS di semua tabel data.** Aplikasi terhubung sebagai peran database `lensa_app` dan menyetel `SET LOCAL app.user_id = '<id>'` di setiap transaksi. Sebuah baris terlihat hanya jika:
1. akun berstatus `active`,
2. front baris ada di `front_access` pengguna,
3. klasifikasi baris ≤ clearance pengguna (`biasa < terbatas < rahasia < sangat_rahasia`), dan
4. peran pengguna punya izin `<modul>.view`.

Menambah, mengubah, dan menghapus memerlukan izin `<modul>.create/edit/delete`. Tanpa `app.user_id`, tidak ada baris yang terlihat. Bangsit hanya terlihat oleh pengguna yang punya akses ke semua front yang dicakupnya.

**Alur status dijaga trigger**, sama dengan aturan di UI:
- Laporan kompilasi: Draft ↔ Review → Disetujui → Terdistribusi. Hanya izin `reporting.approve` yang boleh menyetujui/mendistribusikan, dan hanya laporan Draft yang bisa disunting. Setiap perubahan isi/status disalin ke `report_versions`.
- Butir laporan: Draft → Terkirim → Diteruskan. Meneruskan perlu `reporting.approve`.
- Bangsit: versi naik di setiap perubahan isi/status, riwayat disalin ke `bangsit_versions`, dan menyetujui perlu `bangsit.approve`.

**Kredensial dipisah.** Hash kata sandi (argon2id) dan rahasia MFA ada di `user_credentials`, yang tidak bisa dibaca `lensa_app` sama sekali. Login, sign up, sesi, dan penguncian akun memakai peran terpisah `lensa_auth`. Token sesi hanya disimpan sebagai hash SHA-256.

**Sign up tidak langsung aktif.** Akun baru berstatus `pending` dengan peran `viewer`, lalu admin mengaktifkan dan menetapkan peran, clearance, dan front.

**Audit hanya bisa ditambah.** Update/delete pada `audit_logs` ditolak trigger. Penulisan lewat fungsi `app.log_audit(...)` yang mengisi pengguna dari sesi.

---

## 6. Perbedaan dengan migrasi Supabase yang ada

Migrasi di `supabase/migrations/` adalah rancangan lama untuk Supabase dan **belum pernah diterapkan**. Rancangan ini menggantikannya:

| Lama (Supabase) | Baru |
|---|---|
| `auth.users` Supabase | `users` + `user_credentials` + `user_sessions` sendiri |
| Enum `source_type` (6 sumber lama, lalu 7 tim) | Tabel `teams` |
| Enum `user_role` | Tabel `roles` + `role_permissions` |
| `entity_profiles.affiliations/timeline` (JSON) | `profile_affiliations`, `profile_timeline_events` |
| `entity_profiles.photo_url` (data URL) | `photo_attachment_id` → `attachments` |
| Tag `perlu-dilengkapi` | Kolom `needs_completion` |
| `daily_reports.content_politik/bersenjata/clandestine` | Satu kolom `content` |
| `file_attachments.resource_type + resource_id` | `attachments` dengan FK per induk |
| `security_incidents.perpetrator` (teks) + `regency`/`province` (teks) | `incident_perpetrators` + `regency_id` |
| Butir laporan, aksi gangguan, Bangsit (tidak ada) | `laphar_items`, `security_incidents`, `bangsit_reports`, dst. |
| Bucket Supabase Storage | Penyimpanan file di server (disk/MinIO), metadata di `attachments` |

---

## 7. Yang sudah diuji

`schema.sql` dijalankan di PostgreSQL 18 sementara (bukan database project) dan masuk tanpa error. Lalu diuji dengan data contoh:

- RLS: viewer clearance "terbatas" tidak melihat node "rahasia" atau butir laporan "rahasia", dan tidak bisa menambah data. Akun `pending` dan sesi tanpa pengguna melihat 0 baris. Analis tidak bisa menulis ke front di luar aksesnya.
- Alur status: analis tidak bisa menyetujui laporan atau meneruskan butir, dan laporan yang sedang Review tidak bisa disunting. Admin bisa, dan penyetuju/waktu terisi otomatis. Versi laporan tercatat (1 → 2 → 3), begitu juga versi Bangsit.
- Constraint:
  - substansi "Lainnya" wajib berketerangan;
  - koordinat timeline wajib berpasangan;
  - video 60 MB di butir laporan ditolak, dokumen profil 90 MB diterima, 120 MB ditolak;
  - jejak ke node lokasi ditolak;
  - jejak beda front dengan orangnya ditolak.
- Hapus node: relasi dan jejaknya ikut terhapus, sedangkan profilnya tetap ada tanpa tautan node.
- `lensa_app` ditolak saat membaca `user_credentials`. `lensa_auth` bisa mendaftarkan akun (status `pending`) tetapi tidak bisa membaca data intel.
- `audit_logs` menolak update.
- View KPI, statistik pelaku, dan wilayah mengembalikan angka yang benar.

Belum diuji: performa dengan data besar, dan penulisan dari kode aplikasi (backend belum disambungkan).

---

## 8. Perlu diputuskan sebelum backend dibangun

1. **Penyimpanan file:** disk server atau MinIO/S3-kompatibel. Rancangan cukup menyimpan `storage_key`.
2. **Data kabupaten/kota:** isi `regencies` dari kode wilayah resmi (BPS/Kemendagri) untuk 6 provinsi Papua.
3. **Alur sign up:** apakah admin harus mengaktifkan setiap akun (rancangan saat ini), atau akun dengan domain email tertentu langsung aktif.
4. **Retensi:** berapa lama `audit_logs` dan `user_sessions` kedaluwarsa disimpan. Partisi bulanan disarankan untuk audit bila volumenya besar.
5. **Migrasi Supabase lama:** dihapus, atau disimpan sebagai arsip, saat backend dipindah ke server sendiri.
