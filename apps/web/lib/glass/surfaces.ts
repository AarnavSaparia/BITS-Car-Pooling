/**
 * A tiny registry of glass panels.
 *
 * Panels register themselves (element + corner radius); the single WebGL canvas
 * reads their rects every frame and refracts the background inside them. Nothing
 * here touches React state — a re-render per scroll would be absurd.
 */

export interface GlassSurface {
  element: HTMLElement;
  radius: number;
}

/** The shader loops over a fixed-size uniform array, so the registry is capped. */
export const MAX_SURFACES = 12;

const surfaces = new Set<GlassSurface>();

export function registerGlassSurface(element: HTMLElement, radius: number): () => void {
  const surface: GlassSurface = { element, radius };
  surfaces.add(surface);
  return () => {
    surfaces.delete(surface);
  };
}

export function listGlassSurfaces(): GlassSurface[] {
  return Array.from(surfaces);
}
