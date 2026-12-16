"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { getAuthStep, signIn, verifyMfa, type LoginState, type MfaResult } from "./actions";
import { AuthSwitch, ErrorBanner, inputClass, PasswordField, primaryBtn, TextField } from "../auth-ui";
import { Icon } from "@/components/ui/icon";

const INITIAL: LoginState = { step: "credentials" };

export function LoginFlow() {
  const [credState, credAction, credPending] = useActionState(signIn, INITIAL);
  const [mfaState, mfaAction, mfaPending] = useActionState<MfaResult, FormData>(verifyMfa, {});
  // Sesi aal1 yang dimuat ulang harus langsung ke langkah MFA.
  const [resumed, setResumed] = useState<LoginState | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const s = await getAuthStep();
      if (s.step !== "credentials") setResumed(s);
    });
  }, []);

  // Langkah MFA/enroll berasal dari hasil signIn atau dari sesi yang dilanjutkan.
  const step: LoginState = credState.step !== "credentials" ? credState : (resumed ?? credState);

  return (
    <article className="hud animate-fade-up relative flex flex-col gap-gutter-lg overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(180deg,rgba(21,29,46,0.85),rgba(8,12,20,0.92))] p-gutter-xl shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent" aria-hidden="true" />
      <header className="flex flex-col gap-gutter-sm">
        <span className="eyebrow">{step.step === "credentials" ? "Langkah 1 / 2 · Identitas" : "Langkah 2 / 2 · Verifikasi"}</span>
        <div className="flex items-center justify-between gap-gutter-sm">
          <h1 className="font-display text-[26px] font-semibold text-dark-on-surface">
            {step.step === "credentials" ? "Akses Komando LENSA" : "Verifikasi Token MFA"}
          </h1>
          <span className="kbd">v2.4-SEC</span>
        </div>
        <p className="text-pretty text-body-sm text-dark-on-surface-variant">
          {step.step === "credentials" &&
            "Layanan Eksploitasi, Navigasi, Surveilans, dan Analisis. Masuk menggunakan kredensial operasional terdaftar."}
          {step.step === "mfa" && "Masukkan 6 digit token dari aplikasi authenticator Anda."}
          {step.step === "enroll" &&
            "MFA wajib untuk seluruh akun. Pindai kode QR dengan aplikasi authenticator, lalu masukkan token yang tampil."}
        </p>
      </header>

      {step.step === "credentials" ? (
        <form action={credAction} className="flex flex-col gap-gutter-md" noValidate>
          <TextField label="Email Operasional" icon="badge" name="email" type="email" required autoComplete="username" inputMode="email" placeholder="operator@lensa.mil.id" />

          <PasswordField />

          {credState.error && <ErrorBanner message={credState.error} />}

          <button type="submit" disabled={credPending} className={primaryBtn}>
            <Icon name="login" className="text-[20px]" />
            <span>{credPending ? "Memverifikasi…" : "Masuk ke Dashboard"}</span>
          </button>
        </form>
      ) : (
        <form action={mfaAction} className="flex flex-col gap-gutter-md">
          <input type="hidden" name="factorId" value={step.factorId} />

          {step.step === "enroll" && (
            <div className="flex flex-col items-center gap-gutter-sm rounded-xl border border-white/10 bg-black/25 p-gutter-lg">
              {/* QR berupa data URI SVG dari Supabase; next/image tidak relevan. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={step.qrCode} alt="Kode QR pendaftaran authenticator" width={168} height={168} className="rounded-lg bg-white p-gutter-sm" />
              <span className="font-body text-body-sm text-dark-on-surface-variant">Atau masukkan kunci manual:</span>
              <code className="break-all text-center font-mono text-mono-sm text-dark-primary select-all">{step.secret}</code>
            </div>
          )}

          <label className="flex w-full flex-col gap-gutter-xs">
            <span className="eyebrow">Token MFA (6 digit)</span>
            <input
              name="code"
              required
              autoFocus
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              placeholder="000000"
              className={`${inputClass} px-gutter-md text-center font-mono text-headline-md tracking-[0.5em] tabular-nums`}
            />
          </label>

          {mfaState.error && <ErrorBanner message={mfaState.error} />}

          <button type="submit" disabled={mfaPending} className={primaryBtn}>
            <Icon name="verified_user" className="text-[20px]" />
            <span>{mfaPending ? "Memverifikasi…" : "Verifikasi Akses"}</span>
          </button>
        </form>
      )}

      <footer className="flex flex-col gap-gutter-xs border-t border-white/[0.06] pt-gutter-md">
        <p className="flex items-start gap-gutter-sm text-pretty text-body-sm text-dark-on-surface-variant"><Icon name="shield" className="text-[16px] text-dark-primary" />
          Akses dibatasi sesuai Clearance Level (1–4) dan daftar Front Access pada akun Anda.
        </p>
        {step.step === "credentials" && <AuthSwitch text="Belum punya akun?" href="/signup" label="Daftar" />}
      </footer>
    </article>
  );
}
