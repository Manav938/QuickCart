import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    path.join(__dirname, 'index.html'),
    path.join(__dirname, 'src/**/*.{js,jsx}'),
  ],
  theme: {
    extend: {
      colors: {
        forest: '#283C2C',
        paper: '#F3EFE5',
        sage: '#7D805C',
        terracotta: '#C76A4A',
        card: '#FFFEFA',
        ink: '#252923',
        muted: '#77766D',
        line: '#DDD8CC',
      },
      fontFamily: {
        serif: ['"DM Serif Display"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px rgba(37, 41, 35, 0.06)',
      },
    },
  },
  plugins: [],
};
