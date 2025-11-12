/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: 'var(--accent-DEFAULT)',
        'accent-light': 'var(--accent-light)',
        'accent-dark': 'var(--accent-dark)',
        player: 'var(--player-color)',
        opponent: 'var(--opponent-color)',
        warning: 'var(--warning-color)',
        danger: 'var(--danger-color)',
        'surface-light': 'var(--surface-light)',
        'surface-medium': 'var(--surface-medium)',
        'surface-dark': 'var(--surface-dark)',
      },
    },
  },
  plugins: [],
}

