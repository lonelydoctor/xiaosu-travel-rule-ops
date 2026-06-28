import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#102033",
        mist: "#f7fbff",
        glass: "rgba(255,255,255,0.72)",
        line: "#dbe7f3",
        risk: {
          low: "#16a34a",
          medium: "#d97706",
          high: "#ea580c",
          critical: "#dc2626",
          unknown: "#71717a"
        }
      },
      boxShadow: {
        glass: "0 18px 60px rgba(36, 72, 112, 0.14)"
      }
    }
  },
  plugins: []
};

export default config;
