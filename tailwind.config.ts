import type { Config } from "tailwindcss";

// Design tokens. The world is the scoreboard on the umpire's table:
// club-blue shell, deep navy board panels, a cool hall-tinted ground, and one
// warm "ball" orange for everything that is not settled yet.
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        // Club blue. `primary` stays as an alias for existing class names.
        primary: { DEFAULT: "#123c73", light: "#1e5299", dark: "#0c2a52" },
        club: {
          DEFAULT: "#123c73",
          deep: "#0c2a52",
          soft: "#e3ebf6",
          line: "#c5d3e6",
          // text on the blue shell, tinted from the hue rather than grey
          onshell: "#c9d9ee",
        },
        board: { DEFAULT: "#0e1f38", card: "#1b3157", dim: "#8fa3bf" },
        ground: "#eef2f7",
        surface: "#ffffff",
        sunken: "#e4eaf2",
        ink: { DEFAULT: "#14233a", 2: "#45556e", 3: "#5c6b82" },
        // `strong` outlines controls: 3:1 on white
        line: { DEFAULT: "#d5dde8", strong: "#8392a8" },
        // Answer states: fg on bg is AA; `solid` carries white text
        // (orange carries dark text, see `warm.on`).
        ja: { DEFAULT: "#0f6b3c", bg: "#dff3e6", line: "#a6d9b9", solid: "#15803d" },
        nein: { DEFAULT: "#a8201a", bg: "#fde5e2", line: "#f3b5ae", solid: "#c0271f" },
        warm: {
          DEFAULT: "#8a4a00",
          bg: "#ffeccc",
          line: "#f5c680",
          solid: "#f08a00",
          on: "#2b1700",
        },
        frage: { DEFAULT: "#1f4f8f", bg: "#e3ebf6", line: "#b3c7e3" },

        // Safety net: default palettes still used by screens that only inherit
        // the foundation land on the same hues as the tokens above.
        slate: {
          50: "#f4f7fa",
          100: "#e4eaf2",
          200: "#d5dde8",
          300: "#8392a8",
          400: "#66758c",
          500: "#5c6b82",
          600: "#45556e",
          700: "#2c3c55",
          800: "#14233a",
          900: "#0e1f38",
        },
        emerald: {
          50: "#edf9f1",
          100: "#dff3e6",
          200: "#a6d9b9",
          300: "#6fbf8e",
          400: "#2f9b5c",
          500: "#15803d",
          600: "#15803d",
          700: "#0f6b3c",
          800: "#0b5530",
          900: "#083f24",
        },
        rose: {
          50: "#fef1ef",
          100: "#fde5e2",
          200: "#f3b5ae",
          300: "#e88a80",
          400: "#d6483f",
          500: "#c0271f",
          600: "#a8201a",
          700: "#8f1a15",
          800: "#701410",
          900: "#520e0b",
        },
        amber: {
          50: "#fff6e5",
          100: "#ffeccc",
          200: "#f5c680",
          300: "#f5a83d",
          400: "#f08a00",
          500: "#c96f00",
          600: "#a35a00",
          700: "#8a4a00",
          800: "#6b3900",
          900: "#4a2700",
        },
        sky: {
          50: "#f0f5fb",
          100: "#e3ebf6",
          200: "#c5d3e6",
          300: "#b3c7e3",
          600: "#1e5299",
          700: "#1f4f8f",
          800: "#123c73",
          900: "#0c2a52",
        },
        blue: {
          50: "#e3ebf6",
          100: "#c9d9ee",
          200: "#c9d9ee",
          500: "#1e5299",
          700: "#1f4f8f",
          800: "#123c73",
        },
        violet: { 50: "#e3ebf6", 700: "#1f4f8f" },
      },
      fontFamily: {
        sans: [
          "var(--font-archivo)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
      },
      // Fixed rem scale, ratio about 1.15. 12 px is the floor.
      fontSize: {
        xs: ["0.75rem", { lineHeight: "1rem" }],
        sm: ["0.875rem", { lineHeight: "1.25rem" }],
        base: ["1rem", { lineHeight: "1.5rem" }],
        lg: ["1.125rem", { lineHeight: "1.625rem" }],
        xl: ["1.3125rem", { lineHeight: "1.75rem" }],
        "2xl": ["1.625rem", { lineHeight: "2rem" }],
        "3xl": ["2rem", { lineHeight: "2.25rem" }],
      },
      borderRadius: { card: "0.875rem" },
      boxShadow: {
        // Single ply: only overlays and fixed bars leave the page.
        overlay: "0 18px 40px -12px rgb(14 31 56 / 0.35), 0 2px 6px rgb(14 31 56 / 0.12)",
        bar: "0 -6px 18px -10px rgb(14 31 56 / 0.28)",
        raised: "0 1px 2px rgb(14 31 56 / 0.08)",
      },
      transitionTimingFunction: {
        DEFAULT: "cubic-bezier(0.16, 1, 0.3, 1)",
        out: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      transitionDuration: { DEFAULT: "160ms" },
    },
  },
  plugins: [],
};

export default config;
