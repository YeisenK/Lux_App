import type { Config } from 'tailwindcss';

const c = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: c('bg'),
        surface: c('surface'),
        sunken: c('sunken'),
        fg: c('fg'),
        muted: c('muted'),
        line: c('line'),
        accent: c('accent'),
        'accent-fg': c('accent-fg'),
        'accent-fill': c('accent-fill'),
        mark: c('mark'),
        danger: c('danger'),
        warn: c('warn'),
        raised: c('raised'),
        gold: c('gold'),
        'gold-soft': c('gold-soft'),
        ok: c('ok'),
        ink: c('ink'),
        'ink-fg': c('ink-fg'),
        lit: c('lit'),
        'lit-fg': c('lit-fg'),
        'lit-text': c('lit-text'),
        night: c('night'),
        'night-2': c('night-2'),
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      // Escala tipográfica cerrada (ver .h-page, .h-section… en globals.css y docs/DISENO.md).
      fontSize: {
        page: ['2rem', { lineHeight: '1.1', letterSpacing: '-0.015em', fontWeight: '600' }],
        section: ['1.25rem', { lineHeight: '1.2', letterSpacing: '-0.005em', fontWeight: '600' }],
        card: ['1.0625rem', { lineHeight: '1.25', fontWeight: '600' }],
        body: ['1rem', { lineHeight: '1.6' }],
        meta: ['0.8125rem', { lineHeight: '1.35' }],
        prayer: ['1.125rem', { lineHeight: '1.75' }],
      },
      // Sistema de anchos (docs/DISENO.md): `main` mide como máximo `6xl` (pantallas de listas y tarjetas, ancho de «página»);
      // `read` es el ancho de lectura y oración (~65–72 caracteres) y `form` el de formularios y ajustes.
      maxWidth: { reading: '65ch', read: '42rem', form: '36rem' },
      // Escala de radios (docs/DISENO.md): sm = etiquetas e insignias; md y lg = tarjetas, listas, botones y campos (14 px);
      // xl = hojas y piezas grandes; 2xl = buscadores y tarjetas protagonistas.
      borderRadius: { sm: '0.5rem', DEFAULT: '0.5rem', md: '0.875rem', lg: '0.875rem', xl: '1.125rem', '2xl': '1.375rem' },
      // Sombras: solo se ven en los temas claros (en los oscuros las variables valen `none`).
      boxShadow: { card: 'var(--shadow-card)', lift: 'var(--shadow-lift)', soft: 'var(--shadow-card)' },
      // Movimiento: los valores viven como variables CSS en globals.css (:root); aquí solo se exponen como utilidades.
      // Ver docs/DISENO.md, sección «Movimiento».
      transitionDuration: { press: 'var(--dur-press)', fast: 'var(--dur-fast)', base: 'var(--dur-base)', slow: 'var(--dur-slow)' },
      transitionTimingFunction: { out: 'var(--ease-out)', spring: 'var(--ease-spring)', 'in-out': 'var(--ease-in-out)' },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        'pop-in': { from: { opacity: '0', transform: 'scale(.94)' }, to: { opacity: '1', transform: 'scale(1)' } },
        'rise-in': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: {
        'fade-in': 'fade-in var(--dur-fast) var(--ease-out) backwards',
        'slide-up': 'slide-up var(--dur-sheet) var(--ease-spring) backwards',
        'pop-in': 'pop-in var(--dur-base) var(--ease-spring) backwards',
        'rise-in': 'rise-in var(--dur-slow) var(--ease-out) backwards',
      },
    },
  },
  plugins: [],
};
export default config;
