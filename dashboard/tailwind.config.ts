import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        night: "rgb(var(--night) / <alpha-value>)",
        coal: "rgb(var(--coal) / <alpha-value>)",
        raised: "rgb(var(--raised) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        bone: {
          DEFAULT: "rgb(var(--bone) / <alpha-value>)",
          dim: "rgb(var(--bone-dim) / <alpha-value>)",
          faint: "rgb(var(--bone-faint) / <alpha-value>)",
        },
        paper: {
          DEFAULT: "#ece4d3",
          deep: "#dfd5bf",
        },
        ink: {
          DEFAULT: "#181610",
          dim: "#57503f",
        },
        brand: {
          DEFAULT: "rgb(var(--brand) / <alpha-value>)",
          strong: "rgb(var(--brand-strong) / <alpha-value>)",
        },
        emerald: {
          300: "rgb(var(--ok-soft) / <alpha-value>)",
          400: "rgb(var(--ok) / <alpha-value>)",
          500: "rgb(var(--ok-deep) / <alpha-value>)",
        },
        rose: {
          200: "rgb(var(--bad-pale) / <alpha-value>)",
          300: "rgb(var(--bad-soft) / <alpha-value>)",
          400: "rgb(var(--bad) / <alpha-value>)",
          500: "rgb(var(--bad-deep) / <alpha-value>)",
        },
        sky: {
          100: "rgb(var(--sky-pale) / <alpha-value>)",
          300: "rgb(var(--sky-soft) / <alpha-value>)",
          400: "rgb(var(--sky) / <alpha-value>)",
          500: "rgb(var(--sky-deep) / <alpha-value>)",
        },
        amber: {
          300: "rgb(var(--warn-soft) / <alpha-value>)",
          400: "rgb(var(--warn) / <alpha-value>)",
        },
        orange: {
          300: "rgb(var(--hot-soft) / <alpha-value>)",
          400: "rgb(var(--hot) / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-display)", "Georgia", "Times New Roman", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "Cascadia Mono", "Menlo", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
