import type { Metadata, Viewport } from "next";
import { LangProvider } from "@/components/lang";
import { getLang } from "@/lib/lang";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Scan It", template: "%s | Scan It" },
  description: "Scan and earn points. QR sticker rewards for shops and brands in Kerala and the GCC.",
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
