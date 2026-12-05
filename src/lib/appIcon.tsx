import { ImageResponse } from "next/og";

// Home-screen icon: the brand paddle (`paddle` in src/components/Icon.tsx), white on
// the club blue. Copied, not imported: next/og (Satori) can't render Icon's fragments.
// Mark sits in the centre 60%, so the full-bleed icon also works as maskable.
export function appIcon(size: number) {
  const mark = Math.round(size * 0.6);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#123c73",
        }}
      >
        <svg
          width={mark}
          height={mark}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#ffffff"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="13.5" cy="9" r="7" fill="#ffffff" stroke="none" />
          <path d="M8.6 13.9l-3.4 3.4" strokeWidth={4.4} />
          <circle cx="19" cy="19.5" r="2.1" fill="#ffffff" stroke="none" />
        </svg>
      </div>
    ),
    { width: size, height: size }
  );
}
