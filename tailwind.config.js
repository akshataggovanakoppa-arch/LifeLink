/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        crimson: {
          DEFAULT: "#C0161F",
          dark: "#9E1019",
          soft: "rgb(var(--brand-soft-rgb) / <alpha-value>)",
          wave: "#F6DADA",
        },
        ink: "#1F2328",
        muted: "#6B7280",
        paper: "#F4FAF6",
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          '"Noto Sans"',
          '"Noto Sans Devanagari"',
          '"Noto Sans Bengali"',
          '"Noto Sans Kannada"',
          '"Noto Sans Tamil"',
          '"Noto Sans Telugu"',
          '"Noto Sans Malayalam"',
          '"Noto Sans Gujarati"',
          '"Noto Sans Gurmukhi"',
          '"Noto Sans Oriya"',
          '"Noto Sans Meetei Mayek"',
          '"Noto Sans Ol Chiki"',
          '"Noto Nastaliq Urdu"',
          '"Noto Sans Arabic"',
          "system-ui",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 6px 24px -10px rgba(31,35,40,0.12)",
        pill: "0 8px 18px -8px rgba(192,22,31,0.55)",
      },
      borderRadius: { card: "28px" },
    },
  },
  plugins: [],
};
