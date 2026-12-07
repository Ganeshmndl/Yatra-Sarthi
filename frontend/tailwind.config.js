/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eff6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
          500: "#2563EB",
          600: "#2563eb",
          700: "#1d4ed8",
          950: "#172554",
        },
        ink: "#111827",
        muted: "#64748B",
        page: "#F8FAFC",
        line: "#E5E7EB",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 20px 45px -20px rgba(15, 23, 42, 0.18)",
        card: "0 12px 30px -16px rgba(37, 99, 235, 0.18)",
      },
    },
  },
  plugins: [],
};
