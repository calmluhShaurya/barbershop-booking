CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
ALTER TABLE appointments ADD CONSTRAINT appointments_status_chk
  CHECK (status IN ('pending','confirmed','completed','cancelled','no_show'));--> statement-breakpoint
ALTER TABLE appointments ADD CONSTRAINT appointments_time_order_chk CHECK (end_time > start_time);--> statement-breakpoint
-- The core double-booking guard: no two live appointments for the same barber
-- may overlap. Cancelled appointments are excluded so they free the slot.
-- Enforced by Postgres itself, so it holds even for simultaneous requests.
ALTER TABLE appointments ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (
    barber_id WITH =,
    tsrange(appointment_date + start_time, appointment_date + end_time, '[)') WITH &&
  ) WHERE (status <> 'cancelled');--> statement-breakpoint
ALTER TABLE reviews ADD CONSTRAINT reviews_rating_chk CHECK (rating BETWEEN 1 AND 5);--> statement-breakpoint
ALTER TABLE business_hours ADD CONSTRAINT business_hours_dow_chk CHECK (day_of_week BETWEEN 0 AND 6);--> statement-breakpoint
ALTER TABLE barber_hours ADD CONSTRAINT barber_hours_dow_chk CHECK (day_of_week BETWEEN 0 AND 6);--> statement-breakpoint
ALTER TABLE blocked_availability ADD CONSTRAINT blocked_order_chk CHECK (end_datetime > start_datetime);--> statement-breakpoint
ALTER TABLE services ADD CONSTRAINT services_positive_chk CHECK (price_cents >= 0 AND duration_minutes > 0);--> statement-breakpoint
ALTER TABLE customers ADD CONSTRAINT customers_contact_chk CHECK (email IS NOT NULL OR phone IS NOT NULL);--> statement-breakpoint
ALTER TABLE business_settings ADD CONSTRAINT business_settings_single_chk CHECK (id = 1);
