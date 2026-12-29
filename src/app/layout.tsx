import type { Metadata, Viewport } from "next";
import { LangProvider } from "@/components/lang";
import { getLang } from "@/lib/lang";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ScanKitti", template: "%s | ScanKitti" },
  description: "Scan ചെയ്യൂ, Points നേടൂ. QR sticker rewards for shops and brands in Kerala and the GCC.",
};
export const viewport: Viewport = { themeColor: "#071a3d" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang}>
      <body><LangProvider lang={lang}>{children}</LangProvider></body>
    </html>
  );
}
