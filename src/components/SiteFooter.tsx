import Link from "next/link";
import type { BusinessHour, BusinessSettings } from "@/db/schema";
import { Logo } from "./Logo";
import { HoursList } from "./HoursList";

export function SiteFooter({ s, hours }: { s: BusinessSettings; hours: BusinessHour[] }) {
  return (
    <footer className="on-dark bg-ink text-cream">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 md:grid-cols-4 md:px-8">
        <div className="md:col-span-1">
          <div className="text-cream"><Logo name={s.businessName} logoUrl={s.logoUrl} /></div>
          <p className="mt-4 max-w-xs text-sm text-cream/60">{s.tagline}</p>
        </div>
        <div>
          <h2 className="mb-4 text-sm font-medium text-cream/60">Explore</h2>
          <ul className="space-y-2 text-sm">
            {[["Services", "/#services"], ["Gallery", "/#gallery"], ["Reviews", "/#reviews"], ["About", "/#about"], ["Book Appointment", "/book"]].map(([l, h]) => (
              <li key={h}><Link href={h} className="hover:underline underline-offset-4">{l}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-4 text-sm font-medium text-cream/60">Visit</h2>
          <address className="space-y-2 text-sm not-italic">
            <p>{s.address}</p>
            {s.phone && <p><a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`} className="hover:underline underline-offset-4">{s.phone}</a></p>}
            {s.email && <p><a href={`mailto:${s.email}`} className="hover:underline underline-offset-4">{s.email}</a></p>}
            {s.instagramUrl && <p><a href={s.instagramUrl} target="_blank" rel="noopener noreferrer" className="hover:underline underline-offset-4">Instagram</a></p>}
            {s.facebookUrl && <p><a href={s.facebookUrl} target="_blank" rel="noopener noreferrer" className="hover:underline underline-offset-4">Facebook</a></p>}
          </address>
        </div>
        <div>
          <h2 className="mb-4 text-sm font-medium text-cream/60">Hours</h2>
          <HoursList hours={hours} className="text-sm" />
        </div>
      </div>
      <div className="border-t border-cream/15">
        <p className="mx-auto max-w-7xl px-5 py-6 text-xs text-cream/50 md:px-8">
          &copy; {new Date().getFullYear()} {s.businessName}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
