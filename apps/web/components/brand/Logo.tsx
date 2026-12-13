/**
 * Brand lockups.
 *
 * Two marks, one system:
 *  - `C` — the app tile: azure squircle, ink B, one white node. Favicon, PWA,
 *    mobile icon, and every tiny placement.
 *  - `E` — the lockup: the same B, plus CARPOOL / BITS PILANI. Site headers and
 *    the footer.
 *
 * Drawn as inline SVG so they inherit the page's crispness at any DPI and cost
 * nothing extra to load.
 */

export function Mark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden
      className={className}
      style={{ display: 'block' }}
    >
      <rect x="10" y="10" width="80" height="80" rx="26" fill="#5B8CFF" />
      <path d="M38 28h13a10.5 10.5 0 0 1 0 21H38z" fill="#070A12" />
      <path d="M38 49h14.5a10.5 10.5 0 0 1 0 21H38z" fill="#070A12" />
      <circle cx="73" cy="30" r="4.6" fill="#EDF1F7" />
    </svg>
  );
}

/** Horizontal lockup for headers: mark, then CARPOOL over BITS PILANI. */
export function Logo({ size = 34 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <Mark size={size} />
      <span className="flex flex-col leading-none">
        <span className="text-[13px] font-bold tracking-[0.16em] text-cloud">CARPOOL</span>
        <span className="mt-[3px] text-[8px] font-semibold tracking-[0.22em] text-cloud/55">
          BITS PILANI
        </span>
      </span>
    </span>
  );
}

/** Stacked lockup for the footer and the landing hero. */
export function Lockup({ width = 168 }: { width?: number }) {
  return (
    <svg width={width} viewBox="0 0 120 120" aria-label="BITS Carpool" role="img">
      <g transform="translate(60 40)">
        <path d="M-14-18h9.5a9 9 0 0 1 0 18H-14z" fill="#EDF1F7" />
        <path d="M-14 0h10.5a9 9 0 0 1 0 18H-14z" fill="#EDF1F7" />
        <circle cx="14" cy="-9" r="5.2" fill="#5B8CFF" />
      </g>
      <text
        x="60"
        y="86"
        textAnchor="middle"
        fill="#EDF1F7"
        fontSize="12.5"
        fontWeight="700"
        letterSpacing="3.6"
        fontFamily="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
      >
        CARPOOL
      </text>
      <text
        x="60"
        y="100"
        textAnchor="middle"
        fill="#8CCDF9"
        fontSize="5.6"
        letterSpacing="3.4"
        fontFamily="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
      >
        BITS PILANI
      </text>
    </svg>
  );
}
