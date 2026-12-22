import Link from "next/link";
import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { appointments, barbers, customers, db } from "@/db";
import { PageHead, STATUS_LABEL, StatusBadge, when } from "@/components/admin/ui";
import { formatPhoneDisplay } from "@/lib/validation";
import { formatPrice, isValidDate, formatTime12, trimTime, formatDateShort } from "@/lib/time";

type SP = { q?: string; date?: string; barber?: string; status?: string; page?: string };
const PAGE = 25;

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const digits = q.replace(/\D/g, "");
  const page = Math.max(1, Number(sp.page) || 1);
  const allBarbers = await db.select().from(barbers).orderBy(asc(barbers.name));

  const conds = [
    q ? or(
      ilike(customers.name, `%${q.replace(/[%_\\]/g, "\\$&")}%`),
      ilike(customers.email, `%${q.replace(/[%_\\]/g, "\\$&")}%`),
      digits.length >= 3 ? ilike(customers.phone, `%${digits}%`) : undefined,
      ilike(appointments.code, `%${q.replace(/[^A-Za-z0-9]/g, "")}%`),
    ) : undefined,
    sp.date && isValidDate(sp.date) ? eq(appointments.appointmentDate, sp.date) : undefined,
    Number(sp.barber) ? eq(appointments.barberId, Number(sp.barber)) : undefined,
    sp.status && sp.status in STATUS_LABEL ? eq(appointments.status, sp.status) : undefined,
  ].filter(Boolean);
  const where = conds.length ? and(...conds) : undefined;

  const [rows, [{ n }]] = await Promise.all([
    db.select({ a: appointments, c: customers, b: barbers }).from(appointments)
      .innerJoin(customers, eq(customers.id, appointments.customerId))
      .innerJoin(barbers, eq(barbers.id, appointments.barberId))
      .where(where)
      .orderBy(desc(appointments.appointmentDate), desc(appointments.startTime))
      .limit(PAGE).offset((page - 1) * PAGE),
    db.select({ n: sql<number>`count(*)::int` }).from(appointments)
      .innerJoin(customers, eq(customers.id, appointments.customerId)).where(where),
  ]);
  const pages = Math.max(1, Math.ceil(n / PAGE));
  const qs = (p: number) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries({ ...sp, page: String(p) })) if (v) u.set(k, v); return `?${u}`; };

  return (
    <>
      <PageHead title="Appointments" />
      <form method="get" className="mb-8 grid gap-4 border border-line bg-paper p-4 md:grid-cols-[2fr_1fr_1fr_1fr_auto] md:items-end">
        <div><label htmlFor="q" className="label">Search</label><input id="q" name="q" defaultValue={q} placeholder="Name, phone, email or ID" className="field" /></div>
        <div><label htmlFor="date" className="label">Date</label><input id="date" type="date" name="date" defaultValue={sp.date ?? ""} className="field" /></div>
        <div><label htmlFor="barber" className="label">Barber</label>
          <select id="barber" name="barber" defaultValue={sp.barber ?? ""} className="field"><option value="">All</option>{allBarbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
        <div><label htmlFor="status" className="label">Status</label>
          <select id="status" name="status" defaultValue={sp.status ?? ""} className="field"><option value="">All</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="flex gap-3"><button className="btn btn-primary">Filter</button><Link href="/admin/appointments" className="btn btn-ghost">Clear</Link></div>
      </form>

      <p className="mb-3 text-sm text-muted">{n} appointment{n === 1 ? "" : "s"}</p>

      {rows.length === 0 ? <p className="py-10 text-muted">No appointments match.</p> : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-ink text-muted"><tr>
                {["Customer", "Phone", "Email", "Service", "Barber", "Date", "Time", "Price", "Status"].map((h) => <th key={h} scope="col" className="whitespace-nowrap px-3 py-3 font-medium first:pl-0">{h}</th>)}
              </tr></thead>
              <tbody>
                {rows.map(({ a, c, b }) => (
                  <tr key={a.id} className="border-b border-line align-top transition-colors hover:bg-paper">
                    <td className="px-3 py-3 pl-0"><Link href={`/admin/appointments/${a.id}`} className="link-u font-medium">{c.name}</Link></td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">{formatPhoneDisplay(c.phone) || <span className="text-muted">—</span>}</td>
                    <td className="max-w-[12rem] truncate px-3 py-3">{c.email ?? <span className="text-muted">—</span>}</td>
                    <td className="px-3 py-3">{a.serviceNameAtBooking}</td>
                    <td className="px-3 py-3">{b.name}</td>
                    <td className="whitespace-nowrap px-3 py-3">{formatDateShort(a.appointmentDate)}</td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">{formatTime12(trimTime(a.startTime))}</td>
                    <td className="px-3 py-3 tabular-nums">{formatPrice(a.priceCentsAtBooking)}</td>
                    <td className="px-3 py-3"><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile list */}
          <ul className="border-b border-line md:hidden">
            {rows.map(({ a, c, b }) => (
              <li key={a.id} className="border-t border-line">
                <Link href={`/admin/appointments/${a.id}`} className="block py-4">
                  <span className="flex items-start justify-between gap-3"><span className="font-medium">{c.name}</span><StatusBadge status={a.status} /></span>
                  <span className="mt-1 block text-sm">{when(a.appointmentDate, a.startTime)} · {b.name}</span>
                  <span className="block text-sm text-muted">{a.serviceNameAtBooking} · {formatPrice(a.priceCentsAtBooking)}</span>
                  <span className="block text-sm text-muted">{formatPhoneDisplay(c.phone) || c.email}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-8 flex items-center gap-6 text-sm">
          {page > 1 && <Link className="link-u" href={qs(page - 1)}>Previous</Link>}
          <span className="text-muted">Page {page} of {pages}</span>
          {page < pages && <Link className="link-u" href={qs(page + 1)}>Next</Link>}
        </nav>
      )}
    </>
  );
}
