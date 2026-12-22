import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { Logo } from "@/components/Logo";
import { getHours, getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [s, hours] = await Promise.all([getSettings(), getHours()]);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-ink focus:p-3 focus:text-cream">Skip to content</a>
      <SiteNav logo={<Logo name={s.businessName} logoUrl={s.logoUrl} />} />
      <main id="main">{children}</main>
      <SiteFooter s={s} hours={hours} />
    </>
  );
}
