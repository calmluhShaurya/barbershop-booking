import "server-only";
import { and, eq, gte, lte, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  appointments,
  barberHours,
  barbers,
  blockedAvailability,
  businessHours,
  businessSettings,
  type BusinessSettings,
} from "@/db/schema";
import {
  absMinutes,
  addDays,
  dayOfWeek,
  fromMin,
  parseLocalDateTime,
  shopNow,
  toMin,
} from "./time";

export type Executor = Pick<typeof db, "select">;

type Hours = { open: number; close: number; closed: boolean; breakStart: number | null; breakEnd: number | null };

export type AvailabilityContext = {
  settings: BusinessSettings;
  barberIds: number[];
  shopHours: Map<number, Hours>;
  barberHours: Map<string, Hours>;
  blocks: { barberId: number | null; start: number; end: number }[];
  appts: { id: number; barberId: number; date: string; start: number; end: number }[];
};

function toHours(r: {
  openingTime: string;
  closingTime: string;
  isClosed: boolean;
  breakStart: string | null;
  breakEnd: string | null;
}): Hours {
  return {
    open: toMin(r.openingTime),
    close: toMin(r.closingTime),
    closed: r.isClosed,
    breakStart: r.breakStart ? toMin(r.breakStart) : null,
    breakEnd: r.breakEnd ? toMin(r.breakEnd) : null,
  };
}

/** Load everything the slot engine needs for [from, to] (inclusive dates). */
export async function loadContext(
  ex: Executor,
  from: string,
  to: string,
  excludeAppointmentId?: number,
): Promise<AvailabilityContext> {
  const [settings] = await ex.select().from(businessSettings).where(eq(businessSettings.id, 1));
  if (!settings) throw new Error("Business settings missing — run `npm run db:seed`.");

  const [bh, bhOverrides, activeBarbers, blocks, appts] = await Promise.all([
    ex.select().from(businessHours),
    ex.select().from(barberHours),
    ex.select({ id: barbers.id }).from(barbers).where(eq(barbers.isActive, true)),
    ex
      .select()
      .from(blockedAvailability)
      .where(
        and(
          lte(blockedAvailability.startDatetime, `${addDays(to, 1)} 00:00:00`),
          gte(blockedAvailability.endDatetime, `${from} 00:00:00`),
        ),
      ),
    ex
      .select({
        id: appointments.id,
        barberId: appointments.barberId,
        date: appointments.appointmentDate,
        start: appointments.startTime,
        end: appointments.endTime,
      })
      .from(appointments)
      .where(
        and(
          gte(appointments.appointmentDate, from),
          lte(appointments.appointmentDate, to),
          ne(appointments.status, "cancelled"),
          excludeAppointmentId ? ne(appointments.id, excludeAppointmentId) : undefined,
        ),
      ),
  ]);

  return {
    settings,
    barberIds: activeBarbers.map((b) => b.id),
    shopHours: new Map(bh.map((r) => [r.dayOfWeek, toHours(r)])),
    barberHours: new Map(bhOverrides.map((r) => [`${r.barberId}:${r.dayOfWeek}`, toHours(r)])),
    blocks: blocks.map((b) => ({
      barberId: b.barberId,
      start: parseLocalDateTime(b.startDatetime),
      end: parseLocalDateTime(b.endDatetime),
    })),
    appts: appts.map((a) => ({
      id: a.id,
      barberId: a.barberId,
      date: a.date,
      start: toMin(a.start),
      end: toMin(a.end),
    })),
  };
}

export type SlotResult = { time: string; barberIds: number[] };

/**
 * Pure slot computation for one day. Returns start times (HH:MM) at which a
 * service of `duration` minutes fits for at least one of `candidateBarberIds`.
 */
export function computeSlotsForDay(
  ctx: AvailabilityContext,
  date: string,
  duration: number,
  candidateBarberIds: number[],
  now: { date: string; minutes: number } = shopNow(ctx.settings.timezone),
): SlotResult[] {
  const { settings } = ctx;
  if (date < now.date) return [];
  const lastBookable = addDays(now.date, settings.bookingWindowDays);
  if (date > lastBookable) return [];

  const dow = dayOfWeek(date);
  const earliest = date === now.date ? now.minutes + settings.minNoticeMinutes : 0;
  const interval = Math.max(5, settings.slotIntervalMinutes);
  const bySlot = new Map<number, number[]>();

  for (const barberId of candidateBarberIds) {
    if (!ctx.barberIds.includes(barberId)) continue;
    const h = ctx.barberHours.get(`${barberId}:${dow}`) ?? ctx.shopHours.get(dow);
    if (!h || h.closed || h.close <= h.open) continue;

    const busy: [number, number][] = [];
    if (h.breakStart !== null && h.breakEnd !== null && h.breakEnd > h.breakStart) {
      busy.push([h.breakStart, h.breakEnd]);
    }
    for (const b of ctx.blocks) {
      if (b.barberId !== null && b.barberId !== barberId) continue;
      const s = Math.max(b.start, absMinutes(date, 0)) - absMinutes(date, 0);
      const e = Math.min(b.end, absMinutes(date, 1440)) - absMinutes(date, 0);
      if (e > s) busy.push([s, e]);
    }
    for (const a of ctx.appts) {
      if (a.barberId === barberId && a.date === date) busy.push([a.start, a.end]);
    }

    for (let start = h.open; start + duration <= h.close; start += interval) {
      if (start < earliest) continue;
      const end = start + duration;
      if (busy.some(([bs, be]) => start < be && end > bs)) continue;
      const arr = bySlot.get(start) ?? [];
      arr.push(barberId);
      bySlot.set(start, arr);
    }
  }

  return [...bySlot.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([m, ids]) => ({ time: fromMin(m), barberIds: ids }));
}

export async function getSlots(opts: {
  date: string;
  duration: number;
  barberId: number | null;
  excludeAppointmentId?: number;
}): Promise<SlotResult[]> {
  const ctx = await loadContext(db, opts.date, opts.date, opts.excludeAppointmentId);
  const candidates = opts.barberId ? [opts.barberId] : ctx.barberIds;
  return computeSlotsForDay(ctx, opts.date, opts.duration, candidates);
}

/** Dates in the booking window that have at least one open slot. */
export async function getAvailableDates(opts: {
  from: string;
  to: string;
  duration: number;
  barberId: number | null;
}): Promise<string[]> {
  const ctx = await loadContext(db, opts.from, opts.to);
  const candidates = opts.barberId ? [opts.barberId] : ctx.barberIds;
  const now = shopNow(ctx.settings.timezone);
  const out: string[] = [];
  for (let d = opts.from; d <= opts.to; d = addDays(d, 1)) {
    if (computeSlotsForDay(ctx, d, opts.duration, candidates, now).length > 0) out.push(d);
  }
  return out;
}
