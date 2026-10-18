/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        // Palet dari logo: navy sebagai ink/primary, blue sebagai accent.
        brand: {
          50: '#EEF5FF',
          100: '#DCEBFF',
          500: '#2790FC',
          600: '#1565D8',
          700: '#0F52B5',
          900: '#092055',
        },
        // Netral dingin bernuansa navy menggantikan slate bawaan Tailwind.
        slate: {
          50: '#F6F8FC',
          100: '#EDF1F7',
          200: '#E0E6EF',
          300: '#CAD3E1',
          400: '#7A869C',
          500: '#5B677D',
          600: '#465169',
          700: '#2F3A52',
          800: '#142A63',
          900: '#092055',
        },
        // Aksen kecil saja: dot, swatch, penanda prioritas.
        accent: {
          green: '#48CD96',
          orange: '#FCAB3E',
        },
      },
      boxShadow: {
        card: 'none',
        'card-hover': 'none',
        modal: '0 24px 48px -12px rgb(15 23 42 / 0.30)',
        pop: '0 12px 24px -6px rgb(15 23 42 / 0.18)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'fade-out': {
          from: { opacity: '1' },
          to: { opacity: '0' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'translateY(10px) scale(0.97)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'scale-out': {
          from: { opacity: '1', transform: 'translateY(0) scale(1)' },
          to: { opacity: '0', transform: 'translateY(6px) scale(0.98)' },
        },
        'fade-in-up': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in': {
          from: { opacity: '0', transform: 'translateY(-6px) scale(0.97)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 160ms ease-out',
        'fade-out': 'fade-out 140ms ease-in forwards',
        'scale-in': 'scale-in 200ms cubic-bezier(0.16, 1, 0.3, 1)',
        'scale-out': 'scale-out 140ms ease-in forwards',
        'fade-in-up': 'fade-in-up 320ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'slide-in': 'slide-in 160ms cubic-bezier(0.16, 1, 0.3, 1)',
      },
      transitionTimingFunction: {
        smooth: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
}
