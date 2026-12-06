/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#0F172A',
        campus: '#1E3A8A',
        sky: '#0284C7',
        paper: '#F8FAFC'
      },
      boxShadow: {
        panel: '0 20px 60px rgba(15, 23, 42, .12)'
      }
    }
  },
  plugins: []
};
