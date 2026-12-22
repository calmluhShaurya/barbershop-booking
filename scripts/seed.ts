import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as s from "../src/db/schema";

// Idempotent: only seeds an empty database, never overwrites owner edits.
async function main() {
  const client = postgres(process.env.DATABASE_URL!, { max: 1 });
  const db = drizzle(client, { schema: s });

  const existing = await db.select().from(s.businessSettings);
  if (existing.length) {
    console.log("Already seeded; skipping.");
    await client.end();
    return;
  }

  await db.insert(s.businessSettings).values({
    id: 1,
    businessName: "Harlow & Finch Barbers",
    tagline: "A Better Cut. Every Time.",
    address: "123 Main Street, Springfield, IL 62701",
    mapUrl: "https://www.google.com/maps/search/?api=1&query=123+Main+Street+Springfield+IL",
    phone: "(555) 010-0142",
    email: "hello@example.com",
    description:
      "A neighbourhood barbershop built around careful, unhurried haircuts. Placeholder copy: replace this text in the admin settings.",
    serviceApproach:
      "We take the time to understand how you wear your hair, then cut it to suit your head shape, your routine and your week. No upselling, no rushing.",
    instagramUrl: "https://instagram.com/",
    googleReviewsUrl: "",
    heroImageUrl: "/placeholders/hero.webp",
    aboutImageUrl: "/placeholders/about.webp",
    timezone: "America/Chicago",
  });

  // 0 = Sunday
  const hours = [
    { d: 0, closed: true, o: "10:00", c: "16:00" },
    { d: 1, closed: true, o: "09:00", c: "18:00" },
    { d: 2, closed: false, o: "09:00", c: "18:00" },
    { d: 3, closed: false, o: "09:00", c: "18:00" },
    { d: 4, closed: false, o: "09:00", c: "19:00" },
    { d: 5, closed: false, o: "09:00", c: "19:00" },
    { d: 6, closed: false, o: "08:00", c: "16:00" },
  ];
  await db.insert(s.businessHours).values(
    hours.map((h) => ({
      dayOfWeek: h.d,
      isClosed: h.closed,
      openingTime: h.o,
      closingTime: h.c,
      breakStart: h.closed ? null : "12:30",
      breakEnd: h.closed ? null : "13:15",
    })),
  );

  await db.insert(s.services).values([
    { name: "Regular Haircut", description: "Classic haircut tailored to you, finished with a hot towel.", priceCents: 3000, durationMinutes: 30, sortOrder: 1 },
    { name: "Skin Fade", description: "Detailed skin fade, blended and finished clean.", priceCents: 3500, durationMinutes: 45, sortOrder: 2 },
    { name: "Haircut & Beard", description: "Haircut combined with beard shaping and cleanup.", priceCents: 4500, durationMinutes: 60, sortOrder: 3 },
    { name: "Beard Trim", description: "Beard shaping, line-up and cleanup.", priceCents: 2000, durationMinutes: 20, sortOrder: 4 },
    { name: "Kids Haircut", description: "Haircut for customers 12 and under.", priceCents: 2500, durationMinutes: 30, sortOrder: 5 },
  ]);

  await db.insert(s.barbers).values([
    { name: "Marcus", description: "Fades and tapers. Placeholder profile.", sortOrder: 1 },
    { name: "Dan", description: "Classic cuts and beards. Placeholder profile.", sortOrder: 2 },
  ]);

  const g = (n: number, category: string, description: string, w: number, h: number) => ({
    imageUrl: `/placeholders/g${n}.webp`, category, description, width: w, height: h, isPlaceholder: true, sortOrder: n,
  });
  await db.insert(s.galleryImages).values([
    g(1, "Fades", "Skin fade, side profile", 1000, 1300),
    g(2, "Tapers", "Taper fade, back view", 1200, 900),
    g(3, "Classic Cuts", "Classic cut, finished", 1000, 1000),
    g(4, "Beard Grooming", "Beard trim and shape-up", 1000, 1400),
    g(5, "Other Styles", "Barber at work", 1400, 900),
    g(6, "Other Styles", "Textured crop", 1000, 1250),
    g(7, "Tapers", "Low taper, close-up", 1200, 1200),
    g(8, "Beard Grooming", "Haircut and beard", 1000, 1300),
  ]);

  // Clearly-labelled sample data (source = "sample"); the UI marks these as samples.
  await db.insert(s.reviews).values([
    { customerName: "Sample reviewer A", rating: 5, reviewText: "Sample review text for layout purposes. Replace with real reviews.", reviewDate: "2026-09-12", source: "sample" },
    { customerName: "Sample reviewer B", rating: 5, reviewText: "Sample review text for layout purposes. Replace with real reviews.", reviewDate: "2026-08-30", source: "sample" },
    { customerName: "Sample reviewer C", rating: 4, reviewText: "Sample review text for layout purposes. Replace with real reviews.", reviewDate: "2026-08-02", source: "sample" },
  ]);

  console.log("Seeded.");
  await client.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
