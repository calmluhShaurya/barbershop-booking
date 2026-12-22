import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { appointments, barbers, customers, db } from "@/db";
import { Flash, PageHead, STATUS_LABEL, StatusBadge } from "@/components/admin/ui";
import { getSlots } from "@/lib/availability";
import { formatCode } from "@/lib/booking";
import { formatDateLong, formatDuration, formatPrice, formatTime12, isValidDate, trimTime } from "@/lib/time";
import { formatPhoneDisplay } from "@/lib/validation";
import { rescheduleAction, setAppointmentStatus, updateAppointmentNotes } from "../../../actions";

export default async function AppointmentDetail({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string; err?: string; rdate?: string; rbarber?: string }>;
}) {
  const { id: idStr } = await params;
  const sp = await searchParams;
  const id = Number(idStr);
  if (!Number.isInteger(id)) notFound();

  const [row] = await db.select({ a: appointments, c: customers, b: barbers }).from(appointments)
    .innerJoin(customers, eq(customers.id, appointments.customerId))
    .innerJoin(barbers, eq(barbers.id, appointments.barberId))
    .where(eq(appointments.id, id));
  if (!row) notFound();
  const { a, c, b } = row;
  const allBarbers = await db.select().from(barbers).where(eq(barbers.isActive, true)).orderBy(asc(barbers.name));

  const rdate = sp.rdate && isValidDate(sp.rdate) ? sp.rdate : null;
  const rbarber = Number(sp.rbarber) || a.barberId;
  const slots = rdate ? await getSlots({ date: rdate, duration: a.durationMinutesAtBooking, barberId: rbarber, excludeAppointmentId: a.id }) : [];

  const back = `/admin/appointments/${a.id}`;
  const statusBtn = (status: string, label: string, cls = "btn-ghost") => (
    <form action={setAppointmentStatus}>
      <input type="hidden" name="id" value={a.id} /><input type="hidden" name="status" value={status} /><input type="hidden" name="back" value={back} />
      <button className={`btn btn-sm ${cls}`} disabled={a.status === status}>{label}</button>
    </form>
  );

  return (
    <>
      <p className="mb-4 text-sm"><Link href="/admin/appointments" className="link-u">← All appointments</Link></p>
      <PageHead title={c.name}><StatusBadge status={a.status} /></PageHead>
      <Flash msg={sp.msg} err={sp.err} />

      <div className="grid gap-12 lg:grid-cols-[1fr_22rem]">
        <div>
          <dl className="border-t border-line text-[.95rem]">
            {([
              ["Appointment ID", formatCode(a.code)],
              ["Service", `${a.serviceNameAtBooking} · ${formatDuration(a.durationMinutesAtBooking)}`],
              ["Price", `${formatPrice(a.priceCentsAtBooking)} (as booked)`],
              ["Barber", b.name],
              ["Date", formatDateLong(a.appointmentDate)],
              ["Time", `${formatTime12(trimTime(a.startTime))} – ${formatTime12(trimTime(a.endTime))}`],
              ["Phone", c.phone ? <a key="p" className="link-u" href={`tel:${c.phone}`}>{formatPhoneDisplay(c.phone)}</a> : "—"],
              ["Email", c.email ? <span key="e">{c.email} <span className="text-muted">({c.emailVerifiedAt ? "confirmed by customer" : "not verified"})</span></span> : "—"],
              ["Contact verification", c.phone && !c.email ? "Phone not verified (no SMS service configured)" : c.emailVerifiedAt ? "Email verified" : "Not verified"],
              ["Booked", new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(a.createdAt)],
            ] as [string, React.ReactNode][]).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[9rem_1fr] gap-4 border-b border-line py-3"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>

          <form action={updateAppointmentNotes} className="mt-8">
            <input type="hidden" name="id" value={a.id} />
            <label htmlFor="notes" className="label">Notes</label>
            <textarea id="notes" name="notes" rows={3} maxLength={500} defaultValue={a.notes ?? ""} className="field" />
            <button className="btn btn-ghost btn-sm mt-3">Save notes</button>
          </form>
        </div>

        <aside className="space-y-10">
          <section>
            <h2 className="font-display text-2xl">Status</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {statusBtn("confirmed", "Confirm", "btn-primary")}
              {statusBtn("completed", "Mark completed")}
              {statusBtn("no_show", "No-show")}
              {statusBtn("pending", "Set pending")}
              {statusBtn("cancelled", "Cancel appointment", "btn-danger")}
            </div>
            <p className="mt-3 text-xs text-muted">Cancelling frees the time slot for other customers.</p>
          </section>

          <section>
            <h2 className="font-display text-2xl">Reschedule</h2>
            <form method="get" className="mt-4 space-y-3">
              <div><label htmlFor="rdate" className="label">New date</label><input id="rdate" type="date" name="rdate" defaultValue={rdate ?? ""} className="field" required /></div>
              <div><label htmlFor="rbarber" className="label">Barber</label>
                <select id="rbarber" name="rbarber" defaultValue={rbarber} className="field">{allBarbers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
              <button className="btn btn-ghost btn-sm">Show available times</button>
            </form>
            {rdate && (
              slots.length === 0 ? <p className="mt-4 text-sm text-muted">No available times for that date and barber.</p> : (
                <form action={rescheduleAction} className="mt-5">
                  <input type="hidden" name="id" value={a.id} /><input type="hidden" name="date" value={rdate} /><input type="hidden" name="barberId" value={rbarber} />
                  <fieldset><legend className="label">{formatDateLong(rdate)}</legend>
                    <div className="grid grid-cols-3 gap-2">
                      {slots.map((s, i) => (
                        <label key={s.time} className="cursor-pointer">
                          <input type="radio" name="time" value={s.time} required defaultChecked={i === 0} className="peer sr-only" />
                          <span className="block border border-line bg-paper py-2 text-center text-sm tabular-nums peer-checked:border-ink peer-checked:bg-ink peer-checked:text-cream peer-focus-visible:outline peer-focus-visible:outline-2">{formatTime12(s.time)}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <button className="btn btn-primary btn-sm mt-4">Move appointment</button>
                </form>
              )
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
