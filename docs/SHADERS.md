# The glass engine

No `backdrop-filter`. No `blur()` on the glass. The refraction is computed in a
fragment shader against the same scene that is drawn behind the panel, so what
you see inside a card is a genuinely displaced, magnified, colour-split copy of
the background — not a frosted rectangle.

## One canvas for everything

```
<AmbientBackdrop />            fixed, -z-10
└── <GlassCanvas />            ONE WebGL context, ONE draw call
    ├── environment(uv, t)     the whole background, procedural
    └── for each panel:        sample environment() at a bent coordinate
```

`GlassCanvas` paints the background and every glass panel in a single pass. That
has three consequences worth knowing:

- **Cost is flat.** A panel is 8 floats in a uniform array, not a context. The
  shader loops over up to 12 registered rects; the 13th card on a page simply
  falls back to the flat tint instead of breaking.
- **The seam is invisible.** The card samples the *same* `environment()` at the
  same `uTime`, so the image continues across the bevel exactly as it should.
- **The DOM stays native.** The canvas is behind everything, so text is real
  text: selectable, searchable, accessible, unaffected by the shader.

Panels register themselves with `lib/glass/surfaces.ts` (element + corner
radius). The canvas re-reads their `getBoundingClientRect()` each frame.

## What the fragment shader does

1. **`environment(uv, t)`** — ink gradient, diagonal folds (two frequencies), an
   azure key light behind the centre, a second light low right, a cool pool
   bottom left, vignette, 1/255 dither. The folds exist for one reason: without
   structure behind the glass there is nothing to bend, and refraction becomes
   invisible.
2. **SDF** — `sdRoundedBox` gives the distance to the panel's rounded rect, so
   the bevel follows the real corner radius.
3. **Normal** — analytic (`sdNormal`), not `dFdx`. The derivative version is
   quantised to 2×2 blocks and jumps at the 45° corner bisector, which produced a
   hard bright wedge in every bottom-right corner. The closed form rotates
   smoothly around the arc.
4. **Refraction** — the sample point is pushed outward along the normal by
   `26 · rim^1.6 + 2` px, then pulled toward the panel centre by 4.2% (that is
   the magnification), then converted back to UV.
5. **Dispersion** — R, G and B sample at three different offsets along the same
   normal (`±(9.5 · rim + 1.2)` px), so the bevel splits into a chromatic fringe.
6. **Body** — 18% mixed toward ink, 6% darker. Enough for white type at 14px to
   sit comfortably on the brightest fold.
7. **Rim + specular** — a fresnel term from the normal, a pointer-driven
   specular capped at 0.32, and an accent bloom on the bevel.

## Numbers worth touching

| Constant | Where | Effect |
|---|---|---|
| `bendPx = 26.0 * pow(rim, 1.6) + 2.0` | `optics.ts` | How far the background shifts at the edge |
| `* 0.958` | `optics.ts` | Magnification (lower = stronger) |
| `disp = (9.5 * rim + 1.2)` | `optics.ts` | Width of the chromatic fringe |
| `mix(refracted, ink, 0.18)` | `optics.ts` | Body tint; raise it for more contrast, lower it for a clearer lens |
| `MAX_SURFACES = 12` | `surfaces.ts` | Uniform array size |

## Motion

- `uTime` drifts the folds, so a still page still has life.
- `uPointer` (smoothed, never 1:1) steers the specular across the bevel.
- Panel rects are re-read every frame, so entrance springs, hover lifts and the
  nav lens glide are all followed without a re-render.

## Mobile

`apps/mobile/components/glass/RefractiveGlass.tsx` runs the same optics in SkSL
on a per-component `RuntimeEffect` (Skia cannot share one surface the way the web
canvas does). It keeps the SDF, the fresnel rim and the dispersion, and it
samples the *tint*, not the scene — Skia has no access to the pixels behind a
view, so the native version cannot bend the background the way the web one does.
That difference is real and is called out in the README.

## Adding a surface

```tsx
import { RefractiveGlassCard } from '@/components/glass/RefractiveGlassCard';

<RefractiveGlassCard radius={24} className="p-5">…</RefractiveGlassCard>
```

That is all: the card registers itself and the shader starts refracting inside
it on the next frame.
