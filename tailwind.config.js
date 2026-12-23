/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        neonGreen: '#00E676',
        neonAmber: '#FFC400',
        neonRed: '#FF1744',
        neonCyan: '#00E5FF',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      animation: {
        'pulse-fast': 'pulse 0.7s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'shake-ui': 'shakeUi 0.25s ease-in-out infinite',
        'crack-flash': 'crackFlash 0.18s ease-out',
        'beacon-breathe': 'beaconBreathe 1.4s ease-in-out infinite',
      },
      keyframes: {
        shakeUi: {
          '0%, 100%': { transform: 'translate3d(0,0,0)' },
          '25%': { transform: 'translate3d(-3px, 2px, 0)' },
          '50%': { transform: 'translate3d(3px, -2px, 0)' },
          '75%': { transform: 'translate3d(-2px, -2px, 0)' },
        },
        crackFlash: {
          '0%': { opacity: '1' },
          '100%': { opacity: '0.65' },
        },
        beaconBreathe: {
          '0%, 100%': { boxShadow: 'inset 0 0 40px rgba(0, 230, 118, 0.35), 0 0 24px rgba(0, 230, 118, 0.2)' },
          '50%': { boxShadow: 'inset 0 0 90px rgba(0, 230, 118, 0.65), 0 0 44px rgba(0, 230, 118, 0.4)' },
        },
      },
    },
  },
  plugins: [],
};
