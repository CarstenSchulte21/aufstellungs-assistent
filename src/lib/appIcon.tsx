import { ImageResponse } from "next/og";

// Table-tennis paddle on the primary colour, drawn in code so no image assets are needed.
// Full-bleed background with the motif inside the centre 60%, so it also works as a maskable icon.
export function appIcon(size: number) {
  const u = size / 100;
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
        <div style={{ position: "relative", width: 60 * u, height: 60 * u, display: "flex" }}>
          {/* handle */}
          <div
            style={{
              position: "absolute",
              left: 33 * u,
              top: 30 * u,
              width: 9 * u,
              height: 30 * u,
              borderRadius: 3 * u,
              background: "#c8955a",
              transform: "rotate(-45deg)",
            }}
          />
          {/* blade */}
          <div
            style={{
              position: "absolute",
              left: 4 * u,
              top: 4 * u,
              width: 38 * u,
              height: 38 * u,
              borderRadius: "50%",
              background: "#e23b3b",
            }}
          />
          {/* ball */}
          <div
            style={{
              position: "absolute",
              left: 44 * u,
              top: 2 * u,
              width: 13 * u,
              height: 13 * u,
              borderRadius: "50%",
              background: "#ffffff",
            }}
          />
        </div>
      </div>
    ),
    { width: size, height: size }
  );
}
