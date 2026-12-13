const { palette } = require('../../packages/shared/src/theme');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    '../../packages/shared/src/**/*.{ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        graphite: palette.graphite,
        cloud: palette.cloud,
        sunshine: palette.sunshine,
        rim: palette.rim,
        'rim-accent': palette.rimAccent,
        success: palette.success,
        warning: palette.warning,
        danger: palette.danger,
      },
    },
  },
  plugins: [],
};
