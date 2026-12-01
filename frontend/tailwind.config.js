/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sky2: 'var(--sky)',
        hot: 'var(--hot)',
        surface: 'var(--surface)',
        ink: 'var(--ink)',
        maroon: 'var(--maroon)',
        violet: 'var(--violet)',
        mint: '#FAF6FD',
        orange: 'var(--orange)',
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
