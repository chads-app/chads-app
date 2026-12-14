import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        chads: {
          // Dark Dev Console tokens ($ chads dev)
          bg: "#0A0A0A",
          surface: "#161616",
          surfaceHover: "#1D1D1D",
          border: "#262626",
          borderStrong: "#383838",
          // Brand electric warm orange (unified with chads.mx landing)
          accent: "#FF5500",
          accentHover: "#E64D00",
          accentMuted: "rgba(255, 85, 0, 0.12)",
          text: "#F5F5F5",
          muted: "#A1A1AA",
          subtle: "#71717A",
        },
        polaris: {
          canvas: "#F8FAFC",
          sidebar: "#FFFFFF",
          surface: "#FFFFFF",
          surfaceHover: "#F8FAFC",
          border: "#E2E8F0",
          borderStrong: "#CBD5E1",
          ink: "#111111",
          muted: "#64748B",
          subtle: "#94A3B8",
          peachBg: "#FFF5F0",
          peachBorder: "#FFD6C2",
          infoBg: "#EFF6FF",
          infoBorder: "#BFDBFE",
          infoInk: "#1D4ED8",
          successBg: "#ECFDF3",
          successInk: "#027A48",
          warnBg: "#FFF7ED",
          warnInk: "#C2410C",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-lato)",
          "Lato",
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        lato: ["var(--font-lato)", "Lato", "sans-serif"],
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      boxShadow: {
        polaris:
          "0 8px 26px -14px rgba(15, 23, 42, 0.08), 0 1px 2px rgba(15, 23, 42, 0.04)",
        card: "0 12px 32px -16px rgba(15, 23, 42, 0.10), 0 1px 3px rgba(15, 23, 42, 0.05)",
        accent:
          "0 0 0 1px rgba(255, 85, 0, 0.35), 0 10px 28px -8px rgba(255, 85, 0, 0.35)",
      },
    },
  },
  plugins: [],
};

export default config;
