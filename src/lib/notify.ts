import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db, verificationTokens } from "@/db";
import { formatDateLong, formatPrice, formatTime12 } from "./time";
import { formatCode, type BookingResult } from "./booking";

export type NotifyOutcome = {
  /** True only if an email was actually handed to the provider. */
  emailSent: boolean;
  /** Address the email went to, if sent. */
  emailTo: string | null;
};

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  if (!emailConfigured()) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Sends the booking confirmation plus an email-verification link.
 * Phone numbers are stored but NOT verified — no SMS provider is configured —
 * so we never claim otherwise.
 */
export async function notifyBooking(b: BookingResult, shopName: string): Promise<NotifyOutcome> {
  if (!b.email || !emailConfigured()) return { emailSent: false, emailTo: null };

  const token = randomBytes(24).toString("base64url");
  await db.insert(verificationTokens).values({
    customerId: b.customerId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
  });
  const base = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const text = [
    `Hi ${b.customerName.split(" ")[0]},`,
    "",
    `Your appointment at ${shopName} has been requested.`,
    "",
    `Appointment ID: ${formatCode(b.code)}`,
    `Service: ${b.serviceName} (${formatPrice(b.priceCents)})`,
    `Barber: ${b.barberName}`,
    `When: ${formatDateLong(b.date)} at ${formatTime12(b.startTime)}`,
    "",
    `Please confirm this is your email address: ${base}/verify/${token}`,
    "",
    `If you need to change or cancel, contact the shop and quote your appointment ID.`,
  ].join("\n");

  const sent = await sendEmail(b.email, `Your appointment at ${shopName}`, text);
  return { emailSent: sent, emailTo: sent ? b.email : null };
}
