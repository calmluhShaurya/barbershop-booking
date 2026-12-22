import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, services } from "@/db";
import { getAvailableDates, loadContext } from "@/lib/availability";
import { addDays, shopNow } from "@/lib/time";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Public: dates (within the booking window) that have at least one open slot. */
export async function GET(req: Request) {
  const ip = await clientIp();
  if (!(await rateLimit(`dates:${ip}`, 60, 60))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const u = new URL(req.url);
  const serviceId = Number(u.searchParams.get("serviceId"));
  const barberParam = u.searchParams.get("barberId");
  const barberId = barberParam && barberParam !== "any" ? Number(barberParam) : null;
  if (!Number.isInteger(serviceId) || (barberId !== null && !Number.isInteger(barberId))) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const [service] = await db.select().from(services).where(eq(services.id, serviceId));
  if (!service || !service.isActive) return NextResponse.json({ error: "Service not found" }, { status: 404 });

  const { settings } = await loadContext(db, "2000-01-01", "2000-01-01");
  const today = shopNow(settings.timezone).date;
  const to = addDays(today, settings.bookingWindowDays);
  const dates = await getAvailableDates({ from: today, to, duration: service.durationMinutes, barberId });
  return NextResponse.json({ today, to, dates }, { headers: { "Cache-Control": "no-store" } });
}
