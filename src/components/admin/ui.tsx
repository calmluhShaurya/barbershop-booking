import { formatDateShort, formatTime12, trimTime } from "@/lib/time";

export const STATUS_LABEL: Record<string, string> = {
  pending: "Pending", confirmed: "Confirmed", completed: "Completed", cancelled: "Cancelled", no_show: "No-show",
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={`status status-${status}`}>{STATUS_LABEL[status] ?? status}</span>;
}

export function Flash({ msg, err }: { msg?: string; err?: string }) {
  if (!msg && !err) return null;
  return (
    <p role={err ? "alert" : "status"} className={`mb-6 border-l-2 px-4 py-3 text-sm ${err ? "border-bad bg-bad/5 text-bad" : "border-ok bg-ok/5 text-ok"}`}>{err ?? msg}</p>
  );
}

export function PageHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <h1 className="font-display text-3xl md:text-4xl">{title}</h1>
      {children}
    </div>
  );
}

export const when = (date: string, start: string) => `${formatDateShort(date)}, ${formatTime12(trimTime(start))}`;
