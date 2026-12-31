/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        steel: {
          50: '#f0f7ff',
          100: '#e0efff',
          200: '#bae0fd',
          300: '#7cc6fb',
          400: '#36aaf5',
          500: '#0c8ee6',
          600: '#0070c4',
          700: '#015a9e',
          800: '#064c82',
          900: '#0b406c',
        },
      },
    },
  },
  plugins: [],
};
