import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useEffect } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette, spring } from '@bits/shared';
import { RefractiveGlass } from '../glass/RefractiveGlass';

const LENS_WIDTH = 72;
const LENS_HEIGHT = 52;

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  index: 'compass-outline',
  'ai-drop': 'sparkles-outline',
  'my-rides': 'ticket-outline',
  profile: 'person-outline',
};

const LABELS: Record<string, string> = {
  index: 'Explore',
  'ai-drop': 'AI Drop',
  'my-rides': 'My Rides',
  profile: 'Profile',
};

/**
 * Step 2 (mobile) — the floating capsule with the gliding refractive lens.
 * Same spring numbers as the web bar, so both feel identical in the hand.
 */
export function LiquidGlassBottomBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width } = Dimensions.get('window');
  const trackWidth = Math.min(width - 40, 380);
  const slot = trackWidth / state.routes.length;
  const translateX = useSharedValue(0);

  useEffect(() => {
    translateX.value = withSpring(
      state.index * slot + (slot - LENS_WIDTH) / 2,
      spring.lens,
    );
  }, [state.index, slot, translateX]);

  const lensStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}
    >
      <View style={[styles.capsule, { width: trackWidth }]}>
        <Animated.View style={[styles.lens, lensStyle]}>
          <View style={styles.lensFill} />
        </Animated.View>

        <View style={styles.row}>
          {state.routes.map((route, index) => {
            const focused = state.index === index;
            const icon = ICONS[route.name] ?? 'ellipse-outline';
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={LABELS[route.name] ?? route.name}
                onPress={() => {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    navigation.navigate(route.name);
                  }
                }}
                style={[styles.tab, { width: slot }]}
              >
                <Ionicons
                  name={icon}
                  size={18}
                  color={focused ? palette.graphite : 'rgba(237,241,247,0.66)'}
                />
                <Text
                  style={[
                    styles.label,
                    { color: focused ? palette.graphite : 'rgba(237,241,247,0.66)' },
                  ]}
                >
                  {LABELS[route.name] ?? route.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  capsule: {
    height: 66,
    borderRadius: 999,
    padding: 7,
    backgroundColor: 'rgba(9,13,22,0.72)',
    borderWidth: 1,
    borderColor: palette.rim,
    shadowColor: '#000',
    shadowOpacity: 0.55,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 18 },
    elevation: 18,
  },
  lens: {
    position: 'absolute',
    top: 7,
    left: 0,
    width: LENS_WIDTH,
    height: LENS_HEIGHT,
    borderRadius: 999,
    overflow: 'hidden',
    shadowColor: palette.sunshine,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  lensFill: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999,
    backgroundColor: palette.sunshine,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    height: LENS_HEIGHT,
  },
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
});
