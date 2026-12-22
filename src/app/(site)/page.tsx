import Image from "next/image";
import Link from "next/link";
import { Gallery } from "@/components/Gallery";
import { HoursList } from "@/components/HoursList";
import { Stars } from "@/components/Stars";
import { getActiveServices, getGallery, getHours, getPublishedReviews, getSettings } from "@/lib/queries";
import { formatDateShort, formatDuration, formatPrice } from "@/lib/time";

export default async function HomePage() {
  const [s, services, gallery, reviews, hours] = await Promise.all([
    getSettings(), getActiveServices(), getGallery(), getPublishedReviews(), getHours(),
  ]);
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;
  const hasSamples = reviews.some((r) => r.source === "sample");
  const telHref = `tel:${s.phone.replace(/[^\d+]/g, "")}`;

  return (
    <>
      {/* HERO */}
      <section className="mx-auto grid max-w-7xl gap-10 px-5 pb-16 pt-10 md:grid-cols-12 md:gap-12 md:px-8 md:pb-24 md:pt-16">
        <div className="flex flex-col justify-center md:col-span-6">
          <h1 className="font-display text-[3rem] leading-[1.02] sm:text-6xl lg:text-7xl">{s.tagline || s.businessName}</h1>
          <p className="mt-6 max-w-md text-lg text-muted">{s.description}</p>
          <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4">
            <Link href="/book" className="btn btn-primary">Book an Appointment</Link>
            <Link href="#gallery" className="link-u">Explore Our Work</Link>
          </div>
        </div>
        <div className="relative aspect-[4/5] md:col-span-6 md:aspect-auto md:min-h-[34rem]">
          {s.heroImageUrl && (
            <Image src={s.heroImageUrl} alt="" fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" unoptimized={s.heroImageUrl.startsWith("/uploads/")} />
          )}
        </div>
      </section>

      {/* SERVICES: a price list, not a card grid */}
      <section id="services" className="bg-paper py-20 md:py-28">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 md:grid-cols-12 md:px-8">
          <div className="md:col-span-4">
            <h2 className="font-display text-4xl md:text-5xl">Services</h2>
            <p className="mt-4 max-w-xs text-muted">Every cut includes a consultation. Pick a service and choose a time that works.</p>
          </div>
          <ul className="md:col-span-8">
            {services.map((sv) => (
              <li key={sv.id} className="grid grid-cols-[1fr_auto] items-start gap-x-6 gap-y-3 border-t border-line py-6 last:border-b sm:grid-cols-[1fr_auto_auto] sm:items-center">
                <div>
                  <h3 className="font-display text-2xl">{sv.name}</h3>
                  <p className="mt-1 max-w-md text-sm text-muted">{sv.description}</p>
                  <p className="mt-2 text-sm text-muted">{formatDuration(sv.durationMinutes)}</p>
                </div>
                <p className="font-display text-2xl tabular-nums">{formatPrice(sv.priceCents)}</p>
                <Link href={`/book?service=${sv.id}`} className="btn btn-ghost btn-sm col-span-2 sm:col-span-1" aria-label={`Book ${sv.name}`}>Book</Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* GALLERY */}
      <section id="gallery" className="mx-auto max-w-7xl px-5 py-20 md:px-8 md:py-28">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-4xl md:text-5xl">Recent work</h2>
          {s.instagramUrl && <a href={s.instagramUrl} target="_blank" rel="noopener noreferrer" className="link-u text-sm">More on Instagram</a>}
        </div>
        <Gallery items={gallery.map((g) => ({ id: g.id, url: g.imageUrl, description: g.description, category: g.category, width: g.width ?? 1000, height: g.height ?? 1000, isPlaceholder: g.isPlaceholder }))} />
        {gallery.some((g) => g.isPlaceholder) && (
          <p className="mt-6 text-xs text-muted">Placeholder images shown. Replace them with the shop&apos;s own photography in the admin gallery.</p>
        )}
      </section>

      {/* REVIEWS */}
      <section id="reviews" className="bg-ink py-20 text-cream md:py-28 on-dark">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 md:grid-cols-12 md:px-8">
          <div className="md:col-span-4">
            <h2 className="font-display text-4xl md:text-5xl">Reviews</h2>
            {reviews.length > 0 && (
              <div className="mt-8">
                <p className="font-display text-7xl leading-none">{avg.toFixed(1)}</p>
                <div className="mt-3 text-cream"><Stars rating={avg} size={20} /></div>
                <p className="mt-2 text-sm text-cream/60">{reviews.length} review{reviews.length === 1 ? "" : "s"}</p>
              </div>
            )}
            {s.googleReviewsUrl && <a href={s.googleReviewsUrl} target="_blank" rel="noopener noreferrer" className="link-u mt-8 inline-block text-sm">Read More Reviews</a>}
            {hasSamples && <p className="mt-6 max-w-xs text-xs text-cream/50">Sample reviews shown for layout only. They are not real customer testimonials.</p>}
          </div>
          <ul className="space-y-0 md:col-span-8">
            {reviews.map((r) => (
              <li key={r.id} className="border-t border-cream/15 py-7 first:border-t-0 first:pt-0">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <Stars rating={r.rating} />
                  {r.source === "sample" && <span className="text-xs text-cream/50">Sample review</span>}
                </div>
                <blockquote className="mt-3 font-display text-xl leading-snug md:text-2xl">{r.reviewText}</blockquote>
                <p className="mt-3 text-sm text-cream/60">{r.customerName}{r.reviewDate ? ` · ${formatDateShort(r.reviewDate)}, ${r.reviewDate.slice(0, 4)}` : ""}</p>
              </li>
            ))}
            {reviews.length === 0 && <li className="text-cream/60">Reviews will appear here.</li>}
          </ul>
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 md:grid-cols-12 md:px-8 md:py-28">
        <div className="relative aspect-[7/5] md:col-span-7">
          {s.aboutImageUrl && <Image src={s.aboutImageUrl} alt="" fill sizes="(min-width: 768px) 58vw, 100vw" className="object-cover" unoptimized={s.aboutImageUrl.startsWith("/uploads/")} />}
        </div>
        <div className="md:col-span-5">
          <h2 className="font-display text-4xl md:text-5xl">About the shop</h2>
          <p className="mt-6 text-muted">{s.description}</p>
          {s.serviceApproach && <p className="mt-4 text-muted">{s.serviceApproach}</p>}
        </div>
      </section>

      {/* CONTACT */}
      <section id="contact" className="border-t border-line bg-paper py-20 md:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 md:grid-cols-3 md:px-8">
          <div>
            <h2 className="font-display text-4xl">Find us</h2>
            <address className="mt-6 space-y-1 not-italic text-muted">
              <p>{s.address}</p>
            </address>
            {s.mapUrl && <a href={s.mapUrl} target="_blank" rel="noopener noreferrer" className="link-u mt-4 inline-block">Open in Google Maps</a>}
          </div>
          <div>
            <h3 className="font-display text-2xl">Contact</h3>
            <ul className="mt-6 space-y-2">
              {s.phone && <li><a href={telHref} className="link-u">{s.phone}</a></li>}
              {s.email && <li><a href={`mailto:${s.email}`} className="link-u">{s.email}</a></li>}
              {s.instagramUrl && <li><a href={s.instagramUrl} target="_blank" rel="noopener noreferrer" className="link-u">Instagram</a></li>}
              {s.facebookUrl && <li><a href={s.facebookUrl} target="_blank" rel="noopener noreferrer" className="link-u">Facebook</a></li>}
            </ul>
          </div>
          <div>
            <h3 className="font-display text-2xl">Hours</h3>
            <HoursList hours={hours} className="mt-6 max-w-xs" />
          </div>
        </div>
      </section>
    </>
  );
}
