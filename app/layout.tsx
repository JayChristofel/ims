import type { Metadata, Viewport } from "next";
import { Inter, Source_Code_Pro } from "next/font/google";
import { QueryProvider } from "@/components/providers/query-provider";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const sourceCodePro = Source_Code_Pro({
  variable: "--font-source-code-pro",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "LENSA — Sistem Intelijen Terpadu", template: "%s — LENSA" },
  description:
    "Layanan Eksploitasi, Navigasi, Surveilans, dan Analisis — Dashboard Information Management System.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0a0e17", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`dark ${inter.variable} ${sourceCodePro.variable}`}>
      <head>
        {/* Ikon Material Symbols (sesuai desain Stitch). Whitelist di CSP: fonts.googleapis.com / fonts.gstatic.com */}
        {/* display=block disengaja: mencegah ligature ikon tampil sebagai teks mentah (FOUT). */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font, @next/next/google-font-display */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
        />
      </head>
      <body className="bg-dark-background font-body text-dark-on-background antialiased">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
