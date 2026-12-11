/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        base: {
          950: "#100D0B",
          900: "#161210",
          850: "#1D1815",
          800: "#251F1B",
          700: "#332B25",
        },
        accent: {
          400: "#FF8A5C",
          500: "#FF6B35",
          600: "#F04E17",
        },
        ink: {
          DEFAULT: "#F5EFE8",
          dim: "#C9BFB4",
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', "system-ui", "sans-serif"],
        sans: ['"Inter"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
