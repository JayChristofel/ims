"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp, type SignUpState } from "./actions";
import { AuthCard, AuthSwitch, ErrorBanner, inputClass, PasswordField, primaryBtn, TextField } from "../auth-ui";
import { Icon } from "@/components/ui/icon";
import { TEAM_CLUSTERS, TEAM_CLUSTER_META } from "@/lib/domain";

const INITIAL: SignUpState = {};

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, INITIAL);

  if (state.done)
    return (
      <AuthCard eyebrow="Pendaftaran" title="Pendaftaran Diterima" description={state.done === "preview" ? "Ini mode UI: akun belum benar-benar dibuat dan tidak ada data yang disimpan." : "Akun baru bisa dipakai setelah disetujui administrator. Jika email ini sudah pernah terdaftar, gunakan akun yang lama."}>
        <div role="status" className="flex items-center gap-gutter-sm rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-gutter-md py-gutter-sm">
          <Icon name="check_circle" className="text-[20px] text-emerald-300" />
          <span className="text-body-sm text-dark-on-surface">{state.done === "preview" ? "Isian formulir valid." : "Menunggu persetujuan administrator."}</span>
        </div>
        <Link href="/login" className={primaryBtn}>
          <Icon name="login" className="text-[20px]" />Ke halaman masuk
        </Link>
      </AuthCard>
    );

  return (
    <AuthCard
      eyebrow="Pendaftaran"
      title="Daftar Akun LENSA"
      description="Isi data personil dan pilih tim. Akun aktif setelah disetujui administrator."
      footer={<AuthSwitch text="Sudah punya akun?" href="/login" label="Masuk" />}
    >
      <form action={action} className="flex flex-col gap-gutter-md" noValidate>
        <TextField label="Nama Lengkap" icon="person" name="fullName" required autoComplete="name" defaultValue={state.values?.fullName} />
        <TextField label="Email Operasional" icon="badge" name="email" type="email" inputMode="email" required autoComplete="email" placeholder="operator@lensa.mil.id" defaultValue={state.values?.email} />
        <label className="flex w-full flex-col gap-gutter-xs">
          <span className="eyebrow">Tim</span>
          {/* key: React 19 mereset form setelah action; pilihan dipasang ulang dari nilai yang dikirim balik. */}
          <select key={state.values?.team} name="team" required defaultValue={state.values?.team ?? ""} className={`${inputClass} px-gutter-md`}>
            <option value="" disabled>Pilih tim…</option>
            {TEAM_CLUSTERS.map((t) => <option key={t} value={t}>{TEAM_CLUSTER_META[t].label}</option>)}
          </select>
        </label>
        <PasswordField autoComplete="new-password" />
        <p className="-mt-gutter-xs text-body-sm text-dark-on-surface-variant">Minimal 12 karakter dengan huruf besar, huruf kecil, angka, dan karakter spesial.</p>
        <PasswordField label="Ulangi Kata Sandi" name="confirm" autoComplete="new-password" />

        {state.error && <ErrorBanner message={state.error} />}

        <button type="submit" disabled={pending} className={primaryBtn}>
          <Icon name="person_add" className="text-[20px]" />
          <span>{pending ? "Memproses…" : "Daftar"}</span>
        </button>
      </form>
    </AuthCard>
  );
}
