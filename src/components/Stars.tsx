export function Stars({ rating, size = 16 }: { rating: number; size?: number }) {
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="inline-flex gap-0.5 text-tan-deep">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} width={size} height={size} viewBox="0 0 20 20" aria-hidden fill={n <= Math.round(rating) ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.2">
          <path d="M10 1.8l2.4 5.2 5.6.6-4.2 3.8 1.2 5.5L10 14l-5 2.9 1.2-5.5L2 7.6l5.6-.6z" />
        </svg>
      ))}
    </span>
  );
}
