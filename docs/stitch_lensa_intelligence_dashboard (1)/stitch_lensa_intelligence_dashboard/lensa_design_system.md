---
name: "LENSA Tactical Intelligence System"
description: "Dark-mode military/intelligence dashboard design system for LENSA with front-coded accents, high-contrast telemetry typography, and layered command surfaces."
---

## Overview

LENSA (Layanan Eksploitasi, Navigasi, Surveilans, dan Analisis) adalah sistem manajemen informasi intelijen terpadu bergaya **Tactical Command Dark** yang dirancang untuk analis, komandan, dan operator lapangan. Antarmuka mengutamakan kejelasan hierarki data, keterbacaan angka dan koordinat berjam-jam tanpa kelelahan mata, serta pemisahan visual yang tegas antar kategori front (**Front Politik**, **Front Bersenjata**, dan **Front Clandestine**).

Pendekatan visual menggabungkan kepadatan informasi bergaya **Corporate / Modern** dengan presisi **Technical Telemetry**: permukaan gelap bertingkat tanpa bayangan berlebihan, garis batas tipis berketepatan tinggi, serta kode warna front yang konsisten sebagai penanda konteks operasional.

## Colors

Palet warna menggunakan latar belakang komando gelap `#0a0e17` dan permukaan kartu `#111827` sesuai spesifikasi sistem. Warna aksen utama menggunakan biru taktis untuk kontrol sistem netral, sementara setiap front memiliki warna identitas khusus:
- **Front Politik:** `#8b5cf6` (Purple) — untuk tab aktif, indikator jaringan politik, dan badge kategori.
- **Front Bersenjata:** `#ef4444` (Red) — untuk operasi taktis bersenjata dan indikator ancaman tinggi.
- **Front Clandestine:** `#f59e0b` (Amber) — untuk operasi senyap, sinyal rahasia, dan peringatan klasifikasi.

Gunakan pasangan `<role>` dan `on-<role>` secara ketat agar rasio kontras teks minimal 4.5:1 terpenuhi di seluruh panel.

```yaml
colors:
  front-politik: "#8b5cf6"
  front-bersenjata: "#ef4444"
  front-clandestine: "#f59e0b"
  success: "#22c55e"
  on-success: "#052e16"
  warning: "#f59e0b"
  on-warning: "#451a03"
  dark:
    primary: "#8ED5FF"
    on-primary: "#00354A"
    primary-container: "#0284c7"
    on-primary-container: "#131416"
    secondary: "#A4CCE6"
    on-secondary: "#023449"
    secondary-container: "#214B61"
    on-secondary-container: "#C4E7FF"
    tertiary: "#FFC176"
    on-tertiary: "#472A00"
    error: "#FFB3AD"
    on-error: "#68000A"
    error-container: "#930013"
    on-error-container: "#FFDAD7"
    background: "#0a0e17"
    on-background: "#DCE2F7"
    surface: "#0a0e17"
    surface-dim: "#070b12"
    surface-bright: "#1e293b"
    surface-container-lowest: "#060910"
    surface-container-low: "#0f1523"
    surface-container: "#111827"
    surface-container-high: "#1a2234"
    surface-container-highest: "#232d42"
    on-surface: "#E2E8F0"
    surface-variant: "#1e293b"
    on-surface-variant: "#94A3B8"
    outline: "#64748B"
    outline-variant: "#1e293b"
    politik: "#D0BCFF"
    on-politik: "#3C0091"
    politik-container: "#5516BE"
    on-politik-container: "#E9DDFF"
    bersenjata: "#FFB3AD"
    on-bersenjata: "#68000A"
    bersenjata-container: "#930013"
    on-bersenjata-container: "#FFDAD7"
    clandestine: "#FFB95F"
    on-clandestine: "#472A00"
    clandestine-container: "#653E00"
    on-clandestine-container: "#FFDDB8"
```

## Typography

Sistem tipografi memadukan **Inter** untuk seluruh elemen antarmuka, navigasi, dan narasi laporan, dengan **Source Code Pro** (`mono`) untuk koordinat geografis, kode klasifikasi, timestamp UTC/WIB, ID entitas, serta token OTP MFA. Seluruh angka metrik dan tabel wajib menggunakan `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

Aplikasi menggunakan **Fluid Command Grid** yang dioptimalkan untuk resolusi desktop `1920×1080` (utama) dan tablet landscape `1024×768` (sekunder). Shell utama terdiri dari topbar tetap setinggi `56px`, bar tab front horizontal di bawah topbar, sidebar kiri yang dapat diciutkan (*collapsible* `260px` → `64px`), area kerja utama yang fleksibel, serta drawer detail slide-in dari kanan (`380px`) untuk inspeksi entitas dan node. Skala spasi berbasis kelipatan `4px`.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 20px
```

## Elevation & Depth

Hierarki visual dibangun melalui **Tonal Layers & Hairline Borders**, bukan bayangan berat. Latar belakang kanvas menggunakan `#0a0e17`, panel dan kartu utama menggunakan `#111827` (`surface-container`), dan permukaan interaktif di atasnya menggunakan `#1a2234` (`surface-container-high`) dengan garis batas `1px` berwarna `#1e293b` (`outline-variant`). Efek blur atau glassmorphism dihindari agar teks dan graf jaringan tetap tajam.

## Shapes

Sudut membulat dibuat tegas dan presisi untuk mencerminkan karakter instrumen taktis: tombol dan input menggunakan radius kecil hingga sedang, sedangkan kartu panel dan modal menggunakan radius `8px` hingga `12px`.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Transisi berlangsung cepat dan fungsional tanpa animasi dekoratif yang berputar terus-menerus. Umpan balik hover dan klik terjadi dalam `120ms`, sedangkan panel drawer kanan yang bergeser masuk menggunakan `220ms` dengan kurva deselerasi tajam.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  drawer-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  drawer-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Seluruh antarmuka menggunakan **Bahasa Indonesia** yang ringkas, lugas, dan profesional khas komando intelijen (contoh: *"Verifikasi Token MFA"*, *"Tambah Entitas"*, *"Klasifikasi: Rahasia"*). Istilah teknis yang sudah baku di domain intelijen seperti *HUMINT*, *OSINT*, *SIGINT*, *Clearance Level*, *Front Politik*, *Front Bersenjata*, dan *Front Clandestine* dipertahankan secara konsisten. Label tombol selalu menggunakan kata kerja aktif yang spesifik.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
