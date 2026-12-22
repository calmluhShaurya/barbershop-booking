"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const items = [
  ["/admin", "Overview"],
  ["/admin/appointments", "Appointments"],
  ["/admin/calendar", "Calendar"],
  ["/admin/availability", "Availability"],
  ["/admin/services", "Services & barbers"],
  ["/admin/gallery", "Gallery"],
  ["/admin/reviews", "Reviews"],
  ["/admin/settings", "Settings"],
] as const;

export function AdminNav({ name, shop, logout }: { name: string; shop: string; logout: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (h: string) => (h === "/admin" ? path === h : path.startsWith(h));
  return (
    <>
      <div className="flex items-center justify-between border-b border-line bg-paper px-5 py-3 lg:hidden">
        <span className="font-display text-lg">{shop}</span>
        <button type="button" className="btn btn-ghost btn-sm" aria-expanded={open} aria-controls="admin-nav" onClick={() => setOpen(!open)}>{open ? "Close" : "Menu"}</button>
      </div>
      <aside id="admin-nav" className={`${open ? "block" : "hidden"} border-b border-line bg-paper lg:fixed lg:inset-y-0 lg:left-0 lg:block lg:w-60 lg:border-b-0 lg:border-r`}>
        <div className="hidden px-6 pb-4 pt-7 lg:block">
          <p className="font-display text-xl leading-tight">{shop}</p>
          <p className="mt-1 text-xs text-muted">Owner dashboard</p>
        </div>
        <nav aria-label="Dashboard" className="px-3 py-3 lg:py-2">
          <ul className="space-y-0.5">
            {items.map(([h, l]) => (
              <li key={h}>
                <Link href={h} onClick={() => setOpen(false)} aria-current={active(h) ? "page" : undefined}
                  className={`block px-3 py-2.5 text-[.95rem] transition-colors ${active(h) ? "bg-ink text-cream" : "hover:bg-cream"}`}>{l}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t border-line px-6 py-4 text-sm lg:absolute lg:inset-x-0 lg:bottom-0">
          <p className="truncate text-muted">{name}</p>
          <div className="mt-2 flex gap-4">
            <Link href="/" target="_blank" className="link-u">View site</Link>
            <form action={logout}><button className="link-u">Sign out</button></form>
          </div>
        </div>
      </aside>
    </>
  );
}
