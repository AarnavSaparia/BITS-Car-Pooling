import type { Config } from 'tailwindcss';
import { palette } from '../../packages/shared/src/theme';

/**
 * Step 1 — theme tokens.
 * Colours come from `packages/shared/src/theme.ts`, so the web build and the
 * native build can never drift apart.
 */
const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
    '../../packages/shared/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Theme: ink + azure. `graphite`/`sunshine` remain as aliases so older
        // class names keep resolving to the same (new) values.
        ink: palette.ink,
        'ink-raised': palette.inkRaised,
        azure: palette.azure,
        graphite: palette.graphite,
        cloud: palette.cloud,
        sunshine: palette.sunshine,
        rim: palette.rim,
        'rim-accent': palette.rimAccent,
        charcoal: 'rgba(9, 13, 22, 0.72)',
        success: palette.success,
        warning: palette.warning,
        danger: palette.danger,
      },
      fontFamily: {
        sans: [
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      borderRadius: {
        glass: '28px',
        xl2: '36px',
      },
      boxShadow: {
        glass: '0 24px 70px -34px rgba(0, 0, 0, 0.92)',
        'glass-lift': '0 34px 90px -36px rgba(0, 0, 0, 0.95)',
        lens: '0 10px 30px -10px rgba(91, 140, 255, 0.55)',
      },
      keyframes: {
        drift: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0) scale(1)' },
          '50%': { transform: 'translate3d(3%, -4%, 0) scale(1.08)' },
        },
        driftSlow: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0) scale(1.04)' },
          '50%': { transform: 'translate3d(-4%, 3%, 0) scale(0.96)' },
        },
      },
      animation: {
        drift: 'drift 22s ease-in-out infinite',
        'drift-slow': 'driftSlow 31s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
