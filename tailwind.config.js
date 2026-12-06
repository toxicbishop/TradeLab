/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Newsreader"', 'Georgia', 'serif'],
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        'bg-main': 'var(--color-bg-main)',
        'bg-rail': 'var(--color-bg-rail)',
        surface: 'var(--color-surface)',
        'surface-hover': 'var(--color-surface-hover)',
        'surface-raised': 'var(--color-surface-raised)',
        border: 'var(--color-border)',
        main: 'var(--color-main)',
        secondary: 'var(--color-secondary)',
        muted: 'var(--color-muted)',
        'brand-primary': 'var(--color-brand-primary)',
        'cta-bg': 'var(--color-cta-bg)',
        'cta-text': 'var(--color-cta-text)',
        positive: 'var(--color-positive)',
        negative: 'var(--color-negative)',
        'alert-accent': 'var(--color-alert-accent)',
        'alert-dark': 'var(--color-alert-dark)',
        'alert-light': 'var(--color-alert-light)',
        'alert-danger': 'var(--color-alert-danger)',
      },
    },
  },
  plugins: [],
};
