import { asc } from "drizzle-orm";
import { barbers, db, services } from "@/db";
import { Flash, PageHead } from "@/components/admin/ui";
import { saveBarber, saveService } from "../../actions";

function ServiceForm({ s }: { s?: typeof services.$inferSelect }) {
  const k = s?.id ?? "new";
  return (
    <form action={saveService} className="grid gap-4 border-t border-line py-5 md:grid-cols-[2fr_3fr_6rem_6rem_auto] md:items-end">
      <input type="hidden" name="id" value={s?.id ?? ""} />
      <div><label htmlFor={`n${k}`} className="label">Name</label><input id={`n${k}`} name="name" defaultValue={s?.name} required maxLength={80} className="field" /></div>
      <div><label htmlFor={`d${k}`} className="label">Description</label><input id={`d${k}`} name="description" defaultValue={s?.description} maxLength={300} className="field" /></div>
      <div><label htmlFor={`p${k}`} className="label">Price ($)</label><input id={`p${k}`} name="price" inputMode="decimal" defaultValue={s ? s.priceCents / 100 : ""} required className="field" /></div>
      <div><label htmlFor={`m${k}`} className="label">Minutes</label><input id={`m${k}`} name="duration" type="number" min={5} max={480} step={5} defaultValue={s?.durationMinutes ?? 30} required className="field" /></div>
      <div className="flex items-center gap-4">
        {s && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={s.isActive} className="h-5 w-5 accent-ink" /> Active</label>}
        <button className={`btn btn-sm ${s ? "btn-ghost" : "btn-primary"}`}>{s ? "Save" : "Add service"}</button>
      </div>
    </form>
  );
}

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const sp = await searchParams;
  const [svcs, brbs] = await Promise.all([db.select().from(services).orderBy(asc(services.sortOrder), asc(services.id)), db.select().from(barbers).orderBy(asc(barbers.sortOrder), asc(barbers.id))]);
  return (
    <>
      <PageHead title="Services & barbers" />
      <Flash msg={sp.msg} err={sp.err} />
      <section>
        <h2 className="font-display text-2xl">Services</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Changes appear on the website immediately. Existing bookings keep the price and name they were booked at. Untick Active to hide a service from customers.</p>
        {svcs.map((s) => <ServiceForm key={s.id} s={s} />)}
        <div className="border-t border-line pt-6"><h3 className="font-display text-xl">Add a service</h3><ServiceForm /></div>
      </section>

      <section className="mt-16">
        <h2 className="font-display text-2xl">Barbers</h2>
        <p className="mb-4 mt-1 text-sm text-muted">With one active barber the customer skips the barber step. Inactive barbers can&apos;t be booked, but their past appointments remain.</p>
        {brbs.map((b) => (
          <form key={b.id} action={saveBarber} className="grid gap-4 border-t border-line py-5 md:grid-cols-[2fr_4fr_auto] md:items-end">
            <input type="hidden" name="id" value={b.id} />
            <div><label htmlFor={`bn${b.id}`} className="label">Name</label><input id={`bn${b.id}`} name="name" defaultValue={b.name} required maxLength={60} className="field" /></div>
            <div><label htmlFor={`bd${b.id}`} className="label">Short description</label><input id={`bd${b.id}`} name="description" defaultValue={b.description} maxLength={200} className="field" /></div>
            <div className="flex items-center gap-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={b.isActive} className="h-5 w-5 accent-ink" /> Active</label><button className="btn btn-ghost btn-sm">Save</button></div>
          </form>
        ))}
        <form action={saveBarber} className="grid gap-4 border-t border-line pt-6 md:grid-cols-[2fr_4fr_auto] md:items-end">
          <div><label htmlFor="bnew" className="label">New barber</label><input id="bnew" name="name" required maxLength={60} className="field" /></div>
          <div><label htmlFor="bdnew" className="label">Short description</label><input id="bdnew" name="description" maxLength={200} className="field" /></div>
          <button className="btn btn-primary btn-sm">Add barber</button>
        </form>
        <p className="mt-3 text-xs text-muted">New barbers follow the shop hours until you set custom hours under Availability.</p>
      </section>
    </>
  );
}
