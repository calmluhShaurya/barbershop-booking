"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const links = [
  { href: "/", label: "Home" },
  { href: "/#services", label: "Services" },
  { href: "/#gallery", label: "Gallery" },
  { href: "/#reviews", label: "Reviews" },
  { href: "/#about", label: "About" },
];

export function SiteNav({ logo }: { logo: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream/95 backdrop-blur-none">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 md:px-8">
        <Link href="/" onClick={() => setOpen(false)} aria-label="Home">{logo}</Link>
        <ul className="hidden items-center gap-8 text-[.95rem] md:flex">
          {links.map((l) => (
            <li key={l.href}><Link href={l.href} className="link-u no-underline decoration-transparent hover:decoration-tan">{l.label}</Link></li>
          ))}
          <li><Link href="/book" className="btn btn-primary btn-sm">Book Appointment</Link></li>
        </ul>
        <div className="flex items-center gap-3 md:hidden">
          <Link href="/book" className="btn btn-primary btn-sm">Book</Link>
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
              {open ? <path d="M4 4l14 14M18 4L4 18" /> : <path d="M3 7h16M3 15h16" />}
            </svg>
          </button>
        </div>
      </nav>
      {open && (
        <div id="mobile-menu" className="fixed inset-x-0 top-16 bottom-0 z-30 bg-cream md:hidden">
          <ul className="flex flex-col px-5 pt-4">
            {links.map((l) => (
              <li key={l.href} className="border-b border-line">
                <Link href={l.href} onClick={() => setOpen(false)} className="block py-4 font-display text-3xl">{l.label}</Link>
              </li>
            ))}
            <li className="pt-6">
              <Link href="/book" onClick={() => setOpen(false)} className="btn btn-primary w-full">Book Appointment</Link>
            </li>
          </ul>
        </div>
      )}
    </header>
  );
}
