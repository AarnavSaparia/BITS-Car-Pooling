/**
 * Step 1 — Design tokens.
 *
 * Single source of truth for both surfaces. `apps/web/tailwind.config.ts` and
 * `apps/mobile/tailwind.config.js` both import `palette` from here, so a colour
 * changed once changes everywhere.
 *
 * Theme: ink + azure. Deep ink base, cool azure light, one accent for actions.
 * The old graphite/sunshine keys are kept as aliases so existing class names
 * (`bg-graphite`, `text-sunshine`) pick up the new values with no churn.
 */

const INK = '#070A12';
const INK_RAISED = '#0C111C';
const CLOUD = '#EDF1F7';
const AZURE = '#5B8CFF';

export const palette = {
  /** Base canvas. */
  ink: INK,
  inkRaised: INK_RAISED,
  /** Primary text. */
  cloud: CLOUD,
  /** Primary accent, active states, CTAs. */
  azure: AZURE,
  azureDeep: '#2F5BFF',
  azureSoft: 'rgba(91, 140, 255, 0.16)',

  /** Alias: same value as `ink`, so `bg-graphite` keeps working. */
  graphite: INK,
  /** Alias: same value as `azure`, so `text-sunshine` keeps working. */
  sunshine: AZURE,

  /** Surfaces. Glass itself is drawn in WebGL; these are for DOM chrome. */
  charcoalGlass: 'rgba(9, 13, 22, 0.72)',
  rim: 'rgba(237, 241, 247, 0.14)',
  rimAccent: 'rgba(91, 140, 255, 0.45)',

  /** Ambient light, drawn by the environment shader. */
  orbWarm: 'rgba(91, 140, 255, 0.22)',
  orbCool: 'rgba(120, 200, 255, 0.16)',
  orbMint: 'rgba(79, 209, 165, 0.12)',

  success: '#4FD1A5',
  warning: '#F5B95B',
  danger: '#FF8A8A',
} as const;

/** Same colours as normalised [r, g, b] floats, ready to feed a shader uniform. */
export const paletteRGB = {
  ink: [0.0275, 0.0392, 0.0706] as const,
  cloud: [0.9294, 0.9451, 0.9686] as const,
  azure: [0.3569, 0.549, 1.0] as const,
};

export const radius = {
  sm: 12,
  md: 20,
  lg: 28,
  xl: 36,
  pill: 999,
} as const;

/** Glass tokens. The refraction itself lives in `apps/web/lib/glass`. */
export const glass = {
  /** Backdrop blur in CSS px — kept for the mobile fallback only. */
  blur: { soft: 10, regular: 16, heavy: 24 },
  /** 0–1 multiplier on the rim + dispersion pass. */
  intensity: { soft: 0.55, regular: 0.8, heavy: 1 },
  /** Corner radius in CSS px handed to the SDF inside the fragment shader. */
  radius: radius.lg,
  /** Width of the refracting bevel, in CSS px. */
  rimWidth: 54,
} as const;

/**
 * Spring presets. Web passes these to Framer Motion, mobile passes the same
 * numbers to Reanimated's `withSpring`, so the lens glides identically.
 */
export const spring = {
  lens: { stiffness: 420, damping: 34, mass: 0.7 },
  press: { stiffness: 600, damping: 30, mass: 0.5 },
  tilt: { stiffness: 120, damping: 18, mass: 0.6 },
} as const;

export const typography = {
  display: { size: 40, lineHeight: 44, weight: '700' },
  title: { size: 24, lineHeight: 30, weight: '650' },
  body: { size: 15, lineHeight: 22, weight: '450' },
  label: { size: 11, lineHeight: 14, weight: '600' },
} as const;

export type PaletteKey = keyof typeof palette;
export type SurfaceTier = keyof typeof glass.intensity;
