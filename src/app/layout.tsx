import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/cairo";
import { WhatsAppFloatingButton } from "@/app/components/whatsapp-contact";
import "./globals.css";

export const metadata: Metadata = {
  ...(process.env.NEXT_PUBLIC_SITE_URL
    ? { metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL) }
    : {}),
  title: {
    default: "MEGA TECH | تعلّم البرمجة والروبوتات",
    template: "%s | MEGA TECH",
  },
  description: "منصة عربية لتعلّم البرمجة والروبوتات والذكاء الاصطناعي عبر مشاريع عملية.",
  applicationName: "MEGA TECH",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        {children}
        <WhatsAppFloatingButton />
      </body>
    </html>
  );
}
