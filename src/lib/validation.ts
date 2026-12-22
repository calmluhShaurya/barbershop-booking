import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";
import { z } from "zod";
import { DATE_RE, TIME_RE, isValidDate } from "./time";

export const DEFAULT_COUNTRY: CountryCode = "US";

/** Strip control characters and collapse whitespace. */
export function cleanText(s: string): string {
  return s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
}

/** Returns E.164 or null if the number is not a valid phone number. */
export function normalizePhone(input: string, country: CountryCode = DEFAULT_COUNTRY): string | null {
  const parsed = parsePhoneNumberFromString(input.trim(), country);
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number; // E.164
}

export function formatPhoneDisplay(e164: string | null | undefined): string {
  if (!e164) return "";
  const p = parsePhoneNumberFromString(e164);
  if (!p) return e164;
  return p.country === "US" || p.country === "CA" ? p.formatNational() : p.formatInternational();
}

const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const bookingSchema = z
  .object({
    serviceId: z.number().int().positive(),
    barberId: z.number().int().positive().nullable(),
    date: z.string().refine((d) => DATE_RE.test(d) && isValidDate(d), "Invalid date"),
    time: z.string().regex(TIME_RE, "Invalid time"),
    name: z
      .string()
      .transform(cleanText)
      .pipe(z.string().min(2, "Please enter your full name").max(80)),
    email: z.string().optional().default(""),
    phone: z.string().optional().default(""),
    notes: z
      .string()
      .optional()
      .default("")
      .transform(cleanText)
      .pipe(z.string().max(300)),
    // Honeypot: real users never see or fill this field.
    website: z.string().optional().default(""),
  })
  .transform((v, ctx) => {
    const email = v.email.trim();
    const phone = v.phone.trim();
    let emailOut: string | null = null;
    let phoneOut: string | null = null;

    if (!email && !phone) {
      ctx.addIssue({
        code: "custom",
        path: ["contact"],
        message: "Enter a phone number or an email address so the shop can reach you.",
      });
      return z.NEVER;
    }
    if (email) {
      const r = emailSchema.safeParse(email);
      if (!r.success) {
        ctx.addIssue({ code: "custom", path: ["email"], message: "That email address doesn't look right." });
        return z.NEVER;
      }
      emailOut = r.data;
    }
    if (phone) {
      const n = normalizePhone(phone);
      if (!n) {
        ctx.addIssue({
          code: "custom",
          path: ["phone"],
          message: "That phone number doesn't look valid. Include the area code.",
        });
        return z.NEVER;
      }
      phoneOut = n;
    }
    return { ...v, email: emailOut, phone: phoneOut };
  });

export type BookingInput = z.output<typeof bookingSchema>;

export function zodFieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
