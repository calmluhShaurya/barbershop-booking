import Link from "next/link";
import { and, asc, eq, gte, lte, ne } from "drizzle-orm";
import { appointments, barbers, customers, db } from "@/db";
import { PageHead } from "@/components/admin/ui";
import { getSettings } from "@/lib/queries";
import { addDays, dayOfWeek, formatDateLong, formatDateShort, formatTime12, isValidDate, shopNow, toMin, trimTime, DAY_NAMES } from "@/lib/time";

type View = "day" | "week" | "month";
const HOUR_PX = 56;

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string }> }) {
  const sp = await searchParams;
  const settings = await getSettings();
  const today = shopNow(settings.timezone).date;
  const view: View = sp.view === "day" || sp.view === "month" ? sp.view : "week";
  const date = sp.date && isValidDate(sp.date) ? sp.date : today;

  let from = date, to = date, prev = addDays(date, -1), next = addDays(date, 1), title = formatDateLong(date);
  if (view === "week") {
    from = addDays(date, -dayOfWeek(date)); to = addDays(from, 6);
    prev = addDays(from, -7); next = addDays(from, 7);
    title = `${formatDateShort(from)} – ${formatDateShort(to)}`;
  } else if (view === "month") {
    const first = `${date.slice(0, 7)}-01`;
    const lastDay = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7), 0)).getUTCDate();
    from = addDays(first, -dayOfWeek(first));
    const last = `${date.slice(0, 7)}-${String(lastDay).padStart(2, "0")}`;
    to = addDays(last, 6 - dayOfWeek(last));
    prev = addDays(first, -1).slice(0, 7) + "-01"; next = addDays(last, 1);
    title = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${first}T00:00:00Z`));
  }

  const rows = await db.select({ a: appointments, c: customers, b: barbers }).from(appointments)
    .innerJoin(customers, eq(customers.id, appointments.customerId))
    .innerJoin(barbers, eq(barbers.id, appointments.barberId))
    .where(and(gte(appointments.appointmentDate, from), lte(appointments.appointmentDate, to), ne(appointments.status, "cancelled")))
    .orderBy(asc(appointments.startTime));
  const byDate = new Map<string, typeof rows>();
  for (const r of rows) byDate.set(r.a.appointmentDate, [...(byDate.get(r.a.appointmentDate) ?? []), r]);

  const link = (v: View, d: string) => `/admin/calendar?view=${v}&date=${d}`;
  const tab = (v: View, l: string) => (
    <Link href={link(v, date)} aria-current={view === v ? "page" : undefined} className={`px-4 py-2 text-sm ${view === v ? "bg-ink text-cream" : "border border-line hover:bg-paper"}`}>{l}</Link>
  );

  const dayCols = view === "day" ? [date] : Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const hours = rows.length ? [Math.min(8, ...rows.map((r) => Math.floor(toMin(r.a.startTime) / 60))), Math.max(18, ...rows.map((r) => Math.ceil(toMin(r.a.endTime) / 60)))] : [8, 18];
  const hourList = Array.from({ length: hours[1] - hours[0] }, (_, i) => hours[0] + i);

  return (
    <>
      <PageHead title="Calendar">
        <div className="flex gap-2">{tab("day", "Day")}{tab("week", "Week")}{tab("month", "Month")}</div>
      </PageHead>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <Link href={link(view, prev)} className="btn btn-ghost btn-sm" aria-label="Previous">‹</Link>
        <Link href={link(view, next)} className="btn btn-ghost btn-sm" aria-label="Next">›</Link>
        <Link href={link(view, today)} className="btn btn-ghost btn-sm">Today</Link>
        <h2 className="font-display text-2xl">{title}</h2>
      </div>

      {view !== "month" ? (
        <div className="overflow-x-auto border border-line bg-paper">
          <div style={{ minWidth: view === "week" ? 760 : 320 }}>
            <div className="grid border-b border-line" style={{ gridTemplateColumns: `3.5rem repeat(${dayCols.length}, 1fr)` }}>
              <div />
              {dayCols.map((d) => (
                <Link key={d} href={link("day", d)} className={`border-l border-line px-2 py-2 text-center text-sm ${d === today ? "bg-ink text-cream" : "hover:bg-cream"}`}>
                  {DAY_NAMES[dayOfWeek(d)].slice(0, 3)} {Number(d.slice(8))}
                </Link>
              ))}
            </div>
            <div className="relative grid" style={{ gridTemplateColumns: `3.5rem repeat(${dayCols.length}, 1fr)`, height: hourList.length * HOUR_PX }}>
              <div>{hourList.map((h) => <div key={h} style={{ height: HOUR_PX }} className="pr-2 pt-1 text-right text-xs text-muted">{formatTime12(`${h}:00`).replace(":00", "")}</div>)}</div>
              {dayCols.map((d) => (
                <div key={d} className="relative border-l border-line" style={{ backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR_PX - 1}px, var(--color-line) ${HOUR_PX - 1}px, var(--color-line) ${HOUR_PX}px)` }}>
                  {(byDate.get(d) ?? []).map(({ a, c, b }) => {
                    const top = ((toMin(a.startTime) - hours[0] * 60) / 60) * HOUR_PX;
                    const h = Math.max(((toMin(a.endTime) - toMin(a.startTime)) / 60) * HOUR_PX - 2, 22);
                    return (
                      <Link key={a.id} href={`/admin/appointments/${a.id}`} style={{ top, height: h }}
                        className={`absolute inset-x-0.5 overflow-hidden border-l-4 px-1.5 py-0.5 text-xs leading-tight transition-colors ${a.status === "pending" ? "border-warn bg-warn/10" : a.status === "completed" ? "border-ok bg-ok/10" : a.status === "no_show" ? "border-bad bg-bad/10" : "border-tan-deep bg-tan/20"} hover:bg-tan/40`}
                        title={`${c.name} · ${a.serviceNameAtBooking} · ${b.name}`}>
                        <span className="block truncate font-medium">{formatTime12(trimTime(a.startTime))} {c.name}</span>
                        {h > 40 && <span className="block truncate text-muted">{a.serviceNameAtBooking} · {b.name}</span>}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto"><div className="min-w-[640px] border-l border-t border-line bg-paper">
          <div className="grid grid-cols-7">{DAY_NAMES.map((n) => <div key={n} className="border-b border-r border-line px-2 py-2 text-xs text-muted">{n.slice(0, 3)}</div>)}</div>
          <div className="grid grid-cols-7">
            {Array.from({ length: (Date.parse(to) - Date.parse(from)) / 86400000 + 1 }, (_, i) => addDays(from, i)).map((d) => {
              const list = byDate.get(d) ?? [];
              return (
                <div key={d} className={`min-h-28 border-b border-r border-line p-1.5 text-xs ${d.slice(0, 7) !== date.slice(0, 7) ? "bg-cream/60 text-muted" : ""}`}>
                  <Link href={link("day", d)} className={`mb-1 inline-block px-1.5 py-0.5 text-sm ${d === today ? "bg-ink text-cream" : "hover:underline"}`}>{Number(d.slice(8))}</Link>
                  {list.slice(0, 3).map(({ a, c }) => (
                    <Link key={a.id} href={`/admin/appointments/${a.id}`} className="block truncate py-0.5 hover:underline">{formatTime12(trimTime(a.startTime)).replace(" ", "").toLowerCase()} {c.name}</Link>
                  ))}
                  {list.length > 3 && <Link href={link("day", d)} className="block py-0.5 text-muted underline">+{list.length - 3} more</Link>}
                </div>
              );
            })}
          </div>
        </div></div>
      )}
      <p className="mt-4 text-xs text-muted">Cancelled appointments are hidden. Colour: amber pending, tan confirmed, green completed, red no-show.</p>
    </>
  );
}
