import Link from "next/link";
import { and, asc, eq, gte, ne, sql } from "drizzle-orm";
import { appointments, barbers, customers, db } from "@/db";
import { loadContext, computeSlotsForDay } from "@/lib/availability";
import { addDays, formatPrice, shopNow } from "@/lib/time";
import { getSettings } from "@/lib/queries";
import { PageHead, StatusBadge, when } from "@/components/admin/ui";

export default async function Overview() {
  const settings = await getSettings();
  const now = shopNow(settings.timezone);
  const today = now.date;

  const [counts] = await db
    .select({
      total: sql<number>`count(*)::int`,
      today: sql<number>`count(*) filter (where ${appointments.appointmentDate} = ${today} and ${appointments.status} in ('pending','confirmed'))::int`,
      upcoming: sql<number>`count(*) filter (where ${appointments.appointmentDate} >= ${today} and ${appointments.status} in ('pending','confirmed'))::int`,
      pending: sql<number>`count(*) filter (where ${appointments.status} = 'pending')::int`,
      completed: sql<number>`count(*) filter (where ${appointments.status} = 'completed')::int`,
      cancelled: sql<number>`count(*) filter (where ${appointments.status} = 'cancelled')::int`,
      noShow: sql<number>`count(*) filter (where ${appointments.status} = 'no_show')::int`,
    })
    .from(appointments);

  // Capacity: open 30-min-service start slots remaining, today and next 7 days.
  const ctx = await loadContext(db, today, addDays(today, 7));
  let openToday = 0, openWeek = 0;
  for (let i = 0; i <= 7; i++) {
    const d = addDays(today, i);
    const n = computeSlotsForDay(ctx, d, 30, ctx.barberIds, now).reduce((a, s) => a + s.barberIds.length, 0);
    if (i === 0) openToday = n;
    openWeek += n;
  }

  const next = await db
    .select({ a: appointments, c: customers, b: barbers })
    .from(appointments)
    .innerJoin(customers, eq(customers.id, appointments.customerId))
    .innerJoin(barbers, eq(barbers.id, appointments.barberId))
    .where(and(gte(appointments.appointmentDate, today), sql`${appointments.status} in ('pending','confirmed')`,
      sql`(${appointments.appointmentDate} > ${today} or ${appointments.startTime} >= ${`${String(Math.floor(now.minutes / 60)).padStart(2, "0")}:${String(now.minutes % 60).padStart(2, "0")}`})`))
    .orderBy(asc(appointments.appointmentDate), asc(appointments.startTime))
    .limit(8);

  const stats: [string, number, string?][] = [
    ["Today", counts.today],
    ["Upcoming", counts.upcoming],
    ["Awaiting confirmation", counts.pending],
    ["Total bookings", counts.total],
    ["Completed", counts.completed],
    ["Cancelled", counts.cancelled],
  ];

  return (
    <>
      <PageHead title="Overview">
        <Link href="/admin/appointments" className="btn btn-ghost btn-sm">All appointments</Link>
      </PageHead>

      <dl className="grid grid-cols-2 gap-px bg-line md:grid-cols-3 lg:grid-cols-6">
        {stats.map(([k, v]) => (
          <div key={k} className="bg-paper p-5">
            <dd className="font-display text-4xl tabular-nums">{v}</dd>
            <dt className="mt-1 text-sm text-muted">{k}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-muted">
        Open capacity (30-minute slots): <strong className="font-medium text-ink">{openToday}</strong> remaining today, <strong className="font-medium text-ink">{openWeek}</strong> over the next 7 days. No-shows to date: {counts.noShow}.
      </p>

      <section className="mt-12">
        <h2 className="font-display text-2xl">Next appointments</h2>
        {next.length === 0 ? <p className="mt-4 text-muted">Nothing scheduled yet.</p> : (
          <ul className="mt-4 border-b border-line">
            {next.map(({ a, c, b }) => (
              <li key={a.id} className="border-t border-line">
                <Link href={`/admin/appointments/${a.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 py-4 transition-colors hover:bg-paper md:grid-cols-[11rem_1fr_9rem_auto]">
                  <span className="tabular-nums">{when(a.appointmentDate, a.startTime)}</span>
                  <span><span className="font-medium">{c.name}</span> <span className="text-muted">· {a.serviceNameAtBooking}</span></span>
                  <span className="text-sm text-muted">{b.name} · {formatPrice(a.priceCentsAtBooking)}</span>
                  <StatusBadge status={a.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
