import { useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import {
  Canvas,
  Fill,
  Shader,
  Skia,
  useClock,
} from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { glass as glassTokens, palette, type SurfaceTier } from '@bits/shared';
import { refractionSkSL } from './refractionSkSL';
import { useDeviceTilt } from '@/lib/useDeviceTilt';

/** Compiled once for the whole app — a RuntimeEffect is a shader program, not per-instance state. */
const effect = Skia.RuntimeEffect.Make(refractionSkSL);

export interface RefractiveGlassProps {
  width: number;
  height: number;
  radius?: number;
  tier?: SurfaceTier;
}

/**
 * Step 2 (mobile) — the GPU glass layer.
 *
 * Sits under the real content as an absolutely positioned sibling, so the text
 * stays native text (crisp, accessible, selectable) while the optics are drawn
 * by Skia. If the shader fails to compile on a device, it falls back to a plain
 * translucent fill instead of crashing the screen.
 */
export function RefractiveGlass({
  width,
  height,
  radius = glassTokens.radius,
  tier = 'regular',
}: RefractiveGlassProps) {
  const clock = useClock();
  const tilt = useDeviceTilt();
  const intensity = glassTokens.intensity[tier];

  const uniforms = useDerivedValue(() => ({
    uSize: [width, height],
    uRadius: radius,
    uRimWidth: glassTokens.rimWidth,
    uPointer: [tilt.tiltX.value, tilt.tiltY.value],
    uEnergy: tilt.energy.value,
    uTime: (clock.value ?? 0) / 1000,
    uIntensity: intensity,
    uAccent: [0.3569, 0.549, 1.0],
    uCloud: [0.9294, 0.9451, 0.9686],
  }));

  const fallback = useMemo(
    () => ({
      backgroundColor: 'rgba(9,13,22,0.72)',
      borderColor: palette.rim,
    }),
    [],
  );

  if (!effect) {
    return (
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFillObject,
          fallback,
          { borderRadius: radius, borderWidth: 1 },
        ]}
      />
    );
  }

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFillObject, { borderRadius: radius, overflow: 'hidden' }]}
    >
      <Canvas style={StyleSheet.absoluteFill}>
        <Fill>
          <Shader source={effect} uniforms={uniforms} />
        </Fill>
      </Canvas>
      {Platform.OS === 'ios' ? (
        <View
          style={[
            StyleSheet.absoluteFillObject,
            { borderRadius: radius, borderWidth: 1, borderColor: palette.rim },
          ]}
        />
      ) : null}
    </View>
  );
}
