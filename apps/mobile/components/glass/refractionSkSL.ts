/**
 * Step 2 — the mobile refraction shader (Skia SkSL, runs on the GPU via
 * `Skia.RuntimeEffect`). Same optics as the WebGL pass: SDF rim, chromatic
 * edge dispersion, pointer/gyro-driven specular, interior caustic.
 *
 * Differences from the GLSL version, on purpose:
 *  - No `dFdx`/`dFdy` (not guaranteed in SkSL runtime effects): the surface
 *    normal comes from a 4-tap epsilon gradient of the SDF instead.
 *  - Uniforms are declared in the order Skia expects, and colours are `half3`.
 */
export const refractionSkSL = `
uniform float2 uSize;
uniform float  uRadius;
uniform float  uRimWidth;
uniform float2 uPointer;
uniform float  uEnergy;
uniform float  uTime;
uniform float  uIntensity;
uniform half3  uAccent;
uniform half3  uCloud;

float sdRoundedBox(float2 p, float2 b, float r) {
  float2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, float2(0.0))) - r;
}

float2 normalFromSDF(float2 p, float2 b, float r) {
  float e = 1.5;
  float dx = sdRoundedBox(p + float2(e, 0.0), b, r) - sdRoundedBox(p - float2(e, 0.0), b, r);
  float dy = sdRoundedBox(p + float2(0.0, e), b, r) - sdRoundedBox(p - float2(0.0, e), b, r);
  return normalize(float2(dx, dy) + float2(1e-5));
}

half4 main(float2 fragCoord) {
  float2 px = fragCoord;
  float2 centre = px - uSize * 0.5;
  float2 halfSize = uSize * 0.5;

  float d = sdRoundedBox(centre, halfSize, uRadius);
  float depth = -d;

  float2 n = normalFromSDF(centre, halfSize, uRadius);

  float2 keyLight = normalize(float2(-0.45, -0.75));
  float2 pointerLight = normalize(uPointer * float2(1.0, -1.0) + float2(1e-4));
  float2 L = normalize(keyLight * 0.62 + pointerLight * (0.55 + 0.45 * uEnergy) + float2(1e-4));

  float rim = 1.0 - smoothstep(0.0, uRimWidth, depth);

  float bandR = 1.0 - smoothstep(0.0, uRimWidth * 0.80, depth);
  float bandG = 1.0 - smoothstep(uRimWidth * 0.07, uRimWidth * 0.92, depth);
  float bandB = 1.0 - smoothstep(uRimWidth * 0.14, uRimWidth * 1.04, depth);
  float3 dispersion = float3(bandR, bandG, bandB);

  float facing = max(dot(n, L), 0.0);
  float spec = pow(facing, 7.0) * rim;
  float sheen = pow(facing, 1.6) * rim * 0.34;

  float2 causticCentre = uPointer * uSize * 0.22;
  float dist = length(centre - causticCentre) / (min(uSize.x, uSize.y) * 0.62 + 1e-3);
  float caustic = exp(-dist * dist);

  float2 uv = px / max(uSize, float2(1.0));
  float sweep = 0.5 + 0.5 * sin((uv.x + uv.y) * 3.2 - uTime * 0.55);
  float sweepBand = pow(sweep, 6.0) * 0.09 * (0.35 + 0.65 * uEnergy);

  half3 colour = uCloud * half(spec * 1.15 + sheen * 0.55);
  colour += uAccent * half(dispersion * 0.15 * (0.55 + 0.45 * facing));
  colour += uAccent * half(caustic * 0.05);
  colour += uCloud * half(sweepBand);

  float alpha = spec * 0.85 + sheen + (dispersion.r + dispersion.g + dispersion.b) * 0.055 * rim;
  alpha += caustic * 0.045 + sweepBand;
  alpha *= uIntensity;
  alpha *= 1.0 - smoothstep(-1.5, 1.5, d);
  alpha = clamp(alpha, 0.0, 1.0);

  return half4(colour, half(alpha));
}
`;
