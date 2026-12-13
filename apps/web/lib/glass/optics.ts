/**
 * The optics, in one shader.
 *
 * Everything the eye reads as "glass" happens here, in WebGL, with no CSS blur
 * anywhere:
 *
 *  1. `environment()` paints the whole background procedurally — ink gradient,
 *     diagonal folds, two light pools, vignette, grain.
 *  2. For each registered panel, the same `environment()` is sampled at a
 *     *displaced* coordinate: pushed outward along the rounded-rect normal by an
 *     amount that grows toward the bevel, then pulled slightly toward the centre
 *     (magnification). That is real refraction — the background visibly bends.
 *  3. Red, green and blue sample at three slightly different displacements, so
 *     the bevel splits into a chromatic fringe.
 *  4. A fresnel rim, a pointer-driven specular and a body tint sit on top.
 *
 * Because the panel draws its own refracted copy of the background, and both use
 * the same function at the same `uTime`, the seam is invisible: the glass looks
 * like a lens sitting on the scene rather than a rectangle with a picture in it.
 */

export const glassVertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const glassFragmentShader = /* glsl */ `
  precision highp float;

  #define MAX_PANELS 12

  varying vec2 vUv;

  uniform vec2  uViewport;      // CSS px
  uniform vec2  uPointer;       // -1..1, smoothed
  uniform float uTime;          // seconds
  uniform int   uPanelCount;
  uniform vec4  uPanels[MAX_PANELS];   // x, y, w, h in CSS px (top-left origin)
  uniform float uRadii[MAX_PANELS];
  uniform vec3  uAccent;
  uniform vec3  uCloud;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  /* ---------------- the scene being refracted ---------------- */
  vec3 environment(vec2 uv, float t) {
    // Ink base, brighter toward the bottom so cards have something to sit on.
    vec3 base = mix(
      vec3(0.020, 0.030, 0.056),
      vec3(0.058, 0.084, 0.146),
      smoothstep(0.0, 1.0, uv.y)
    );

    // Diagonal folds: the thing that makes refraction legible. Without structure
    // behind the glass there is nothing to bend.
    vec2 dir = vec2(0.82, 0.57);
    float along = dot(uv - 0.5, dir) * 1.15;
    float fold = 0.5 + 0.5 * sin(along * 17.0 + t * 0.14 + sin(uv.y * 3.4 + t * 0.10) * 0.7);
    fold = pow(fold, 2.6);
    // Fine banding inside the folds: extra structure for the glass to bend.
    float fine = 0.5 + 0.5 * sin(along * 46.0 - t * 0.18);
    fine = pow(fine, 7.0);

    // Azure key light. Sits behind the centre of the screen on purpose: the
    // panels need bright, structured background to visibly bend.
    vec2 lp = uv - vec2(0.62, 0.30);
    float key = exp(-dot(lp, lp) * 3.2);

    // Second light, low right, so the bottom bevel always has a caustic.
    vec2 lp1 = uv - vec2(0.88, 0.72);
    float key2 = exp(-dot(lp1, lp1) * 7.0);

    // Cool pool, bottom left.
    vec2 lp2 = uv - vec2(0.10, 0.94);
    float pool = exp(-dot(lp2, lp2) * 6.2);

    vec3 col = base;
    col += uAccent * fold * 0.18;
    col += uAccent * fine * 0.06;
    col += uAccent * key * 0.46;
    col += uAccent * key2 * 0.13;
    col += vec3(0.09, 0.42, 0.56) * pool * 0.16;

    // Vignette keeps the eye on the centre.
    float vig = smoothstep(1.35, 0.25, length((uv - 0.5) * vec2(1.06, 0.96)));
    col *= mix(0.58, 1.0, vig);

    return col;
  }

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  /**
   * Analytic outward normal of the rounded box.
   *
   * dFdx of the SDF gives a 2x2-block-quantised derivative that jumps at the
   * 45-degree corner bisector — which showed up as a hard bright wedge in every
   * bottom-right corner. The closed form rotates smoothly around the arc.
   */
  vec2 sdNormal(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    vec2 s = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
    if (q.x > 0.0 && q.y > 0.0) {
      return normalize(s * max(q, 0.0));
    }
    return q.x > q.y ? vec2(s.x, 0.0) : vec2(0.0, s.y);
  }

  void main() {
    // PlaneGeometry's UV origin is bottom-left; every rect here is measured from
    // the top-left, so flip once and work in screen space from here on.
    vec2 screenUv = vec2(vUv.x, 1.0 - vUv.y);
    vec2 fragPx = screenUv * uViewport;
    vec3 col = environment(screenUv, uTime);

    for (int i = 0; i < MAX_PANELS; i++) {
      if (i >= uPanelCount) break;

      vec4 rect = uPanels[i];
      if (rect.z < 2.0 || rect.w < 2.0) continue;

      vec2 halfSize = rect.zw * 0.5;
      vec2 centre = rect.xy + halfSize;
      vec2 p = fragPx - centre;
      float radius = uRadii[i];
      float d = sdRoundedBox(p, halfSize, radius);
      if (d > 1.5) continue;

      float depth = -d;

      // The direction the light bends: the panel's own surface normal.
      vec2 n = sdNormal(p, halfSize, radius);

      // 1 at the bevel, 0 in the body.
      float rim = 1.0 - smoothstep(0.0, 56.0, depth);

      /* ---- refraction ---- */
      float bendPx = 26.0 * pow(rim, 1.6) + 2.0;
      vec2 samplePx = fragPx + n * bendPx;
      // Magnify: pull the sample toward the centre.
      samplePx = centre + (samplePx - centre) * 0.958;
      vec2 ruv = samplePx / uViewport;

      /* ---- chromatic dispersion, one offset per channel ---- */
      float disp = (9.5 * rim + 1.2) / uViewport.y;
      vec3 refracted;
      refracted.r = environment(ruv + n * disp, uTime).r;
      refracted.g = environment(ruv, uTime).g;
      refracted.b = environment(ruv - n * disp, uTime).b;

      /* ---- body: tinted and darkened so type stays legible ---- */
      // Barely tinted: the point is that the scene shows *through* the glass,
      // shifted and magnified. A heavy tint would hide the refraction.
      vec3 body = mix(refracted, vec3(0.016, 0.023, 0.042), 0.26);
      body = body * 0.90 + 0.006;

      /* ---- fresnel rim + pointer specular ---- */
      vec2 keyLight = normalize(vec2(-0.45, -0.75));
      vec2 pointerLight = normalize(uPointer * vec2(1.0, -1.0) + vec2(1e-4));
      vec2 L = normalize(keyLight * 0.65 + pointerLight * 0.65 + vec2(1e-4));

      float facing = max(dot(n, L), 0.0);
      // Softer exponent and a floor on the rim weight: a tight exponent turns
      // the corner normal into a hard white wedge.
      float spec = min(pow(facing, 5.0) * rim * 0.45, 0.32);
      float sheen = pow(facing, 2.0) * rim * 0.14;

      body += uCloud * (spec * 0.95 + sheen);
      body += uAccent * pow(rim, 3.2) * 0.10;

      // Coverage with a 1px antialiased edge.
      float cov = 1.0 - smoothstep(-1.4, 0.6, d);
      col = mix(col, body, cov);
    }

    // 8-bit dither so the soft gradients do not band.
    col += (hash21(screenUv * uViewport + fract(uTime)) - 0.5) / 255.0;

    gl_FragColor = vec4(col, 1.0);
  }
`;
