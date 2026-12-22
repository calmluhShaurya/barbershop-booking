import "dotenv/config";
import { createBooking, BookingError } from "../src/lib/booking";
import { getAvailableDates, getSlots } from "../src/lib/availability";
import { bookingSchema } from "../src/lib/validation";
import { sql } from "../src/db";

let failures = 0;
const check = (name: string, ok: boolean, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name} ${extra}`); if (!ok) failures++; };

async function main() {
  await sql`delete from appointments where notes = 'TEST'`;
  const today = new Date().toISOString().slice(0, 10);
  const dates = await getAvailableDates({ from: today, to: "2027-01-20", duration: 30, barberId: null });
  const date = dates[3];
  const slots = await getSlots({ date, duration: 30, barberId: null });
  const time = slots[2].time;

  const mk = (i: number, barberId: number | null) => bookingSchema.parse({
    serviceId: 1, barberId, date, time, name: `Racer ${i}`, phone: `(217) 555-${String(1000 + i)}`.replace("555", "555"), notes: "TEST",
  });

  // 1. Same slot, specific barber, 25 simultaneous attempts: exactly one winner.
  const barberId = 1;
  const results = await Promise.allSettled(Array.from({ length: 25 }, (_, i) => createBooking(mk(i, barberId))));
  const wins = results.filter((r) => r.status === "fulfilled").length;
  const slotTaken = results.filter((r) => r.status === "rejected" && (r.reason as BookingError).code === "SLOT_TAKEN").length;
  check("25 parallel bookings, one barber -> exactly 1 succeeds", wins === 1, `(wins=${wins}, slotTaken=${slotTaken})`);
  for (const r of results) if (r.status === "rejected" && (r.reason as BookingError).code !== "SLOT_TAKEN") { const e = r.reason as any; console.log("   other error:", e.constructor.name, e.code ?? e.cause?.code, String(e.cause?.message ?? e.message).slice(0,140)); break; }
  check("all losers get a friendly SLOT_TAKEN error", wins + slotTaken === 25);

  // 2. "Any barber": 25 attempts, 2 barbers -> exactly 2 succeed (the second gets the other barber).
  const t2 = slots[5].time;
  const mk2 = (i: number) => bookingSchema.parse({ serviceId: 1, barberId: null, date, time: t2, name: `Any ${i}`, phone: `(217) 555-${String(2000 + i)}`, notes: "TEST" });
  const r2 = await Promise.allSettled(Array.from({ length: 25 }, (_, i) => createBooking(mk2(i))));
  const w2 = r2.filter((r) => r.status === "fulfilled").length;
  check("25 parallel 'any barber' bookings, 2 barbers -> exactly 2 succeed", w2 === 2, `(wins=${w2})`);

  // 3. Overlap with a longer service (60 min haircut+beard at 30 min earlier).
  const early = slots[1].time; // 30 minutes before `time`; a 60-min service would overlap booked 'time'
  const overlap = await createBooking(bookingSchema.parse({ serviceId: 3, barberId, date, time: early, name: "Overlap", email: "o@example.com", notes: "TEST" })).then(() => "booked", (e) => e.code);
  check("overlapping longer service is rejected", overlap === "SLOT_TAKEN", `(${overlap})`);

  // 4. Cancelled appointments free the slot.
  await sql`update appointments set status='cancelled' where notes='TEST' and barber_id=${barberId} and start_time=${time}`;
  const again = await createBooking(mk(99, barberId)).then(() => "booked", (e) => e.code);
  check("cancelled appointment frees the slot", again === "booked", `(${again})`);

  // 5. Past dates, validation.
  const past = await createBooking(bookingSchema.parse({ serviceId: 1, barberId: 1, date: "2020-01-06", time: "10:00", name: "Past", email: "p@example.com" })).then(() => "booked", (e) => e.code);
  check("booking in the past is rejected", past === "SLOT_TAKEN");
  const bad = (o: object) => bookingSchema.safeParse({ serviceId: 1, barberId: null, date, time, name: "Valid Name", ...o }).success;
  check("no contact method rejected", !bad({}));
  check("garbage phone rejected", !bad({ phone: "123" }));
  check("fake 555-0000 style number rejected", !bad({ phone: "(000) 000-0000" }));
  check("malformed email rejected", !bad({ email: "not-an-email" }));
  check("valid phone only accepted", bad({ phone: "217-555-0142" }) || bad({ phone: "(217) 456-7890" }));
  check("valid email only accepted", bad({ email: "a@b.co" }));
  const norm = bookingSchema.parse({ serviceId: 1, barberId: null, date, time, name: "Valid Name", phone: "(217) 456-7890" });
  check("phone normalised to E.164", norm.phone === "+12174567890", `(${norm.phone})`);
  check("name with control chars is cleaned", bookingSchema.parse({ serviceId: 1, barberId: null, date, time, name: "Bo\u0000b  Smith", email: "a@b.co" }).name === "Bo b Smith");

  const [{ count }] = await sql`select count(*)::int from appointments where notes='TEST'`;
  console.log(`rows created by test: ${count}`);
  await sql`delete from appointments where notes = 'TEST'`;
  await sql`delete from customers where name like 'Racer %' or name like 'Any %' or name in ('Overlap','Past')`;
  await sql.end();
  console.log(failures ? `\n${failures} FAILED` : "\nAll booking checks passed.");
  process.exit(failures ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
