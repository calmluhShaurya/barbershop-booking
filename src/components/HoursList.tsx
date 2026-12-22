import type { BusinessHour } from "@/db/schema";
import { DAY_NAMES, formatTime12, trimTime } from "@/lib/time";

// Monday-first display order
const ORDER = [1, 2, 3, 4, 5, 6, 0];

export function HoursList({ hours, className = "" }: { hours: BusinessHour[]; className?: string }) {
  const by = new Map(hours.map((h) => [h.dayOfWeek, h]));
  return (
    <dl className={`space-y-1.5 ${className}`}>
      {ORDER.map((d) => {
        const h = by.get(d);
        return (
          <div key={d} className="flex justify-between gap-6">
            <dt>{DAY_NAMES[d]}</dt>
            <dd className="tabular-nums opacity-80">
              {!h || h.isClosed ? "Closed" : `${formatTime12(trimTime(h.openingTime))} – ${formatTime12(trimTime(h.closingTime))}`}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
