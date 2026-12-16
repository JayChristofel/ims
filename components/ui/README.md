# Kit komponen UI LENSA

Semua komponen dasar diimpor dari satu tempat:

```tsx
import { Button, Card, Icon, Panel, SegmentedControl, TableScroll, Toolbar } from "@/components/ui";
```

Komponen di sini hanya membungkus kelas Tailwind yang sudah dipakai di desain. Memakai komponen atau kelas
lamanya menghasilkan tampilan yang sama persis. Semuanya **mobile-first**: gaya dasar untuk ponsel, lalu
`sm:` (≥640px), `md:` (≥768px), `lg:` (≥1024px, sidebar tetap), `xl:` dan `2xl:` untuk layar lebar.

| Komponen | Untuk | Contoh |
| --- | --- | --- |
| `Icon` | Ikon Material Symbols (dekoratif, `aria-hidden`) | `<Icon name="download" className="text-[18px]" />` |
| `Button` | Tombol `primary` / `secondary` / `danger` / `tool` | `<Button variant="primary" icon="add" onClick={…}>Catat</Button>` |
| `ButtonLink` | Link navigasi bergaya tombol | `<ButtonLink href="/…" icon="map">Buka peta</ButtonLink>` |
| `IconButton` | Tombol ikon 36px dengan label aksesibel | `<IconButton icon="close" label="Tutup" onClick={…} />` |
| `buttonClass()` | Kelas tombol untuk elemen lain (`<a>`, `<label>`) | `className={buttonClass("secondary")}` |
| `Panel` | Panel kaca dengan header bergaris (judul, ikon, aksi) | `<Panel title="KPI" icon="monitoring" actions={…}>…</Panel>` |
| `Card` | Kartu bertajuk ringan (grafik, ringkasan) | `<Card title="Tren" subtitle="…" actions={<Legend …/>}>…</Card>` |
| `PageHeader` | Kepala halaman (eyebrow, judul, deskripsi, aksi) | `<PageHeader title="…" icon="…" actions={…} />` |
| `Toolbar` + `ToolbarActions` | Bilah filter/aksi; `scrollOnMobile` untuk banyak tombol | `<Toolbar label="Filter" scrollOnMobile>…</Toolbar>` |
| `SegmentedControl` | Pilihan tunggal (periode 7/30/90 hari, dst.) | `<SegmentedControl label="Periode" value={d} onChange={setD} options={[…]} />` |
| `Tabs` | Tab pil; panel konten pakai id `tabpanel-{id}` | `<Tabs label="Jenis" tabs={TABS} value={tab} onChange={setTab} />` |
| `FilterChip` | Chip filter aktif yang bisa dihapus | `<FilterChip label="Bulan Agu" removeLabel="hapus filter" onRemove={…} />` |
| `TableScroll` | Tabel data yang digulir horizontal di layar sempit | `<TableScroll minWidth={900}><thead>…</thead></TableScroll>` |
| `EmptyState` | Keadaan kosong/galat dengan aksi | `<EmptyState icon="inbox" title="Belum ada data" />` |
| `MetricTile` | Indikator ringkas: label, angka, delta, sparkline, tautan | `<MetricTile label="Aksi · 30 hari" icon="crisis_alert" hex="#ef4444" value={12} delta={-8} goodWhenUp={false} />` |
| `StatCard` | Kartu angka besar + catatan (opsional tautan ke modul) | `<StatCard title="Profil" icon="folder_shared" value={7} tone="from-rose-400 to-pink-500" accent="#f43f5e" href="/…" />` |

## Grafik (`@/components/charts/charts`)

Semua grafik punya tooltip seragam (hover, ketuk di layar sentuh, atau fokus keyboard) dan ringkasan `aria-label`.

| Komponen | Untuk |
| --- | --- |
| `TrendChart` | Garis multi-seri per waktu; `onPick` untuk filter klik |
| `StackedBars` | Batang bertumpuk per waktu |
| `RankedBars` | Batang horizontal berperingkat; `tone="alert"` (merah/amber) atau `tone="intel"` (cyan) |
| `DonutChart` | Donat proporsi dengan angka di tengah |
| `ProportionBar` | Batang proporsi satu baris (status, substansi) |
| `Sparkline` / `KpiCard` | Tren mini di kartu KPI; `sparkLabels` untuk label tooltip |
| `useChartTooltip` + `ChartFrame` | Tooltip yang sama untuk visual buatan sendiri: `<ChartFrame tt={tt}><span {...tt.bind({ title, rows })} /></ChartFrame>` |

`TrendChart` dan `StackedBars` otomatis memakai viewBox lebih sempit di bawah 640px supaya teks sumbu tetap terbaca.
Untuk panel sempit di desktop, atur sendiri lewat prop `width`.

## Komponen bersama lain

- `@/components/shared/profile-avatar`: `ProfileAvatar` menampilkan foto atau inisial, dengan cincin tingkat ancaman (`level`) atau warna tertentu (`ring`).
- `@/components/shared/badges`: semua badge memakai ukuran `pill` yang sama (tinggi 18px, teks 10px); `ReportStatusChip` dan `REPORT_STATUS_HEX` untuk status Draft/Review/Disetujui/Terdistribusi.
- `@/components/forms/photo-field`: `PhotoField` untuk input foto profil. Foto diunggah atau diseret-lepas, lalu dipotong persegi 480px. EXIF dibuang lewat `lib/photo.ts`.

Komponen form ada di `@/components/forms/fields`: `Field`, `SourceTagFields`, `FormError`, dan
`FormActions` (baris Batal/Simpan: di ponsel selebar layar, di desktop rata kanan).

Hook yang terkait responsif ada di `@/lib/hooks`:

- `useMediaQuery(query)` dan `useIsDesktop()` (≥1024px).
- `useRevealOnMobile()` untuk pola daftar + detail. Di ponsel, setelah item dipilih, `reveal()` menggulir
  ke panel detail (pasang `ref` di panel detail).

## Kerangka aplikasi

- **Desktop (≥1024px):** sidebar tetap dan bisa diciutkan ke ikon lewat tombol menu.
- **Ponsel/tablet (<1024px):** sidebar menjadi laci yang dibuka tombol menu. Laci tertutup dengan Esc,
  dengan ketukan di luar laci, atau setelah memilih menu.
- **Pencarian:** di bawah 768px menjadi tombol ikon yang membuka baris pencarian di bawah topbar.

## Ikon & waktu

- `Icon` memakai font lokal `public/fonts/material-symbols.woff2` (kelas `.msym`). Skala: 12 (badge) · 16 · 18 · 20 (default) · 24 · 32.
- Waktu ditampilkan dalam zona perangkat pengguna; pakai `zoneLabel`/`useZoneLabel` dari `lib/time.ts`, jangan menulis "WIT" langsung.

## Notifikasi (toast)

Satu `Toaster` terpasang di `QueryProvider`; halaman tidak perlu memasang apa pun.

- **Mutasi TanStack Query** (cara utama): tambahkan `meta: { success: "Profil dihapus." }` pada `useMutation`.
  Tambahkan `errorToast: true` untuk aksi di luar form (mis. hapus). Error form tetap ditampilkan di dalam form.
- **Aksi tanpa mutasi:** `toast("success" | "error" | "info", pesan)` dari `stores/toast-store.ts`.
- Sukses dan info hilang sendiri setelah 4 detik; error tetap tampil sampai ditutup.
