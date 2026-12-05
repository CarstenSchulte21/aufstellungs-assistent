// One authored icon set: 24 px grid, 1.75 stroke, round joins. Decorative by
// default (aria-hidden); pass `label` when the icon stands alone.
const PATHS = {
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  x: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  // unsure: a wave, not a question mark, so it differs from "asked"
  wave: <path d="M3.5 13.5c2.2-4.5 4.6-4.5 6.5-1.5s4.3 3 6.5-1.5c1-2 2.3-2.4 4-1.2" />,
  dots: (
    <>
      <circle cx="6" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.25" fill="currentColor" stroke="none" />
    </>
  ),
  circle: <circle cx="12" cy="12" r="6.5" />,
  blocked: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M6.8 17.2L17.2 6.8" />
    </>
  ),
  minus: <path d="M7 12h10" />,
  pause: <path d="M9 7v10M15 7v10" />,
  home: <path d="M4 11.5L12 5l8 6.5M6.5 10v9h11v-9M10 19v-5h4v5" />,
  away: <path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5" />,
  overview: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  plan: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M8.5 15l2.5 2.5 4.5-4.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  list: <path d="M9 7h11M9 12h11M9 17h11M4.5 7h.5M4.5 12h.5M4.5 17h.5" />,
  grid: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <path d="M4 10h16M4 14.5h16M10 5v14M15 5v14" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="9" r="3.25" />
      <path d="M3 19.5c.6-3.3 3-5 6-5s5.4 1.7 6 5M16 6.2a3.2 3.2 0 010 5.8M17.5 14.8c2 .6 3.2 2.2 3.6 4.7" />
    </>
  ),
  settings: (
    <>
      <path d="M5 7h7M16 7h3M5 12h3M12 12h7M5 17h9M18 17h1" />
      <circle cx="14" cy="7" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="16" cy="17" r="2" />
    </>
  ),
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  "chevron-left": <path d="M14.5 6l-6 6 6 6" />,
  "chevron-right": <path d="M9.5 6l6 6-6 6" />,
  "chevron-down": <path d="M6 9.5l6 6 6-6" />,
  alert: (
    <>
      <path d="M12 4.5l8.5 14.5h-17z" />
      <path d="M12 10v4.5M12 17v.2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 11v5.5M12 7.8v.2" />
    </>
  ),
  lock: (
    <>
      <rect x="5.5" y="10.5" width="13" height="9.5" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5" />
    </>
  ),
  comment: <path d="M5 6.5h14v10h-8l-4 3.5v-3.5H5z" />,
  pin: (
    <>
      <path d="M12 20.5s6-5.6 6-10.3a6 6 0 10-12 0c0 4.7 6 10.3 6 10.3z" />
      <circle cx="12" cy="10" r="2.2" />
    </>
  ),
  news: (
    <>
      <path d="M4.5 10v4h3l7 4.5v-13l-7 4.5z" />
      <path d="M17.5 9.5a3.5 3.5 0 010 5" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15.5" r="3.5" />
      <path d="M10.6 13L19 4.5M15.5 8l2.5 2.5" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M9.7 9.7a2.4 2.4 0 114 1.8c-.9.7-1.7 1.2-1.7 2.3M12 16.8v.2" />
    </>
  ),
  logout: <path d="M10 5H5.5v14H10M14.5 8l4 4-4 4M9.5 12h9" />,
  send: <path d="M4.5 11.5L19.5 5l-5 15-3-6.5z" />,
  link: (
    <path d="M10 13.5a3.5 3.5 0 005 0l3-3a3.5 3.5 0 00-5-5l-1 1M14 10.5a3.5 3.5 0 00-5 0l-3 3a3.5 3.5 0 005 5l1-1" />
  ),
  rules: (
    <>
      <path d="M6 4.5h9l3.5 3.5v11.5H6z" />
      <path d="M9 11h6.5M9 14.5h6.5M14.5 4.5V8.5H18" />
    </>
  ),
  tally: <path d="M6 5v14M10 5v14M14 5v14M18 5v14M3.5 16L20.5 8" />,
  chart: <path d="M4.5 19.5h15M7.5 16v-5M12 16V6.5M16.5 16v-8" />,
  moved: <path d="M5 12a7 7 0 0112-4.9L19 9M19 5v4h-4M19 12a7 7 0 01-12 4.9L5 15M5 19v-4h4" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  // brand mark: a paddle with the ball
  paddle: (
    <>
      <circle cx="13.5" cy="9" r="7" fill="currentColor" stroke="none" />
      <path d="M8.6 13.9l-3.4 3.4" strokeWidth={4.4} />
      <circle cx="19" cy="19.5" r="2.1" fill="currentColor" stroke="none" />
    </>
  ),
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({
  name,
  size = 20,
  label,
  className,
}: {
  name: IconName;
  size?: number;
  label?: string;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`flex-none ${className ?? ""}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {PATHS[name]}
    </svg>
  );
}
