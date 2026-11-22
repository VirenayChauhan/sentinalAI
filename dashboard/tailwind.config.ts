import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        night: "#0b0b09",
        coal: "#131310",
        raised: "#191913",
        line: "#2b2921",
        bone: {
          DEFAULT: "#ede7d8",
          dim: "#b7af9c",
          faint: "#867f6d",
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
          DEFAULT: "#f2a93b",
          strong: "#ffbd5c",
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
