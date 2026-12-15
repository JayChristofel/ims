import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { btnDanger, btnPrimary, btnSecondary, btnTool } from "@/components/forms/fields";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export type ButtonVariant = "primary" | "secondary" | "danger" | "tool";

const VARIANT: Record<ButtonVariant, string> = { primary: btnPrimary, secondary: btnSecondary, danger: btnDanger, tool: btnTool };

/** Kelas tombol untuk elemen lain (mis. <a>, <label>) yang harus tampil seperti tombol. */
export const buttonClass = (variant: ButtonVariant = "secondary", className?: string) => cn(VARIANT[variant], className);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  /** Nama ikon Material Symbols di kiri label. */
  icon?: string;
  iconClassName?: string;
  children?: ReactNode;
};

/** Tombol standar LENSA: primary (aksi utama), secondary, danger, tool (toolbar; dukung aria-pressed). */
export function Button({ variant = "secondary", icon, iconClassName = "text-[18px]", className, type = "button", children, ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, className)} {...rest}>
      {icon && <Icon name={icon} className={iconClassName} />}
      {children}
    </button>
  );
}

/** Link (navigasi) yang tampil seperti tombol. */
export function ButtonLink({ variant = "secondary", icon, iconClassName = "text-[18px]", className, children, ...rest }: ComponentProps<typeof Link> & { variant?: ButtonVariant; icon?: string; iconClassName?: string }) {
  return (
    <Link className={buttonClass(variant, className)} {...rest}>
      {icon && <Icon name={icon} className={iconClassName} />}
      {children}
    </Link>
  );
}

/** Tombol ikon persegi 36px (topbar, header modal, dsb.). `label` wajib untuk pembaca layar. */
export function IconButton({ icon, label, className, iconClassName = "text-[20px]", type = "button", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: string; label: string; iconClassName?: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-dark-on-surface-variant transition-colors hover:bg-white/[0.08] hover:text-dark-on-surface",
        className,
      )}
      {...rest}
    >
      <Icon name={icon} className={iconClassName} />
    </button>
  );
}
