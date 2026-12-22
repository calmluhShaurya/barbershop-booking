import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  serial,
  smallint,
  text,
  time,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * Time model: all appointment times are stored as the shop's local wall-clock
 * (date + time). The shop timezone lives in business_settings.timezone and is
 * only needed to answer "what time is it now?" and to display. This keeps the
 * overlap constraint simple and immune to DST edge cases.
 */

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: varchar("email", { length: 254 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 20 }).notNull().default("owner"), // owner | staff
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const customers = pgTable(
  "customers",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    email: varchar("email", { length: 254 }),
    phone: varchar("phone", { length: 20 }), // E.164
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("customers_email_idx").on(t.email), index("customers_phone_idx").on(t.phone)],
);

export const services = pgTable("services", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  priceCents: integer("price_cents").notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const barbers = pgTable("barbers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  photoUrl: text("photo_url"),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const appointments = pgTable(
  "appointments",
  {
    id: serial("id").primaryKey(),
    /** Public, unguessable appointment ID shown to the customer. */
    code: varchar("code", { length: 12 }).notNull().unique(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    serviceId: integer("service_id").references(() => services.id, { onDelete: "set null" }),
    barberId: integer("barber_id")
      .notNull()
      .references(() => barbers.id, { onDelete: "restrict" }),
    // Snapshot of the service as booked, so later edits never rewrite history.
    serviceNameAtBooking: text("service_name_at_booking").notNull(),
    priceCentsAtBooking: integer("price_cents_at_booking").notNull(),
    durationMinutesAtBooking: integer("duration_minutes_at_booking").notNull(),
    appointmentDate: date("appointment_date", { mode: "string" }).notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    status: varchar("status", { length: 12 }).notNull().default("pending"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("appointments_date_idx").on(t.appointmentDate),
    index("appointments_barber_date_idx").on(t.barberId, t.appointmentDate),
    index("appointments_customer_idx").on(t.customerId),
    // The no-overlap EXCLUDE constraint and status CHECK are added in the
    // hand-written migration (drizzle/0001_constraints.sql); Drizzle can't express them.
  ],
);

export const businessHours = pgTable(
  "business_hours",
  {
    id: serial("id").primaryKey(),
    dayOfWeek: smallint("day_of_week").notNull(), // 0 = Sunday … 6 = Saturday
    openingTime: time("opening_time").notNull().default("09:00"),
    closingTime: time("closing_time").notNull().default("17:00"),
    isClosed: boolean("is_closed").notNull().default(false),
    breakStart: time("break_start"),
    breakEnd: time("break_end"),
  },
  (t) => [uniqueIndex("business_hours_dow_uq").on(t.dayOfWeek)],
);

/** Optional per-barber override of the shop hours for a weekday. */
export const barberHours = pgTable(
  "barber_hours",
  {
    id: serial("id").primaryKey(),
    barberId: integer("barber_id")
      .notNull()
      .references(() => barbers.id, { onDelete: "cascade" }),
    dayOfWeek: smallint("day_of_week").notNull(),
    openingTime: time("opening_time").notNull().default("09:00"),
    closingTime: time("closing_time").notNull().default("17:00"),
    isClosed: boolean("is_closed").notNull().default(false),
    breakStart: time("break_start"),
    breakEnd: time("break_end"),
  },
  (t) => [uniqueIndex("barber_hours_uq").on(t.barberId, t.dayOfWeek)],
);

/** Holidays, one-off closures and manually blocked slots. barberId null = whole shop. */
export const blockedAvailability = pgTable(
  "blocked_availability",
  {
    id: serial("id").primaryKey(),
    barberId: integer("barber_id").references(() => barbers.id, { onDelete: "cascade" }),
    startDatetime: timestamp("start_datetime", { mode: "string" }).notNull(), // local wall-clock
    endDatetime: timestamp("end_datetime", { mode: "string" }).notNull(),
    reason: text("reason").notNull().default(""),
  },
  (t) => [index("blocked_range_idx").on(t.startDatetime, t.endDatetime)],
);

export const galleryImages = pgTable("gallery_images", {
  id: serial("id").primaryKey(),
  imageUrl: text("image_url").notNull(),
  description: text("description").notNull().default(""),
  category: varchar("category", { length: 40 }).notNull().default("Other Styles"),
  width: integer("width"),
  height: integer("height"),
  isPlaceholder: boolean("is_placeholder").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  customerName: text("customer_name").notNull(),
  rating: smallint("rating").notNull(),
  reviewText: text("review_text").notNull(),
  reviewDate: date("review_date", { mode: "string" }),
  source: varchar("source", { length: 30 }).notNull().default("manual"), // manual | google | sample
  isPublished: boolean("is_published").notNull().default(true),
});

/** Single-row table (id = 1). */
export const businessSettings = pgTable("business_settings", {
  id: integer("id").primaryKey().default(1),
  businessName: text("business_name").notNull(),
  tagline: text("tagline").notNull().default(""),
  logoUrl: text("logo_url"),
  address: text("address").notNull().default(""),
  mapUrl: text("map_url").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  description: text("description").notNull().default(""),
  serviceApproach: text("service_approach").notNull().default(""),
  instagramUrl: text("instagram_url").notNull().default(""),
  facebookUrl: text("facebook_url").notNull().default(""),
  googleReviewsUrl: text("google_reviews_url").notNull().default(""),
  heroImageUrl: text("hero_image_url"),
  aboutImageUrl: text("about_image_url"),
  timezone: text("timezone").notNull().default("America/Chicago"),
  slotIntervalMinutes: integer("slot_interval_minutes").notNull().default(30),
  minNoticeMinutes: integer("min_notice_minutes").notNull().default(60),
  bookingWindowDays: integer("booking_window_days").notNull().default(60),
  autoConfirm: boolean("auto_confirm").notNull().default(false),
});

/** Email verification tokens (hashed). */
export const verificationTokens = pgTable("verification_tokens", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
});

/** Fixed-window rate limiting shared across instances. */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  hits: integer("hits").notNull().default(0),
});

export type Service = typeof services.$inferSelect;
export type Barber = typeof barbers.$inferSelect;
export type Appointment = typeof appointments.$inferSelect;
export type Customer = typeof customers.$inferSelect;
export type GalleryImage = typeof galleryImages.$inferSelect;
export type Review = typeof reviews.$inferSelect;
export type BusinessSettings = typeof businessSettings.$inferSelect;
export type BusinessHour = typeof businessHours.$inferSelect;
