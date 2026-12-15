"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { getAuthStep, signIn, verifyMfa, type LoginState, type MfaResult } from "./actions";

const INITIAL: LoginState = { step: "credentials" };

const inputClass =
  "w-full rounded border border-dark-outline-variant bg-dark-surface-container-low py-gutter-sm text-body-md text-dark-on-surface placeholder:text-dark-outline focus:border-dark-primary focus:outline-none focus:ring-1 focus:ring-dark-primary";
const primaryBtn =
  "inline-flex w-full items-center justify-center gap-gutter-sm rounded bg-dark-primary px-gutter-lg py-gutter-md font-label text-label-lg text-dark-on-primary transition-colors duration-150 ease-out hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-primary disabled:cursor-not-allowed disabled:opacity-60";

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
    <article className="flex flex-col gap-gutter-lg rounded-md border border-dark-outline-variant bg-dark-surface-container p-gutter-xl">
      <header className="flex flex-col gap-gutter-xs border-b border-dark-outline-variant pb-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-dark-on-surface">
            {step.step === "credentials" ? "Akses Komando LENSA" : "Verifikasi Token MFA"}
          </h1>
          <span className="font-mono text-mono-sm tabular-nums text-dark-primary">v2.4-SEC</span>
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
            <span className="font-label text-label-lg text-dark-on-surface">Email Operasional</span>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined pointer-events-none absolute left-gutter-md text-headline-md text-dark-on-surface-variant" aria-hidden="true">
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
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">login</span>
            <span>{credPending ? "Memverifikasi…" : "Masuk ke Dashboard"}</span>
          </button>
        </form>
      ) : (
        <form action={mfaAction} className="flex flex-col gap-gutter-md">
          <input type="hidden" name="factorId" value={step.factorId} />

          {step.step === "enroll" && (
            <div className="flex flex-col items-center gap-gutter-sm rounded border border-dark-outline-variant bg-dark-surface-container-low p-gutter-lg">
              {/* QR berupa data URI SVG dari Supabase; next/image tidak relevan. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={step.qrCode} alt="Kode QR pendaftaran authenticator" width={168} height={168} className="rounded bg-white p-gutter-sm" />
              <span className="font-body text-body-sm text-dark-on-surface-variant">Atau masukkan kunci manual:</span>
              <code className="break-all text-center font-mono text-mono-sm text-dark-primary select-all">{step.secret}</code>
            </div>
          )}

          <label className="flex w-full flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-dark-on-surface">Token MFA (6 digit)</span>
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
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">verified_user</span>
            <span>{mfaPending ? "Memverifikasi…" : "Verifikasi Akses"}</span>
          </button>
        </form>
      )}

      <footer className="flex flex-col gap-gutter-xs border-t border-dark-outline-variant pt-gutter-md">
        <p className="text-pretty text-body-sm text-dark-on-surface-variant">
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
      <span className="font-label text-label-lg text-dark-on-surface">Kata Sandi</span>
      <div className="relative flex items-center">
        <span className="material-symbols-outlined pointer-events-none absolute left-gutter-md text-headline-md text-dark-on-surface-variant" aria-hidden="true">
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
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            {visible ? "visibility_off" : "visibility"}
          </span>
        </button>
      </div>
    </label>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div role="alert" className="flex items-center gap-gutter-sm rounded border border-dark-error-container bg-dark-surface-container-high px-gutter-md py-gutter-sm">
      <span className="material-symbols-outlined text-headline-md text-dark-error" aria-hidden="true">error</span>
      <span className="text-body-sm text-dark-on-surface">{message}</span>
    </div>
  );
}
