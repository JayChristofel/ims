"use client";

/** Elemen form bersama halaman masuk & daftar. */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

export const inputClass =
  "h-11 w-full rounded-xl border border-white/10 bg-black/30 text-body-md text-dark-on-surface transition-colors placeholder:text-dark-outline hover:border-white/20 focus:border-dark-primary/60 focus:outline-none focus:ring-2 focus:ring-dark-primary/20";
export const primaryBtn =
  "inline-flex h-11 w-full items-center justify-center gap-gutter-sm rounded-xl bg-gradient-to-b from-cyan-300 to-cyan-500 px-gutter-lg font-label text-label-lg font-semibold text-[#04121a] shadow-[0_10px_30px_-10px_rgba(34,211,238,0.8)] transition-all duration-150 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[#04060c] disabled:cursor-not-allowed disabled:opacity-60";

export function AuthCard({ eyebrow, title, description, children, footer }: { eyebrow: string; title: string; description: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <article className="hud animate-fade-up relative flex flex-col gap-gutter-lg overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(180deg,rgba(21,29,46,0.85),rgba(8,12,20,0.92))] p-gutter-xl shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent" aria-hidden="true" />
      <header className="flex flex-col gap-gutter-sm">
        <span className="eyebrow">{eyebrow}</span>
        <div className="flex items-center justify-between gap-gutter-sm">
          <h1 className="font-display text-[26px] font-semibold text-dark-on-surface">{title}</h1>
          <span className="kbd shrink-0 whitespace-nowrap">v2.4-SEC</span>
        </div>
        <p className="text-pretty text-body-sm text-dark-on-surface-variant">{description}</p>
      </header>
      {children}
      {footer && <footer className="flex flex-col gap-gutter-sm border-t border-white/[0.06] pt-gutter-md">{footer}</footer>}
    </article>
  );
}

export function AuthSwitch({ text, href, label }: { text: string; href: string; label: string }) {
  return (
    <p className="text-center text-body-sm text-dark-on-surface-variant">
      {text} <Link href={href} className="font-semibold text-dark-primary hover:underline">{label}</Link>
    </p>
  );
}

export function TextField({ label, icon, ...input }: { label: string; icon: string } & React.ComponentProps<"input">) {
  return (
    <label className="flex w-full flex-col gap-gutter-xs">
      <span className="eyebrow">{label}</span>
      <span className="relative flex items-center">
        <Icon name={icon} className="pointer-events-none absolute left-gutter-md text-[20px] text-dark-on-surface-variant" />
        <input {...input} className={`${inputClass} pl-10 pr-gutter-md`} />
      </span>
    </label>
  );
}

export function PasswordField({ label = "Kata Sandi", name = "password", autoComplete = "current-password" }: { label?: string; name?: string; autoComplete?: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="flex w-full flex-col gap-gutter-xs">
      <span className="eyebrow">{label}</span>
      <span className="relative flex items-center">
        <Icon name="lock" className="pointer-events-none absolute left-gutter-md text-[20px] text-dark-on-surface-variant" />
        <input name={name} type={visible ? "text" : "password"} required autoComplete={autoComplete} className={`${inputClass} pl-10 pr-10`} />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          className="absolute right-gutter-sm p-gutter-xs text-dark-on-surface-variant hover:text-dark-on-surface"
        >
          <Icon name={visible ? "visibility_off" : "visibility"} className="text-[20px]" />
        </button>
      </span>
    </label>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div role="alert" className="flex items-center gap-gutter-sm rounded-xl border border-red-400/30 bg-red-500/10 px-gutter-md py-gutter-sm">
      <Icon name="error" className="text-[20px] text-red-300" />
      <span className="text-body-sm text-dark-on-surface">{message}</span>
    </div>
  );
}
