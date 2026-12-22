"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import {
  appointments, barberHours, barbers, blockedAvailability, businessHours, businessSettings,
  db, galleryImages, reviews, services, users,
} from "@/db";
import { BookingError, rescheduleAppointment } from "@/lib/booking";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createSession, destroySession, requireAdmin } from "@/lib/session";
import { deleteStoredImage, ImageError, storeImage } from "@/lib/storage";
import { DATE_RE, TIME_RE, isValidDate } from "@/lib/time";
import { cleanText } from "@/lib/validation";

const STATUSES = ["pending", "confirmed", "completed", "cancelled", "no_show"] as const;

function str(fd: FormData, k: string, max = 500): string {
  return cleanText(String(fd.get(k) ?? "")).slice(0, max);
}
function long(fd: FormData, k: string, max = 3000): string {
  return String(fd.get(k) ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
}
function num(fd: FormData, k: string): number {
  return Number(String(fd.get(k) ?? "").trim());
}
function time(fd: FormData, k: string): string | null {
  const v = String(fd.get(k) ?? "").trim();
  return TIME_RE.test(v) ? v.slice(0, 5) : null;
}
function url(fd: FormData, k: string): string {
  const v = str(fd, k, 300);
  if (!v) return "";
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch { return ""; }
}
function done(path: string, kind: "msg" | "err", text: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(text)}`);
}

// ---------- auth ----------

// Constant-time-ish: always run bcrypt even when the user doesn't exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

export async function login(_prev: { error?: string } | undefined, fd: FormData): Promise<{ error?: string }> {
  const email = str(fd, "email", 254).toLowerCase();
  const password = String(fd.get("password") ?? "");
  const ip = await clientIp();
  if (!(await rateLimit(`login-ip:${ip}`, 10, 900)) || !(await rateLimit(`login-email:${email}`, 6, 900))) {
    return { error: "Too many attempts. Try again in 15 minutes." };
  }
  const [u] = await db.select().from(users).where(eq(users.email, email));
  const ok = await bcrypt.compare(password, u?.passwordHash ?? DUMMY_HASH);
  if (!u || !ok) return { error: "Incorrect email or password." };
  await createSession(u.id, u.role);
  redirect("/admin");
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}

// ---------- appointments ----------

export async function setAppointmentStatus(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const status = String(fd.get("status"));
  const back = String(fd.get("back") ?? `/admin/appointments/${id}`);
  if (!Number.isInteger(id) || !(STATUSES as readonly string[]).includes(status)) done(back, "err", "Invalid request.");
  try {
    await db.update(appointments).set({ status, updatedAt: new Date() }).where(eq(appointments.id, id));
  } catch (e) {
    const c = (e as { code?: string; cause?: { code?: string } }).code ?? (e as { cause?: { code?: string } }).cause?.code;
    if (c === "23P01") done(back, "err", "Can't restore: that time is now taken by another appointment. Reschedule it instead.");
    throw e;
  }
  revalidatePath("/admin", "layout");
  done(back, "msg", `Marked ${status.replace("_", "-")}.`);
}

export async function rescheduleAction(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const date = String(fd.get("date") ?? "");
  const t = time(fd, "time");
  const barberId = num(fd, "barberId");
  const back = `/admin/appointments/${id}`;
  if (!Number.isInteger(id) || !isValidDate(date) || !t || !Number.isInteger(barberId)) done(back, "err", "Choose a date and an available time.");
  try {
    await rescheduleAppointment({ appointmentId: id, date, time: t, barberId });
  } catch (e) {
    if (e instanceof BookingError) done(back, "err", e.message);
    throw e;
  }
  revalidatePath("/admin", "layout");
  done(back, "msg", "Appointment rescheduled.");
}

export async function updateAppointmentNotes(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  await db.update(appointments).set({ notes: long(fd, "notes", 500) || null, updatedAt: new Date() }).where(eq(appointments.id, id));
  done(`/admin/appointments/${id}`, "msg", "Notes saved.");
}

// ---------- services & barbers ----------

function readService(fd: FormData) {
  const name = str(fd, "name", 80);
  const price = Number(String(fd.get("price") ?? "").replace(/[$,]/g, ""));
  const duration = num(fd, "duration");
  if (!name || !Number.isFinite(price) || price < 0 || !Number.isInteger(duration) || duration < 5 || duration > 480) return null;
  return { name, description: str(fd, "description", 300), priceCents: Math.round(price * 100), durationMinutes: duration };
}

export async function saveService(fd: FormData) {
  await requireAdmin();
  const v = readService(fd);
  if (!v) done("/admin/services", "err", "Enter a name, a price, and a duration between 5 and 480 minutes.");
  const id = num(fd, "id");
  if (id) {
    await db.update(services).set({ ...v, isActive: fd.get("active") === "on" }).where(eq(services.id, id));
  } else {
    const [{ m }] = await db.select({ m: sql<number>`coalesce(max(${services.sortOrder}),0)` }).from(services);
    await db.insert(services).values({ ...v, sortOrder: m + 1 });
  }
  revalidatePath("/", "layout");
  done("/admin/services", "msg", id ? "Service saved." : "Service added.");
}

export async function saveBarber(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name", 60);
  if (!name) done("/admin/services", "err", "Barber name is required.");
  const id = num(fd, "id");
  const v = { name, description: str(fd, "description", 200) };
  if (id) await db.update(barbers).set({ ...v, isActive: fd.get("active") === "on" }).where(eq(barbers.id, id));
  else await db.insert(barbers).values(v);
  revalidatePath("/", "layout");
  done("/admin/services", "msg", id ? "Barber saved." : "Barber added.");
}

// ---------- availability ----------

export async function saveHours(fd: FormData) {
  await requireAdmin();
  const barberId = num(fd, "barberId") || null; // 0/NaN => shop-wide
  for (let d = 0; d < 7; d++) {
    const closed = fd.get(`closed_${d}`) === "on";
    const o = time(fd, `open_${d}`) ?? "09:00";
    const c = time(fd, `close_${d}`) ?? "17:00";
    let bs = time(fd, `bs_${d}`);
    let be = time(fd, `be_${d}`);
    if (!closed && c <= o) done("/admin/availability", "err", `Closing time must be after opening time (day ${d}).`);
    if (!bs || !be || be <= bs) { bs = null; be = null; }
    const row = { openingTime: o, closingTime: c, isClosed: closed, breakStart: bs, breakEnd: be };
    if (barberId === null) {
      await db.insert(businessHours).values({ dayOfWeek: d, ...row })
        .onConflictDoUpdate({ target: businessHours.dayOfWeek, set: row });
    } else {
      await db.insert(barberHours).values({ barberId, dayOfWeek: d, ...row })
        .onConflictDoUpdate({ target: [barberHours.barberId, barberHours.dayOfWeek], set: row });
    }
  }
  revalidatePath("/", "layout");
  done("/admin/availability", "msg", "Hours saved.");
}

export async function clearBarberHours(fd: FormData) {
  await requireAdmin();
  const barberId = num(fd, "barberId");
  await db.delete(barberHours).where(eq(barberHours.barberId, barberId));
  done("/admin/availability", "msg", "Barber now follows shop hours.");
}

export async function addBlock(fd: FormData) {
  await requireAdmin();
  const barberId = num(fd, "barberId") || null;
  const sd = String(fd.get("startDate") ?? "");
  const ed = String(fd.get("endDate") || sd);
  const allDay = fd.get("allDay") === "on";
  const st = allDay ? "00:00" : time(fd, "startTime");
  const et = allDay ? "23:59" : time(fd, "endTime");
  if (!isValidDate(sd) || !isValidDate(ed) || !st || !et) done("/admin/availability", "err", "Enter valid dates and times.");
  const start = `${sd} ${st}:00`;
  const end = allDay ? `${ed} 24:00:00`.replace("24:00:00", "23:59:59") : `${ed} ${et}:00`;
  if (end <= start) done("/admin/availability", "err", "End must be after start.");
  await db.insert(blockedAvailability).values({ barberId, startDatetime: start, endDatetime: end, reason: str(fd, "reason", 120) });
  revalidatePath("/", "layout");
  done("/admin/availability", "msg", "Time blocked. Existing bookings in that period are not cancelled automatically.");
}

export async function deleteBlock(fd: FormData) {
  await requireAdmin();
  await db.delete(blockedAvailability).where(eq(blockedAvailability.id, num(fd, "id")));
  revalidatePath("/", "layout");
  done("/admin/availability", "msg", "Block removed.");
}

// ---------- gallery ----------

const CATEGORIES = ["Fades", "Tapers", "Classic Cuts", "Beard Grooming", "Other Styles"];

export async function uploadGallery(fd: FormData) {
  await requireAdmin();
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) done("/admin/gallery", "err", "Choose at least one image.");
  const category = CATEGORIES.includes(str(fd, "category")) ? str(fd, "category") : "Other Styles";
  const description = str(fd, "description", 160);
  try {
    for (const f of files.slice(0, 10)) {
      const img = await storeImage(f);
      await db.insert(galleryImages).values({ imageUrl: img.url, width: img.width, height: img.height, category, description, sortOrder: -Date.now() % 1000000 });
    }
  } catch (e) {
    if (e instanceof ImageError) done("/admin/gallery", "err", e.message);
    throw e;
  }
  revalidatePath("/", "layout");
  done("/admin/gallery", "msg", `${Math.min(files.length, 10)} image(s) added.`);
}

export async function updateGallery(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const category = CATEGORIES.includes(str(fd, "category")) ? str(fd, "category") : "Other Styles";
  const patch: Partial<typeof galleryImages.$inferInsert> = { description: str(fd, "description", 160), category };
  const replacement = fd.get("file");
  if (replacement instanceof File && replacement.size > 0) {
    try {
      const [old] = await db.select().from(galleryImages).where(eq(galleryImages.id, id));
      const img = await storeImage(replacement);
      Object.assign(patch, { imageUrl: img.url, width: img.width, height: img.height, isPlaceholder: false });
      if (old && !old.isPlaceholder) await deleteStoredImage(old.imageUrl);
    } catch (e) {
      if (e instanceof ImageError) done("/admin/gallery", "err", e.message);
      throw e;
    }
  }
  await db.update(galleryImages).set(patch).where(eq(galleryImages.id, id));
  revalidatePath("/", "layout");
  done("/admin/gallery", "msg", "Image updated.");
}

export async function deleteGallery(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const [old] = await db.delete(galleryImages).where(eq(galleryImages.id, id)).returning();
  if (old && !old.isPlaceholder) await deleteStoredImage(old.imageUrl);
  revalidatePath("/", "layout");
  done("/admin/gallery", "msg", "Image deleted.");
}

// ---------- reviews ----------

export async function saveReview(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const rating = num(fd, "rating");
  const text = long(fd, "text", 1000);
  const name = str(fd, "name", 80);
  const d = String(fd.get("date") ?? "");
  if (!name || !text || !(rating >= 1 && rating <= 5)) done("/admin/reviews", "err", "Name, text and a 1–5 rating are required.");
  const row = { customerName: name, reviewText: text, rating, reviewDate: DATE_RE.test(d) && isValidDate(d) ? d : null, isPublished: fd.get("published") === "on", source: str(fd, "source", 30) || "manual" };
  if (id) await db.update(reviews).set(row).where(eq(reviews.id, id));
  else await db.insert(reviews).values({ ...row, source: row.source === "sample" ? "manual" : row.source });
  revalidatePath("/", "layout");
  done("/admin/reviews", "msg", "Review saved.");
}

export async function deleteReview(fd: FormData) {
  await requireAdmin();
  await db.delete(reviews).where(eq(reviews.id, num(fd, "id")));
  revalidatePath("/", "layout");
  done("/admin/reviews", "msg", "Review deleted.");
}

// ---------- settings ----------

export async function saveSettings(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "businessName", 80);
  if (!name) done("/admin/settings", "err", "Business name is required.");
  const patch: Partial<typeof businessSettings.$inferInsert> = {
    businessName: name,
    tagline: str(fd, "tagline", 120),
    address: str(fd, "address", 200),
    mapUrl: url(fd, "mapUrl"),
    phone: str(fd, "phone", 40),
    email: str(fd, "email", 254),
    description: long(fd, "description", 800),
    serviceApproach: long(fd, "serviceApproach", 800),
    instagramUrl: url(fd, "instagramUrl"),
    facebookUrl: url(fd, "facebookUrl"),
    googleReviewsUrl: url(fd, "googleReviewsUrl"),
    slotIntervalMinutes: [10, 15, 20, 30, 60].includes(num(fd, "slotInterval")) ? num(fd, "slotInterval") : 30,
    minNoticeMinutes: Math.min(Math.max(num(fd, "minNotice") || 0, 0), 10080),
    bookingWindowDays: Math.min(Math.max(num(fd, "windowDays") || 60, 1), 365),
    autoConfirm: fd.get("autoConfirm") === "on",
  };
  const tz = str(fd, "timezone", 60);
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); patch.timezone = tz; } catch { /* keep previous */ }

  try {
    for (const [field, key] of [["logo", "logoUrl"], ["hero", "heroImageUrl"], ["about", "aboutImageUrl"]] as const) {
      const f = fd.get(field);
      if (f instanceof File && f.size > 0) patch[key] = (await storeImage(f)).url;
      else if (fd.get(`${field}_clear`) === "on") patch[key] = null;
    }
  } catch (e) {
    if (e instanceof ImageError) done("/admin/settings", "err", e.message);
    throw e;
  }
  await db.update(businessSettings).set(patch).where(eq(businessSettings.id, 1));
  revalidatePath("/", "layout");
  done("/admin/settings", "msg", "Settings saved.");
}

export async function changePassword(fd: FormData) {
  const admin = await requireAdmin();
  const cur = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const [u] = await db.select().from(users).where(eq(users.id, admin.id));
  if (!u || !(await bcrypt.compare(cur, u.passwordHash))) done("/admin/settings", "err", "Current password is incorrect.");
  if (next.length < 12) done("/admin/settings", "err", "New password must be at least 12 characters.");
  await db.update(users).set({ passwordHash: await bcrypt.hash(next, 12) }).where(and(eq(users.id, admin.id)));
  done("/admin/settings", "msg", "Password changed.");
}
