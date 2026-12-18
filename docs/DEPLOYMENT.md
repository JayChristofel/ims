# LENSA IMS — Deployment & Pengujian

## 1. Prasyarat
- Project Supabase **khusus** (jangan dipakai bersama aplikasi lain). Region sesuai kebijakan data.
- Terapkan migrasi dengan `./scripts/db-migrate.sh`. Verifikasi: semua tabel berstatus *RLS enabled*; `select * from pg_policies` memuat policy untuk setiap tabel data.
- Konfigurasi dashboard Supabase (tidak bisa ditegakkan dari kode — lihat README §2): MFA TOTP aktif, JWT expiry 900 dtk, sign-up dimatikan, password ≥ 12, SMTP sendiri.
- Buat super admin pertama dengan `npm run seed:admin` (isi `SEED_ADMIN_*` di `.env.local`).

## 2. Variabel lingkungan (produksi)
| Nama | Catatan |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | publik |
| `SUPABASE_SERVICE_ROLE_KEY` | **rahasia**, hanya server (lockout, audit, Storage, notifikasi) |
| `DATABASE_URL` | konek sebagai `postgres` → **melewati RLS**, hanya boleh dipakai lewat `withRls()` |
| `FILE_ENCRYPTION_KEY` | 32 byte base64. **Backup terpisah dari database** — kehilangan kunci = semua lampiran tak terbaca. Rotasi butuh re-wrap `enc_key_wrapped` |
| `LENSA_BACKEND` | **wajib `1` di produksi** — tanpa ini aplikasi berjalan UI-only dengan data fiktif tanpa login |

## 3. Build & jalankan
```bash
set -a; . ./.env.production; set +a        # nilai tanpa tanda kutip (docker --env-file tidak membuangnya)
docker build -t lensa-ims --build-arg NEXT_PUBLIC_SUPABASE_URL --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY .
docker rm -f lensa-ims
docker run -d --name lensa-ims --restart unless-stopped --network supabase_default \
  -p 127.0.0.1:3000:3000 --env-file .env.production lensa-ims   # non-root, HEALTHCHECK /api/health
```
Container bergabung ke jaringan `supabase_default` dan memanggil Supabase secara internal
(`http://supabase-envoy:8000`, `supabase-db:5432`), jadi aplikasi tidak memerlukan port Supabase yang terbuka ke internet.

Taruh di belakang reverse proxy ber-TLS (HSTS sudah dikirim aplikasi). Rate limiter bawaan **in-memory per instance**: untuk >1 instance pakai store terpusat (Redis/Upstash) atau limit di gerbang.

## 4. Pipeline
`.github/workflows/ci.yml`: typecheck → lint → test → build → `npm audit --audit-level=high` → cek bundle bebas rahasia. Protect `main` (wajib CI hijau + review).

## 5. Checklist pentest (untuk penguji independen)
- **Authz/IDOR**: tiap endpoint `/api/*` dengan ID milik front/clearance lain (harus 404/403, bukan data). Uji dengan 5 peran × 3 front × 4 clearance.
- **Auth**: lewati MFA (aal1 ke `/api/*` harus 401), lockout 5×/15 mnt, rate limit login & API, fixation/replay sesi, logout membatalkan sesi.
- **RLS**: akses langsung PostgREST dengan anon key + JWT user (harus tunduk RLS); coba `UPDATE user_profiles SET role` sebagai non-admin.
- **Alur laporan**: lompat status via API & SQL langsung (trigger harus menolak); ubah laporan approved.
- **Lampiran**: unggah file menyamar (ekstensi vs magic bytes), path traversal pada nama, unduh milik front lain, ukuran >10 MB, bucket `attachments` tidak boleh publik.
- **Injeksi/XSS**: input pada semua form (label, deskripsi, bio, timeline), popup peta, nama file; CSV/PDF export (formula injection).
- **Header/CSP**: periksa `next.config.ts` (CSP, HSTS, frame, nosniff, Referrer-Policy).
- **Mode UI-only**: pastikan `LENSA_BACKEND=1` terset di produksi; tanpa itu aplikasi terbuka tanpa login (data fiktif).
- **Klaster tim (rev 1.2)**:
  - `field_operator`/`viewer` klaster Timsus tidak boleh membaca butir laporan harian milik Penggalangan/Bantek, baik lewat API maupun PostgREST.
  - Kirim `team_cluster` palsu saat INSERT; trigger harus menimpanya dengan klaster pembuat.
  - Coba `UPDATE ... SET team_cluster` atau `forwarded_at` sebagai non-pimpinan; harus ditolak.
- **KPI (rev 1.2)**: `kpi_laporan()` yang dipanggil user berklaster terbatas hanya boleh menghitung baris yang boleh ia baca, karena fungsinya SECURITY INVOKER.
- **Aksi Gangguan & Bangsit (rev 1.2)**:
  - Korban negatif atau metode "lainnya" tanpa keterangan harus ditolak constraint.
  - `viewer` tidak boleh membaca Bangsit berstatus draft.
  - Ekspor PDF Bangsit tercatat sebagai EXPORT di audit log.
- **Mapping per orang (rev 1.3)**:
  - Waypoint tanpa `person_id`, atau dengan `person_id` milik entitas organisasi/lokasi, harus ditolak.
  - Waypoint orang yang profilnya tidak boleh dibaca user (clearance/front lain) tidak boleh terlihat, termasuk lewat PostgREST.
  - `find_similar_persons()` tidak boleh membocorkan nama profil di luar hak baca pemanggil.

## 6. UAT (oleh pengguna)
Skenario per peran: viewer (hanya baca), field_operator (input + sumber), analyst (graf/profil/laporan), commander (approve/distribute), super_admin (user & audit). Terima bila: tag sumber wajib ada pada setiap input, laporan melewati alur penuh, PDF ber-watermark, audit mencatat LOGIN/CREATE/UPDATE/EXPORT/READ-lampiran.

Tambahan rev 1.2. Ulangi skenario di atas untuk tiap klaster tim (Timsus, Penggalangan, Bantuan Teknologi). Kriteria penerimaan:

- **Butir laporan harian:**
  - Tidak bisa disimpan tanpa klaster substansi.
  - Pilihan "Lainnya" wajib disertai keterangan.
  - Impor rekap Excel lama menghasilkan jumlah baris yang sama dengan file sumber.
- **KPI:** "Jumlah Laporan" dan "Jumlah Laporan Diteruskan" di Overview dan Bangsit sama dengan hitungan manual dari rekap untuk periode uji yang sama.
- **Aksi Gangguan Keamanan:**
  - Kejadian contoh tampil di peta sesuai koordinat.
  - Total korban per kategori di grafik sama dengan jumlah di tabel.
  - Butir laporan harian yang dipromosikan tidak terhitung dua kali.
- **Bangsit:**
  - Bisa disusun, diberi narasi, di-review, di-approve, dan diekspor.
  - Angka di PDF tetap sama walau data berubah setelah Bangsit disusun (snapshot).
- **Mapping Pergerakan per orang (rev 1.3):**
  - Orang dari Profiling bisa ditambahkan ke peta, dengan seluruh waypoint-nya.
  - Orang baru yang ditambahkan dari peta muncul di Profiling dan Peta Jaringan.
  - Peringatan duplikat muncul untuk nama/alias yang mirip.
  - Rute tiap orang bisa dibedakan saat beberapa orang ditampilkan sekaligus.

## 7. Load test
`k6 run -e BASE=https://staging... -e COOKIE='...' loadtest/k6.js` — **hanya staging**. Target awal: p95 < 800 ms, error < 1% pada 50 VU. Catatan: limiter 100 req/menit/user akan memberi 429 pada satu akun; gunakan beberapa akun uji untuk beban realistis. Pantau koneksi pooler (`max: 5` per instance di `lib/db`).

## 8. Backup & pemulihan
Aktifkan PITR Supabase. Latihan restore berkala. Simpan `FILE_ENCRYPTION_KEY` di secret manager dengan salinan terpisah.
