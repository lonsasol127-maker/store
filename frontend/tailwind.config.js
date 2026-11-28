/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sky2: '#F472B6',
        hot: '#BE185D',
        surface: 'var(--surface)',
        ink: 'var(--ink)',
        maroon: '#2A0A52',
        violet: '#D13095',
        mint: '#FDF2F8',
        orange: '#D13095',
        muted: 'var(--text-muted)',
        secondary: 'var(--text-secondary)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};