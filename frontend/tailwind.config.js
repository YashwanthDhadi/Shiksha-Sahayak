/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          '"Noto Sans"',
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "sans-serif",
        ],
      },
      colors: {
        saffron: {
          50: "#fff7ed",
          100: "#ffedd5",
          200: "#fed7aa",
          500: "#f97316",
          600: "#ea580c",
          700: "#c2410c",
        },
        gov: {
          50: "#eef2ff",
          100: "#e0e7ff",
          700: "#1e3a8a",
          800: "#1e2f6d",
          900: "#172554",
        },
      },
      keyframes: {
        autofillPulse: {
          "0%": {
            boxShadow: "0 0 0 0 rgba(16, 185, 129, 0.55)",
            backgroundColor: "#d1fae5",
          },
          "60%": {
            boxShadow: "0 0 0 6px rgba(16, 185, 129, 0)",
            backgroundColor: "#ecfdf5",
          },
          "100%": {
            boxShadow: "0 0 0 0 rgba(16, 185, 129, 0)",
            backgroundColor: "#f0fdf4",
          },
        },
      },
      animation: {
        "autofill-pulse": "autofillPulse 0.75s ease-out forwards",
      },
    },
  },
  plugins: [],
};
