/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      // Colours are CSS variables (channels) so a dashboard can re-theme itself with a wrapper class (see
      // `.admin-theme` in index.css). The defaults in :root are the original hex values, so nothing changes elsewhere.
      colors: {
        cream: "rgb(var(--c-cream) / <alpha-value>)",
        offwhite: "rgb(var(--c-offwhite) / <alpha-value>)",
        sage: {
          50: "rgb(var(--c-sage-50) / <alpha-value>)",
          100: "rgb(var(--c-sage-100) / <alpha-value>)",
          200: "rgb(var(--c-sage-200) / <alpha-value>)",
          300: "rgb(var(--c-sage-300) / <alpha-value>)",
          400: "rgb(var(--c-sage-400) / <alpha-value>)",
          500: "rgb(var(--c-sage-500) / <alpha-value>)",
          600: "rgb(var(--c-sage-600) / <alpha-value>)",
          700: "rgb(var(--c-sage-700) / <alpha-value>)",
        },
        earth: {
          400: "rgb(var(--c-earth-400) / <alpha-value>)",
          500: "rgb(var(--c-earth-500) / <alpha-value>)",
          600: "rgb(var(--c-earth-600) / <alpha-value>)",
          700: "rgb(var(--c-earth-700) / <alpha-value>)",
        },
        gold: {
          300: "rgb(var(--c-gold-300) / <alpha-value>)",
          400: "rgb(var(--c-gold-400) / <alpha-value>)",
          500: "rgb(var(--c-gold-500) / <alpha-value>)",
        },
        teal: {
          800: "rgb(var(--c-teal-800) / <alpha-value>)",
          900: "rgb(var(--c-teal-900) / <alpha-value>)",
        },
      },
      fontFamily: {
        serif: ["'Cormorant Garamond'", "Georgia", "serif"],
        sans: ["'Poppins'", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 10px 40px -12px rgb(var(--c-shadow) / 0.18)",
        card: "0 6px 24px -8px rgb(var(--c-shadow) / 0.15)",
      },
      borderRadius: {
        xl2: "1.5rem",
      },
    },
  },
  plugins: [],
};
