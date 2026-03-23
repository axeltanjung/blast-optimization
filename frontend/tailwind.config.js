/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        blast: {
          50: '#f0f7ff',
          100: '#e0effe',
          200: '#b9dffd',
          300: '#7cc5fc',
          400: '#36a9f8',
          500: '#0c8de9',
          600: '#006fc7',
          700: '#0159a2',
          800: '#064b85',
          900: '#0b3f6e',
          950: '#072849',
        },
        mine: {
          dark: '#1a1d23',
          darker: '#12141a',
          card: '#1e2128',
          border: '#2a2d35',
        },
      },
    },
  },
  plugins: [],
};
