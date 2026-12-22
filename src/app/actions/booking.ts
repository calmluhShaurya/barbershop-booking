"use server";

import { BookingError, createBooking, formatCode } from "@/lib/booking";
import { notifyBooking } from "@/lib/notify";
import { getSettings } from "@/lib/queries";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { bookingSchema, zodFieldErrors } from "@/lib/validation";

export type BookingActionResult =
  | { ok: false; errors: Record<string, string>; slotTaken?: boolean }
  | {
      ok: true;
      booking: {
        code: string;
        displayCode: string;
        name: string;
        service: string;
        priceCents: number;
        barber: string;
        date: string;
        startTime: string;
        status: string;
        email: string | null;
        phone: string | null;
        emailSent: boolean;
      };
    };

export async function submitBooking(raw: unknown): Promise<BookingActionResult> {
  const ip = await clientIp();
  // 5 bookings / 10 min per IP; blunt but effective against scripted spam.
  if (!(await rateLimit(`book:${ip}`, 5, 600))) {
    return { ok: false, errors: { form: "Too many booking attempts. Please try again in a few minutes." } };
  }

  const parsed = bookingSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: zodFieldErrors(parsed.error) };
  const input = parsed.data;

  // Honeypot tripped: pretend success-shaped failure without saving anything.
  if (input.website) return { ok: false, errors: { form: "Something went wrong. Please try again." } };

  // Per-contact throttle so one person can't hold dozens of slots.
  const contactKey = input.phone ?? input.email!;
  if (!(await rateLimit(`book-contact:${contactKey}`, 4, 3600))) {
    return { ok: false, errors: { form: "This contact has made several bookings recently. Please call the shop." } };
  }

  try {
    const b = await createBooking(input);
    const settings = await getSettings();
    const outcome = await notifyBooking(b, settings.businessName).catch(() => ({ emailSent: false, emailTo: null }));
    return {
      ok: true,
      booking: {
        code: b.code,
        displayCode: formatCode(b.code),
        name: b.customerName,
        service: b.serviceName,
        priceCents: b.priceCents,
        barber: b.barberName,
        date: b.date,
        startTime: b.startTime,
        status: b.status,
        email: b.email,
        phone: b.phone,
        emailSent: outcome.emailSent,
      },
    };
  } catch (e) {
    if (e instanceof BookingError) {
      return { ok: false, errors: { form: e.message }, slotTaken: e.code === "SLOT_TAKEN" };
    }
    console.error("booking failed", e);
    return { ok: false, errors: { form: "We couldn't save your booking. Please try again." } };
  }
}
