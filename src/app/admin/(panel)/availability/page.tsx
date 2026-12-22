import { asc, eq, gte } from "drizzle-orm";
import { barberHours, barbers, blockedAvailability, businessHours, db } from "@/db";
import { Flash, PageHead } from "@/components/admin/ui";
import { DAY_NAMES, formatDateShort, formatTime12, trimTime } from "@/lib/time";
import { addBlock, clearBarberHours, deleteBlock, saveHours } from "../../actions";

const ORDER = [1, 2, 3, 4, 5, 6, 0];

type H = { dayOfWeek: number; openingTime: string; closingTime: string; isClosed: boolean; breakStart: string | null; breakEnd: string | null };

function HoursForm({ rows, barberId, label }: { rows: Map<number, H>; barberId: number | null; label: string }) {
  return (
    <form action={saveHours} className="overflow-x-auto">
      <input type="hidden" name="barberId" value={barberId ?? 0} />
      <table className="w-full min-w-[34rem] text-sm">
        <caption className="sr-only">{label}</caption>
        <thead className="text-left text-muted"><tr><th className="py-2 pr-3 font-medium">Day</th><th className="px-2 font-medium">Closed</th><th className="px-2 font-medium">Opens</th><th className="px-2 font-medium">Closes</th><th className="px-2 font-medium">Break from</th><th className="px-2 font-medium">to</th></tr></thead>
        <tbody>
          {ORDER.map((d) => {
            const r = rows.get(d);
            return (
              <tr key={d} className="border-t border-line">
                <th scope="row" className="py-2 pr-3 text-left font-normal">{DAY_NAMES[d]}</th>
                <td className="px-2"><input type="checkbox" name={`closed_${d}`} defaultChecked={r?.isClosed ?? false} aria-label={`${DAY_NAMES[d]} closed`} className="h-5 w-5 accent-ink" /></td>
                <td className="px-2 py-1.5"><input type="time" name={`open_${d}`} defaultValue={trimTime(r?.openingTime ?? "09:00")} className="field !min-h-10" aria-label={`${DAY_NAMES[d]} opens`} /></td>
                <td className="px-2"><input type="time" name={`close_${d}`} defaultValue={trimTime(r?.closingTime ?? "17:00")} className="field !min-h-10" aria-label={`${DAY_NAMES[d]} closes`} /></td>
                <td className="px-2"><input type="time" name={`bs_${d}`} defaultValue={r?.breakStart ? trimTime(r.breakStart) : ""} className="field !min-h-10" aria-label={`${DAY_NAMES[d]} break starts`} /></td>
                <td className="px-2"><input type="time" name={`be_${d}`} defaultValue={r?.breakEnd ? trimTime(r.breakEnd) : ""} className="field !min-h-10" aria-label={`${DAY_NAMES[d]} break ends`} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button className="btn btn-primary mt-5">Save {label.toLowerCase()}</button>
    </form>
  );
}

export default async function AvailabilityPage({ searchParams }: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const sp = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const [shop, overrides, brbs, blocks] = await Promise.all([
    db.select().from(businessHours),
    db.select().from(barberHours),
    db.select().from(barbers).where(eq(barbers.isActive, true)).orderBy(asc(barbers.name)),
    db.select().from(blockedAvailability).where(gte(blockedAvailability.endDatetime, `${today} 00:00:00`)).orderBy(asc(blockedAvailability.startDatetime)),
  ]);
  const shopMap = new Map(shop.map((r) => [r.dayOfWeek, r]));
  const nameOf = (id: number | null) => (id ? brbs.find((b) => b.id === id)?.name ?? "Barber" : "Whole shop");

  return (
    <>
      <PageHead title="Availability" />
      <Flash msg={sp.msg} err={sp.err} />

      <section>
        <h2 className="font-display text-2xl">Shop hours</h2>
        <p className="mb-5 mt-1 text-sm text-muted">Regular weekly hours and an optional daily break. Customers only see times inside these hours.</p>
        <HoursForm rows={shopMap} barberId={null} label="Shop hours" />
      </section>

      <section className="mt-16">
        <h2 className="font-display text-2xl">Closures, holidays and blocked time</h2>
        <p className="mb-5 mt-1 text-sm text-muted">Block a whole day (holiday, day off) or a specific time range. Existing bookings are not cancelled automatically; review them in Appointments.</p>
        <form action={addBlock} className="grid gap-4 border border-line bg-paper p-4 md:grid-cols-6 md:items-end">
          <div className="md:col-span-1"><label className="label" htmlFor="barberId">Applies to</label>
            <select id="barberId" name="barberId" className="field"><option value="0">Whole shop</option>{brbs.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
          <div><label className="label" htmlFor="startDate">From</label><input id="startDate" type="date" name="startDate" required min={today} className="field" /></div>
          <div><label className="label" htmlFor="endDate">Until <span className="font-normal text-muted">(optional)</span></label><input id="endDate" type="date" name="endDate" min={today} className="field" /></div>
          <div><label className="label" htmlFor="startTime">Start time</label><input id="startTime" type="time" name="startTime" defaultValue="09:00" className="field" /></div>
          <div><label className="label" htmlFor="endTime">End time</label><input id="endTime" type="time" name="endTime" defaultValue="17:00" className="field" /></div>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="allDay" defaultChecked className="h-5 w-5 accent-ink" /> All day</label>
          <div className="md:col-span-5"><label className="label" htmlFor="reason">Reason <span className="font-normal text-muted">(private)</span></label><input id="reason" name="reason" maxLength={120} placeholder="e.g. Thanksgiving, dentist" className="field" /></div>
          <button className="btn btn-primary">Block time</button>
        </form>
        {blocks.length > 0 ? (
          <ul className="mt-6 border-b border-line">
            {blocks.map((b) => {
              const [sd, st] = b.startDatetime.split(" "); const [ed, et] = b.endDatetime.split(" ");
              const allDay = st.startsWith("00:00") && et.startsWith("23:59");
              return (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3 text-sm">
                  <span><strong className="font-medium">{nameOf(b.barberId)}</strong> · {formatDateShort(sd)}{ed !== sd ? ` – ${formatDateShort(ed)}` : ""}{allDay ? ", all day" : `, ${formatTime12(trimTime(st))} – ${formatTime12(trimTime(et))}`}{b.reason ? <span className="text-muted"> · {b.reason}</span> : null}</span>
                  <form action={deleteBlock}><input type="hidden" name="id" value={b.id} /><button className="link-u text-bad">Remove</button></form>
                </li>
              );
            })}
          </ul>
        ) : <p className="mt-6 text-sm text-muted">No upcoming blocks.</p>}
      </section>

      {brbs.length > 1 && (
        <section className="mt-16">
          <h2 className="font-display text-2xl">Individual barber hours</h2>
          <p className="mb-6 mt-1 text-sm text-muted">By default each barber follows the shop hours. Set custom hours to override.</p>
          <div className="space-y-12">
            {brbs.map((b) => {
              const mine = new Map(overrides.filter((o) => o.barberId === b.id).map((o) => [o.dayOfWeek, o]));
              const custom = mine.size > 0;
              return (
                <details key={b.id} open={custom} className="border-t border-line pt-4">
                  <summary className="cursor-pointer font-display text-xl">{b.name} <span className="text-sm font-sans text-muted">{custom ? "· custom hours" : "· follows shop hours"}</span></summary>
                  <div className="mt-5"><HoursForm rows={custom ? mine : shopMap} barberId={b.id} label={`${b.name}'s hours`} />
                    {custom && <form action={clearBarberHours} className="mt-3"><input type="hidden" name="barberId" value={b.id} /><button className="link-u text-sm">Reset to shop hours</button></form>}
                  </div>
                </details>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
