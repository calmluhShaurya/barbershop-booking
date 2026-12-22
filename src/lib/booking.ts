import "server-only";
import { randomBytes } from "node:crypto";
import { eq, or } from "drizzle-orm";
import { db } from "@/db";
import { appointments, barbers, customers, services } from "@/db/schema";
import { computeSlotsForDay, loadContext } from "./availability";
import { fromMin, toMin, trimTime } from "./time";
import type { BookingInput } from "./validation";

export class BookingError extends Error {
  constructor(
    message: string,
    public code: "SLOT_TAKEN" | "SERVICE_UNAVAILABLE" | "BARBER_UNAVAILABLE" | "INVALID_SLOT",
  ) {
    super(message);
  }
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L

export function generateAppointmentCode(): string {
  const bytes = randomBytes(8);
  let s = "";
  for (const b of bytes) s += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return s;
}

export function formatCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Postgres exclusion_violation (23P01) or unique_violation (23505), however the driver wraps it. */
export function pgErrorCode(e: unknown): string | undefined {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code ?? err?.cause?.code;
}

export type BookingResult = {
  id: number;
  code: string;
  serviceName: string;
  priceCents: number;
  durationMinutes: number;
  barberId: number;
  barberName: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  customerId: number;
  customerName: string;
  email: string | null;
  phone: string | null;
};

export async function createBooking(input: BookingInput): Promise<BookingResult> {
  return db.transaction(async (tx) => {
    const [service] = await tx.select().from(services).where(eq(services.id, input.serviceId));
    if (!service || !service.isActive) {
      throw new BookingError("That service is no longer available.", "SERVICE_UNAVAILABLE");
    }

    // Fresh availability inside the transaction — never trust the client's view of the calendar.
    const ctx = await loadContext(tx, input.date, input.date);
    const candidates = input.barberId ? [input.barberId] : ctx.barberIds;
    if (input.barberId && !ctx.barberIds.includes(input.barberId)) {
      throw new BookingError("That barber isn't available for booking.", "BARBER_UNAVAILABLE");
    }

    const slots = computeSlotsForDay(ctx, input.date, service.durationMinutes, candidates);
    const slot = slots.find((s) => s.time === input.time);
    if (!slot) throw new BookingError("Sorry, that time was just taken. Please pick another.", "SLOT_TAKEN");

    // Reuse an existing customer record when the contact details match.
    const matchers = [
      input.phone ? eq(customers.phone, input.phone) : undefined,
      input.email ? eq(customers.email, input.email) : undefined,
    ].filter(Boolean) as ReturnType<typeof eq>[];
    const [existing] = matchers.length
      ? await tx.select().from(customers).where(or(...matchers)).limit(1)
      : [];
    const customer =
      existing ??
      (
        await tx
          .insert(customers)
          .values({ name: input.name, email: input.email, phone: input.phone })
          .returning()
      )[0];
    // Fill in a contact method we didn't have before (never overwrite).
    if (existing && ((!existing.email && input.email) || (!existing.phone && input.phone))) {
      await tx
        .update(customers)
        .set({ email: existing.email ?? input.email, phone: existing.phone ?? input.phone })
        .where(eq(customers.id, existing.id));
    }

    const startMin = toMin(input.time);
    const endTime = fromMin(startMin + service.durationMinutes);
    const [settingsRow] = [ctx.settings];

    // Try each eligible barber; the DB exclusion constraint is the final arbiter.
    for (const barberId of slot.barberIds) {
      try {
        const inserted = await tx.transaction(async (sp) => {
          const [row] = await sp
            .insert(appointments)
            .values({
              code: generateAppointmentCode(),
              customerId: customer.id,
              serviceId: service.id,
              barberId,
              serviceNameAtBooking: service.name,
              priceCentsAtBooking: service.priceCents,
              durationMinutesAtBooking: service.durationMinutes,
              appointmentDate: input.date,
              startTime: input.time,
              endTime,
              status: settingsRow.autoConfirm ? "confirmed" : "pending",
              notes: input.notes || null,
            })
            .returning();
          return row;
        });
        const [barber] = await tx.select().from(barbers).where(eq(barbers.id, barberId));
        return {
          id: inserted.id,
          code: inserted.code,
          serviceName: inserted.serviceNameAtBooking,
          priceCents: inserted.priceCentsAtBooking,
          durationMinutes: inserted.durationMinutesAtBooking,
          barberId,
          barberName: barber.name,
          date: inserted.appointmentDate,
          startTime: trimTime(inserted.startTime),
          endTime: trimTime(inserted.endTime),
          status: inserted.status,
          customerId: customer.id,
          customerName: customer.name,
          email: input.email ?? existing?.email ?? null,
          phone: input.phone ?? existing?.phone ?? null,
        };
      } catch (e) {
        const c = pgErrorCode(e);
        // 23P01: exclusion violation (someone else got this barber first).
        // 40P01/40001: Postgres aborted us while resolving a race with a concurrent
        // booking for the same slot, which also means "taken".
        if (c === "23P01" || c === "40P01" || c === "40001") continue;
        if (c === "23505") continue; // astronomically unlikely code collision
        throw e;
      }
    }
    throw new BookingError("Sorry, that time was just taken. Please pick another.", "SLOT_TAKEN");
  });
}

/**
 * Move an existing appointment (owner action). Re-runs the availability check
 * excluding the appointment itself, then relies on the DB constraint.
 */
export async function rescheduleAppointment(opts: {
  appointmentId: number;
  date: string;
  time: string;
  barberId: number;
}): Promise<void> {
  await db.transaction(async (tx) => {
    const [appt] = await tx.select().from(appointments).where(eq(appointments.id, opts.appointmentId));
    if (!appt) throw new BookingError("Appointment not found.", "INVALID_SLOT");
    const ctx = await loadContext(tx, opts.date, opts.date, appt.id);
    const slots = computeSlotsForDay(ctx, opts.date, appt.durationMinutesAtBooking, [opts.barberId]);
    if (!slots.some((s) => s.time === opts.time)) {
      throw new BookingError("That time isn't available for this barber.", "SLOT_TAKEN");
    }
    try {
      await tx.transaction(async (sp) => {
        await sp
          .update(appointments)
          .set({
            appointmentDate: opts.date,
            startTime: opts.time,
            endTime: fromMin(toMin(opts.time) + appt.durationMinutesAtBooking),
            barberId: opts.barberId,
            updatedAt: new Date(),
            status: appt.status === "cancelled" ? "confirmed" : appt.status,
          })
          .where(eq(appointments.id, appt.id));
      });
    } catch (e) {
      if (["23P01", "40P01", "40001"].includes(pgErrorCode(e) ?? "")) {
        throw new BookingError("That time was just taken by another booking.", "SLOT_TAKEN");
      }
      throw e;
    }
  });
}

