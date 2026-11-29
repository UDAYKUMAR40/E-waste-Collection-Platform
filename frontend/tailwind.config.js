/** Tailwind config: the brand palette lives here so every page uses the same colours. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#063B32',   // dark forest green (navbar, sidebar)
        deep: '#064E3B',     // deep green (hover / active)
        brand: '#16A34A',    // primary green (buttons)
        mint: '#DCFCE7',     // light green (badges, highlights)
        canvas: '#F4F8F5',   // page background
        ink: '#17211D',      // main text
        muted: '#64748B',    // secondary text
      },
      fontFamily: { sans: ['"Public Sans"', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(6,59,50,.06), 0 1px 3px rgba(6,59,50,.05)' },
    },
  },
  plugins: [],
};
