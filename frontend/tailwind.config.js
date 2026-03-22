/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      colors: {
        brand: {
          50:  '#eefff7',
          100: '#d7ffee',
          200: '#b2ffdd',
          300: '#76ffc0',
          400: '#33f59b',
          500: '#0adc7a',
          600: '#00b860',
          700: '#009150',
          800: '#047141',
          900: '#065c37',
          950: '#01341e',
        },
        dark: {
          950: '#03060d',
          900: '#060c18',
          850: '#080f1e',
          800: '#0c1528',
          750: '#101c33',
          700: '#162342',
          600: '#1e3152',
        },
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'hero-gradient': 'linear-gradient(135deg, #03060d 0%, #060c18 40%, #0a1a2e 100%)',
        'card-gradient': 'linear-gradient(135deg, rgba(10,220,122,0.05) 0%, rgba(30,49,82,0.3) 100%)',
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'slide-in-right': 'slideInRight 0.4s ease-out',
        'pulse-slow': 'pulse 3s ease-in-out infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'count-up': 'countUp 1s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideInRight: {
          '0%': { transform: 'translateX(20px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        glow: {
          '0%': { boxShadow: '0 0 5px rgba(10,220,122,0.2)' },
          '100%': { boxShadow: '0 0 25px rgba(10,220,122,0.6), 0 0 50px rgba(10,220,122,0.2)' },
        },
      },
      boxShadow: {
        'brand': '0 0 30px rgba(10,220,122,0.15)',
        'brand-lg': '0 0 60px rgba(10,220,122,0.2)',
        'card': '0 4px 24px rgba(0,0,0,0.4)',
        'card-hover': '0 8px 48px rgba(0,0,0,0.6)',
      },
      borderColor: {
        'brand-dim': 'rgba(10,220,122,0.2)',
        'brand-mid': 'rgba(10,220,122,0.4)',
      },
    },
  },
  plugins: [],
}
