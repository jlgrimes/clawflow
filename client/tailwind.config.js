/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'claw-orange': '#FF6B35',
        'claw-blue': '#4A90E2',
        'claw-dark': '#2C3E50',
        'claw-light': '#ECF0F1'
      }
    },
  },
  plugins: [],
}