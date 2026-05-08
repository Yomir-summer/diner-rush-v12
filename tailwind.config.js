/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './App.tsx',
    './index.tsx',
    './components/**/*.{ts,tsx}',
    './*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        'splat-yellow': '#E6FF00',
        'splat-purple': '#603BFF',
        'splat-cyan': '#00E5FF',
        'splat-orange': '#FF6B00',
        'splat-dark': '#1A1A1A',
        'splat-ink': '#2D2D2D',
        'splat-bg': '#121212',
      },
    },
  },
  plugins: [],
};
