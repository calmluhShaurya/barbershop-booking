import type { Metadata } from "next";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/hanken-grotesk";
import "./globals.css";
import { getSettings } from "@/lib/queries";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: `${s.businessName} | Barbershop`, template: `%s | ${s.businessName}` },
    description: s.description.slice(0, 160),
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
