import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "TxClinic — Gno transaction diagnostics",
  description: "Evidence-first explanations for Gno transaction failures. Read-only; no wallet connection.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
