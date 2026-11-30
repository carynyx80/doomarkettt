import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#0A0A0B", 900: "#0A0A0B", 800: "#141217", 700: "#1C1A21", 600: "#26232D", 500: "#3A3642" },
        paper: { DEFAULT: "#FFFFFF", off: "#F7F6FB" },
        purple: { DEFAULT: "#7C3AED", light: "#A78BFA", dark: "#5B21B6", 50: "#F5F3FF", 100: "#EDE9FE" },
        up: "#22C55E",
        down: "#EF4444",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-ui)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        glow: "0 0 24px rgba(124,58,237,0.35)",
        "glow-lg": "0 0 60px rgba(124,58,237,0.45)",
      },
      letterSpacing: { tightest: "-0.06em" },
      keyframes: {
        marquee: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        shimmer: { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
      },
      animation: {
        marquee: "marquee 40s linear infinite",
        shimmer: "shimmer 2.4s linear infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
