/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'knuh': {
          'red': '#C41230',
          'dark': '#A00E28',
          'light': '#FFF5F5',
        }
      },
    },
  },
  plugins: [],
}
