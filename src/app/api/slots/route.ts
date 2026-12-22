import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, services } from "@/db";
import { getSlots } from "@/lib/availability";
import { isValidDate } from "@/lib/time";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Public: returns only start times and barber ids. Never any customer data. */
export async function GET(req: Request) {
  const ip = await clientIp();
  if (!(await rateLimit(`slots:${ip}`, 120, 60))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const u = new URL(req.url);
  const date = u.searchParams.get("date") ?? "";
  const serviceId = Number(u.searchParams.get("serviceId"));
  const barberParam = u.searchParams.get("barberId");
  const barberId = barberParam && barberParam !== "any" ? Number(barberParam) : null;
  if (!isValidDate(date) || !Number.isInteger(serviceId) || (barberId !== null && !Number.isInteger(barberId))) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const [service] = await db.select().from(services).where(eq(services.id, serviceId));
  if (!service || !service.isActive) return NextResponse.json({ error: "Service not found" }, { status: 404 });

  const slots = await getSlots({ date, duration: service.durationMinutes, barberId });
  return NextResponse.json({ slots: slots.map((s) => s.time) }, { headers: { "Cache-Control": "no-store" } });
}
