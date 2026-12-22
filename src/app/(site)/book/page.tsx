import { BookingWizard } from "@/components/BookingWizard";
import { getActiveBarbers, getActiveServices } from "@/lib/queries";

export const metadata = { title: "Book an Appointment" };

export default async function BookPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const [services, barbers, sp] = await Promise.all([getActiveServices(), getActiveBarbers(), searchParams]);
  const preselect = Number(sp.service);
  return (
    <div className="mx-auto max-w-3xl px-5 py-12 md:py-20">
      <h1 className="font-display text-4xl md:text-5xl">Book an appointment</h1>
      <p className="mt-3 text-muted">No account needed. Takes about a minute.</p>
      <BookingWizard
        services={services.map((s) => ({ id: s.id, name: s.name, description: s.description, priceCents: s.priceCents, durationMinutes: s.durationMinutes }))}
        barbers={barbers.map((b) => ({ id: b.id, name: b.name, description: b.description }))}
        initialServiceId={services.some((s) => s.id === preselect) ? preselect : null}
      />
    </div>
  );
}
