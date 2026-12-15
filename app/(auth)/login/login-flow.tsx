"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { getAuthStep, signIn, verifyMfa, type LoginState, type MfaResult } from "./actions";

const INITIAL: LoginState = { step: "credentials" };

const inputClass =
  "h-11 w-full rounded-xl border border-white/10 bg-black/30 text-body-md text-dark-on-surface transition-colors placeholder:text-dark-outline hover:border-white/20 focus:border-dark-primary/60 focus:outline-none focus:ring-2 focus:ring-dark-primary/20";
const primaryBtn =
  "inline-flex h-11 w-full items-center justify-center gap-gutter-sm rounded-xl bg-gradient-to-b from-cyan-300 to-cyan-500 px-gutter-lg font-label text-label-lg font-semibold text-[#04121a] shadow-[0_10px_30px_-10px_rgba(34,211,238,0.8)] transition-all duration-150 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[#04060c] disabled:cursor-not-allowed disabled:opacity-60";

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
          <label className="flex w-full flex-col gap-gutter-xs">
            <span className="eyebrow">Email Operasional</span>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined pointer-events-none absolute left-gutter-md text-[20px] text-dark-on-surface-variant" aria-hidden="true">
                badge
              </span>
              <input
                name="email"
                type="email"
                required
                autoComplete="username"
                inputMode="email"
                placeholder="operator@lensa.mil.id"
                className={`${inputClass} pl-10 pr-gutter-md`}
              />
            </div>
          </label>

          <PasswordField />

          {credState.error && <ErrorBanner message={credState.error} />}

          <button type="submit" disabled={credPending} className={primaryBtn}>
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">login</span>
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
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">verified_user</span>
            <span>{mfaPending ? "Memverifikasi…" : "Verifikasi Akses"}</span>
          </button>
        </form>
      )}

      <footer className="flex flex-col gap-gutter-xs border-t border-white/[0.06] pt-gutter-md">
        <p className="flex items-start gap-gutter-sm text-pretty text-body-sm text-dark-on-surface-variant"><span className="material-symbols-outlined text-[16px] text-dark-primary" aria-hidden="true">shield</span>
          Akses dibatasi sesuai Clearance Level (1–4) dan daftar Front Access pada akun Anda.
        </p>
      </footer>
    </article>
  );
}

function PasswordField() {
  const [visible, setVisible] = useState(false);
  return (
    <label className="flex w-full flex-col gap-gutter-xs">
      <span className="eyebrow">Kata Sandi</span>
      <div className="relative flex items-center">
        <span className="material-symbols-outlined pointer-events-none absolute left-gutter-md text-[20px] text-dark-on-surface-variant" aria-hidden="true">
          lock
        </span>
        <input
          name="password"
          type={visible ? "text" : "password"}
          required
          autoComplete="current-password"
          className={`${inputClass} pl-10 pr-10`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          className="absolute right-gutter-sm p-gutter-xs text-dark-on-surface-variant hover:text-dark-on-surface"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            {visible ? "visibility_off" : "visibility"}
          </span>
        </button>
      </div>
    </label>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div role="alert" className="flex items-center gap-gutter-sm rounded-xl border border-red-400/30 bg-red-500/10 px-gutter-md py-gutter-sm">
      <span className="material-symbols-outlined text-[20px] text-red-300" aria-hidden="true">error</span>
      <span className="text-body-sm text-dark-on-surface">{message}</span>
    </div>
  );
}
