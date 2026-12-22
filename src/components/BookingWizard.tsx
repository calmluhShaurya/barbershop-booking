"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { submitBooking, type BookingActionResult } from "@/app/actions/booking";
import { addDays, dayOfWeek, formatDateLong, formatDuration, formatPrice, formatTime12 } from "@/lib/time";

type Svc = { id: number; name: string; description: string; priceCents: number; durationMinutes: number };
type Brb = { id: number; name: string; description: string };
type Step = "service" | "barber" | "time" | "details" | "confirm";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

export function BookingWizard({ services, barbers, initialServiceId }: { services: Svc[]; barbers: Brb[]; initialServiceId: number | null }) {
  const multi = barbers.length > 1;
  const [serviceId, setServiceId] = useState<number | null>(initialServiceId);
  const [barberId, setBarberId] = useState<number | "any">("any");
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", notes: "", website: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState<Step>(initialServiceId ? (multi ? "barber" : "time") : "service");
  const [result, setResult] = useState<Extract<BookingActionResult, { ok: true }>["booking"] | null>(null);
  const [pending, start] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const barber = barberId === "any" ? null : barbers.find((b) => b.id === barberId) ?? null;
  const steps: Step[] = multi ? ["service", "barber", "time", "details", "confirm"] : ["service", "time", "details", "confirm"];

  useEffect(() => { headingRef.current?.focus(); }, [step, result]);

  const go = (s: Step) => { setStep(s); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const back = () => { const i = steps.indexOf(step); if (i > 0) go(steps[i - 1]); };

  function submit() {
    if (!service || !date || !time) return;
    setErrors({});
    start(async () => {
      const res = await submitBooking({
        serviceId: service.id,
        barberId: barberId === "any" ? null : barberId,
        date, time, ...form,
      });
      if (res.ok) { setResult(res.booking); window.scrollTo({ top: 0 }); return; }
      setErrors(res.errors);
      if (res.slotTaken) { setTime(null); go("time"); }
      else if (res.errors.name || res.errors.email || res.errors.phone || res.errors.contact) go("details");
    });
  }

  if (result) return <Confirmation r={result} headingRef={headingRef} />;

  return (
    <div className="mt-10">
      <ol className="mb-10 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="Progress">
        {steps.map((s, i) => (
          <li key={s} aria-current={s === step ? "step" : undefined} className={s === step ? "font-medium text-ink" : steps.indexOf(step) > i ? "text-tan-deep" : "text-muted"}>
            {i + 1}. {{ service: "Service", barber: "Barber", time: "Date & time", details: "Your details", confirm: "Confirm" }[s]}
          </li>
        ))}
      </ol>

      {step === "service" && (
        <section>
          <h2 ref={headingRef} tabIndex={-1} className="font-display text-3xl outline-none">Choose a service</h2>
          <ul className="mt-6 border-b border-line">
            {services.map((s) => (
              <li key={s.id} className="border-t border-line">
                <button type="button" onClick={() => { setServiceId(s.id); setDate(null); setTime(null); go(multi ? "barber" : "time"); }}
                  className="flex w-full items-center justify-between gap-4 py-5 text-left transition-colors hover:bg-paper focus-visible:bg-paper">
                  <span>
                    <span className="block font-display text-2xl">{s.name}</span>
                    <span className="block text-sm text-muted">{s.description}</span>
                    <span className="mt-1 block text-sm text-muted">{formatDuration(s.durationMinutes)}</span>
                  </span>
                  <span className="font-display text-2xl tabular-nums">{formatPrice(s.priceCents)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {step === "barber" && service && (
        <section>
          <h2 ref={headingRef} tabIndex={-1} className="font-display text-3xl outline-none">Choose a barber</h2>
          <ul className="mt-6 border-b border-line">
            {[{ id: "any" as const, name: "Any available barber", description: "Earliest availability across the team." }, ...barbers].map((b) => (
              <li key={b.id} className="border-t border-line">
                <button type="button" onClick={() => { setBarberId(b.id); setDate(null); setTime(null); go("time"); }}
                  className="block w-full py-5 text-left transition-colors hover:bg-paper focus-visible:bg-paper">
                  <span className="block font-display text-2xl">{b.name}</span>
                  {b.description && <span className="block text-sm text-muted">{b.description}</span>}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={back} className="link-u mt-6 text-sm">Back</button>
        </section>
      )}

      {step === "time" && service && (
        <TimeStep headingRef={headingRef} service={service} barberId={barberId} date={date} time={time}
          onDate={(d) => { setDate(d); setTime(null); }} onTime={setTime} onBack={back} onNext={() => go("details")} slotError={errors.form} />
      )}

      {step === "details" && service && date && time && (
        <section>
          <h2 ref={headingRef} tabIndex={-1} className="font-display text-3xl outline-none">Your details</h2>
          <form className="mt-6 space-y-5" noValidate onSubmit={(e) => { e.preventDefault(); setErrors({}); go("confirm"); }}>
            <div>
              <label htmlFor="name" className="label">Full name</label>
              <input id="name" className="field" autoComplete="name" required value={form.name} aria-invalid={!!errors.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
              {errors.name && <p className="err" role="alert">{errors.name}</p>}
            </div>
            <p className="hint">Provide a phone number, an email address, or both. At least one is required.</p>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="phone" className="label">Phone</label>
                <input id="phone" type="tel" inputMode="tel" autoComplete="tel" className="field" value={form.phone} aria-invalid={!!(errors.phone || errors.contact)} aria-describedby="contact-err"
                  onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                {errors.phone && <p className="err" role="alert">{errors.phone}</p>}
              </div>
              <div>
                <label htmlFor="email" className="label">Email</label>
                <input id="email" type="email" inputMode="email" autoComplete="email" className="field" value={form.email} aria-invalid={!!(errors.email || errors.contact)} aria-describedby="contact-err"
                  onChange={(e) => setForm({ ...form, email: e.target.value })} />
                {errors.email && <p className="err" role="alert">{errors.email}</p>}
              </div>
            </div>
            <p id="contact-err" className="err" role="alert">{errors.contact}</p>
            <div>
              <label htmlFor="notes" className="label">Notes for your barber <span className="font-normal text-muted">(optional)</span></label>
              <textarea id="notes" rows={3} maxLength={300} className="field" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            {/* Honeypot: hidden from people and assistive tech */}
            <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></label>
            </div>
            <div className="flex items-center gap-6 pt-2">
              <button type="submit" className="btn btn-primary" disabled={!form.name.trim() || (!form.email.trim() && !form.phone.trim())}>Review booking</button>
              <button type="button" onClick={back} className="link-u text-sm">Back</button>
            </div>
          </form>
        </section>
      )}

      {step === "confirm" && service && date && time && (
        <section>
          <h2 ref={headingRef} tabIndex={-1} className="font-display text-3xl outline-none">Review and confirm</h2>
          <dl className="mt-6 border-t border-line text-[.95rem]">
            {[
              ["Name", form.name],
              ["Service", `${service.name} · ${formatDuration(service.durationMinutes)}`],
              ["Barber", barber ? barber.name : "Any available barber"],
              ["Date", formatDateLong(date)],
              ["Time", formatTime12(time)],
              ["Price", formatPrice(service.priceCents)],
              ...(form.phone ? [["Phone", form.phone]] : []),
              ...(form.email ? [["Email", form.email]] : []),
              ...(form.notes ? [["Notes", form.notes]] : []),
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[7rem_1fr] gap-4 border-b border-line py-3"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-muted">Payment is taken at the shop.</p>
          {Object.values(errors).length > 0 && <p className="err mt-4" role="alert">{errors.form ?? Object.values(errors)[0]}</p>}
          <div className="mt-6 flex items-center gap-6">
            <button type="button" className="btn btn-primary" onClick={submit} disabled={pending}>{pending ? "Booking…" : "Confirm booking"}</button>
            <button type="button" onClick={back} disabled={pending} className="link-u text-sm">Back</button>
          </div>
        </section>
      )}
    </div>
  );
}

function TimeStep(props: {
  headingRef: React.RefObject<HTMLHeadingElement | null>; service: Svc; barberId: number | "any";
  date: string | null; time: string | null; onDate: (d: string) => void; onTime: (t: string) => void;
  onBack: () => void; onNext: () => void; slotError?: string;
}) {
  const { service, barberId, date, time } = props;
  const [available, setAvailable] = useState<Set<string> | null>(null);
  const [today, setToday] = useState<string | null>(null);
  const [maxDate, setMaxDate] = useState<string | null>(null);
  const [month, setMonth] = useState<{ y: number; m: number } | null>(null);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  const loadDates = useCallback(async () => {
    setLoadError(false);
    try {
      const r = await fetch(`/api/dates?serviceId=${service.id}&barberId=${barberId}`, { cache: "no-store" });
      if (!r.ok) throw new Error();
      const j = await r.json();
      setAvailable(new Set(j.dates)); setToday(j.today); setMaxDate(j.to);
      setMonth((m) => m ?? { y: Number(j.today.slice(0, 4)), m: Number(j.today.slice(5, 7)) - 1 });
    } catch { setLoadError(true); }
  }, [service.id, barberId]);
  useEffect(() => { loadDates(); }, [loadDates]);

  useEffect(() => {
    if (!date) { setSlots(null); return; }
    let live = true;
    setSlots(null);
    fetch(`/api/slots?date=${date}&serviceId=${service.id}&barberId=${barberId}`, { cache: "no-store" })
      .then((r) => r.json()).then((j) => live && setSlots(j.slots ?? []))
      .catch(() => live && setSlots([]));
    return () => { live = false; };
  }, [date, service.id, barberId]);

  const cells = useMemo(() => {
    if (!month) return [];
    const first = `${month.y}-${String(month.m + 1).padStart(2, "0")}-01`;
    const lead = dayOfWeek(first);
    const days = new Date(Date.UTC(month.y, month.m + 1, 0)).getUTCDate();
    return [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => addDays(first, i))] as (string | null)[];
  }, [month]);

  const canPrev = month && today && (month.y > Number(today.slice(0, 4)) || month.m > Number(today.slice(5, 7)) - 1);
  const canNext = month && maxDate && (month.y < Number(maxDate.slice(0, 4)) || month.m < Number(maxDate.slice(5, 7)) - 1);
  const shift = (d: number) => setMonth((m) => { if (!m) return m; const n = m.m + d; return { y: m.y + Math.floor(n / 12), m: ((n % 12) + 12) % 12 }; });

  return (
    <section>
      <h2 ref={props.headingRef} tabIndex={-1} className="font-display text-3xl outline-none">Pick a date and time</h2>
      <p className="mt-1 text-sm text-muted">{service.name} · {formatDuration(service.durationMinutes)} · {formatPrice(service.priceCents)}</p>
      {props.slotError && <p className="err mt-4" role="alert">{props.slotError}</p>}
      {loadError && <p className="err mt-4" role="alert">Couldn&apos;t load availability. <button className="underline" onClick={loadDates}>Try again</button></p>}

      {month && available && (
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-display text-xl" aria-live="polite">{MONTHS[month.m]} {month.y}</p>
            <div className="flex gap-1">
              <button type="button" className="h-10 w-10 disabled:opacity-30" disabled={!canPrev} onClick={() => shift(-1)} aria-label="Previous month">‹</button>
              <button type="button" className="h-10 w-10 disabled:opacity-30" disabled={!canNext} onClick={() => shift(1)} aria-label="Next month">›</button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted" aria-hidden>{["S","M","T","W","T","F","S"].map((d, i) => <div key={i} className="py-1">{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (!d) return <div key={`e${i}`} />;
              const ok = available.has(d);
              const sel = d === date;
              return (
                <button key={d} type="button" disabled={!ok} onClick={() => props.onDate(d)} aria-pressed={sel}
                  aria-label={`${formatDateLong(d)}${ok ? "" : ", unavailable"}`}
                  className={`aspect-square min-h-11 text-sm tabular-nums transition-colors ${sel ? "bg-ink text-cream" : ok ? "border border-line bg-paper hover:border-ink" : "text-muted/40 line-through decoration-transparent"}`}>
                  {Number(d.slice(8))}
                </button>
              );
            })}
          </div>
          {available.size === 0 && <p className="mt-4 text-sm text-muted">No openings in the next few weeks. Please call the shop.</p>}
        </div>
      )}
      {!month && !loadError && <p className="mt-6 text-sm text-muted">Loading availability…</p>}

      {date && (
        <div className="mt-8">
          <h3 className="font-display text-xl">{formatDateLong(date)}</h3>
          {slots === null ? <p className="mt-3 text-sm text-muted">Loading times…</p> : slots.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No times left on this day. Please choose another date.</p>
          ) : (
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {slots.map((t) => (
                <button key={t} type="button" onClick={() => props.onTime(t)} aria-pressed={t === time}
                  className={`min-h-11 border text-sm tabular-nums transition-colors ${t === time ? "border-ink bg-ink text-cream" : "border-line bg-paper hover:border-ink"}`}>
                  {formatTime12(t)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-8 flex items-center gap-6">
        <button type="button" className="btn btn-primary" disabled={!date || !time} onClick={props.onNext}>Continue</button>
        <button type="button" onClick={props.onBack} className="link-u text-sm">Back</button>
      </div>
    </section>
  );
}

function Confirmation({ r, headingRef }: { r: Extract<BookingActionResult, { ok: true }>["booking"]; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  return (
    <section className="mt-10">
      <h2 ref={headingRef} tabIndex={-1} className="font-display text-4xl outline-none">You&apos;re booked in, {r.name.split(" ")[0]}.</h2>
      <p className="mt-3 text-muted">
        {r.status === "pending" ? "Your request is saved. The shop will confirm it shortly." : "Your appointment is confirmed."}
      </p>
      <p className="mt-6 text-sm text-muted">Appointment ID</p>
      <p className="font-display text-4xl tracking-wider">{r.displayCode}</p>
      <dl className="mt-8 border-t border-line text-[.95rem]">
        {[["Service", r.service], ["Barber", r.barber], ["Date", formatDateLong(r.date)], ["Time", formatTime12(r.startTime)], ["Price", formatPrice(r.priceCents)]].map(([k, v]) => (
          <div key={k} className="grid grid-cols-[7rem_1fr] gap-4 border-b border-line py-3"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      <p className="mt-6 text-sm text-muted">
        {r.emailSent
          ? `A confirmation was emailed to ${r.email}. Please use the link in it to confirm your address.`
          : "Save your appointment ID. To change or cancel, contact the shop and quote it."}
      </p>
      <Link href="/" className="btn btn-ghost mt-8">Back to home</Link>
    </section>
  );
}
