import { useAnimatedSensor, useDerivedValue, SensorType } from 'react-native-reanimated';

/**
 * Device tilt → shader uniforms.
 *
 * `ROTATION` gives pitch/roll in radians; we normalise to -1..1 and let the
 * shader do the easing. Falls back to a still light if the sensor is missing
 * (simulators, desktops), so the glass never flickers to black.
 */
export function useDeviceTilt() {
  const rotation = useAnimatedSensor(SensorType.ROTATION, { interval: 16 });

  const tiltX = useDerivedValue(() => {
    'worklet';
    const value = rotation.sensor.value;
    const roll = value?.roll ?? 0;
    return Math.max(-1, Math.min(1, roll / 0.6));
  });

  const tiltY = useDerivedValue(() => {
    'worklet';
    const value = rotation.sensor.value;
    const pitch = value?.pitch ?? 0;
    return Math.max(-1, Math.min(1, (pitch - 0.6) / 0.6));
  });

  const energy = useDerivedValue(() => {
    'worklet';
    const value = rotation.sensor.value;
    const magnitude = Math.abs(value?.roll ?? 0) + Math.abs(value?.pitch ?? 0);
    return Math.min(1, 0.15 + magnitude * 0.9);
  });

  return { tiltX, tiltY, energy };
}
