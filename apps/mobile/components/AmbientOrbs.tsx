import { StyleSheet, View } from 'react-native';

/** Ambient light orbs — the thing the glass refracts. Same field as the web backdrop. */
export function AmbientOrbs() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[styles.orb, styles.orbWarm]} />
      <View style={[styles.orb, styles.orbCool]} />
      <View style={[styles.orb, styles.orbMint]} />
    </View>
  );
}

const styles = StyleSheet.create({
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  orbWarm: {
    width: 420,
    height: 420,
    top: -140,
    left: -120,
    backgroundColor: 'rgba(91,140,255,0.18)',
  },
  orbCool: {
    width: 360,
    height: 360,
    top: 120,
    right: -140,
    backgroundColor: 'rgba(120,200,255,0.14)',
  },
  orbMint: {
    width: 380,
    height: 380,
    bottom: -160,
    left: 40,
    backgroundColor: 'rgba(120,240,200,0.10)',
  },
});
