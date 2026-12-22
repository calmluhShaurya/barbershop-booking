import { Flash, PageHead } from "@/components/admin/ui";
import { getSettings } from "@/lib/queries";
import { changePassword, saveSettings } from "../../actions";

const TZ = ["America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu", "America/Toronto", "Europe/London", "Europe/Paris", "Australia/Sydney"];

function Text({ name, label, value, type = "text", hint }: { name: string; label: string; value: string; type?: string; hint?: string }) {
  return <div><label htmlFor={name} className="label">{label}</label><input id={name} name={name} type={type} defaultValue={value} className="field" />{hint && <p className="hint mt-1">{hint}</p>}</div>;
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const sp = await searchParams;
  const s = await getSettings();
  return (
    <>
      <PageHead title="Settings" />
      <Flash msg={sp.msg} err={sp.err} />
      <form action={saveSettings} className="max-w-3xl space-y-12">
        <section className="space-y-5">
          <h2 className="font-display text-2xl">Business</h2>
          <Text name="businessName" label="Business name" value={s.businessName} />
          <Text name="tagline" label="Headline on the homepage" value={s.tagline} />
          <div><label htmlFor="description" className="label">Description</label><textarea id="description" name="description" rows={4} defaultValue={s.description} className="field" /></div>
          <div><label htmlFor="serviceApproach" className="label">Approach to customer service</label><textarea id="serviceApproach" name="serviceApproach" rows={3} defaultValue={s.serviceApproach} className="field" /></div>
        </section>

        <section className="space-y-5">
          <h2 className="font-display text-2xl">Contact and links</h2>
          <Text name="address" label="Address" value={s.address} />
          <Text name="mapUrl" label="Google Maps link" value={s.mapUrl} type="url" hint="Open your shop in Google Maps, choose Share, and paste the link." />
          <div className="grid gap-5 sm:grid-cols-2"><Text name="phone" label="Phone" value={s.phone} type="tel" /><Text name="email" label="Email" value={s.email} type="email" /></div>
          <Text name="instagramUrl" label="Instagram URL" value={s.instagramUrl} type="url" />
          <Text name="facebookUrl" label="Facebook URL" value={s.facebookUrl} type="url" />
          <Text name="googleReviewsUrl" label="Google Reviews URL" value={s.googleReviewsUrl} type="url" hint="Shows a “Read More Reviews” link on the site when set." />
        </section>

        <section className="space-y-5">
          <h2 className="font-display text-2xl">Images</h2>
          {([["logo", "Logo", s.logoUrl], ["hero", "Homepage hero photo", s.heroImageUrl], ["about", "About photo", s.aboutImageUrl]] as const).map(([k, l, cur]) => (
            <div key={k}><label htmlFor={k} className="label">{l}</label>
              <input id={k} type="file" name={k} accept="image/jpeg,image/png,image/webp" className="field !py-2" />
              {cur && <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" name={`${k}_clear`} className="h-5 w-5 accent-ink" /> Remove current image{cur.startsWith("/placeholders/") ? " (currently a placeholder)" : ""}</label>}
            </div>
          ))}
        </section>

        <section className="space-y-5">
          <h2 className="font-display text-2xl">Booking rules</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div><label htmlFor="timezone" className="label">Shop timezone</label>
              <select id="timezone" name="timezone" defaultValue={s.timezone} className="field">{[...new Set([s.timezone, ...TZ])].map((z) => <option key={z}>{z}</option>)}</select></div>
            <div><label htmlFor="slotInterval" className="label">Time between start times</label>
              <select id="slotInterval" name="slotInterval" defaultValue={s.slotIntervalMinutes} className="field">{[10, 15, 20, 30, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></div>
            <div><label htmlFor="minNotice" className="label">Minimum notice (minutes)</label><input id="minNotice" name="minNotice" type="number" min={0} defaultValue={s.minNoticeMinutes} className="field" /></div>
            <div><label htmlFor="windowDays" className="label">Book up to (days ahead)</label><input id="windowDays" name="windowDays" type="number" min={1} max={365} defaultValue={s.bookingWindowDays} className="field" /></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="autoConfirm" defaultChecked={s.autoConfirm} className="h-5 w-5 accent-ink" /> Confirm new bookings automatically (otherwise they start as Pending)</label>
        </section>
        <button className="btn btn-primary">Save settings</button>
      </form>

      <form action={changePassword} className="mt-16 max-w-3xl space-y-5 border-t border-line pt-8">
        <h2 className="font-display text-2xl">Change password</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <div><label htmlFor="current" className="label">Current password</label><input id="current" name="current" type="password" autoComplete="current-password" required className="field" /></div>
          <div><label htmlFor="next" className="label">New password (12+ characters)</label><input id="next" name="next" type="password" autoComplete="new-password" minLength={12} required className="field" /></div>
        </div>
        <button className="btn btn-ghost">Change password</button>
      </form>
    </>
  );
}
