import type { Metadata, Viewport } from "next";
import { Chakra_Petch, Inter, Source_Code_Pro } from "next/font/google";
import { QueryProvider } from "@/components/providers/query-provider";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const chakra = Chakra_Petch({ variable: "--font-chakra", subsets: ["latin"], weight: ["500", "600", "700"], display: "swap" });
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

export const viewport: Viewport = { themeColor: "#04060c", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`dark ${inter.variable} ${chakra.variable} ${sourceCodePro.variable}`}>
      <body className="font-body text-dark-on-background antialiased">
        <div className="app-backdrop" aria-hidden="true" />
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
