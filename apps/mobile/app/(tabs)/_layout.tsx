import { Tabs } from 'expo-router';
import { palette } from '@bits/shared';
import { LiquidGlassBottomBar } from '@/components/nav/LiquidGlassBottomBar';

/**
 * Step 2 (mobile) — the four-tab shell. The default tab bar is replaced by the
 * floating glass capsule, which owns the gliding lens.
 */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: palette.graphite },
      }}
      tabBar={(props) => <LiquidGlassBottomBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: 'Explore' }} />
      <Tabs.Screen name="ai-drop" options={{ title: 'AI Drop' }} />
      <Tabs.Screen name="my-rides" options={{ title: 'My Rides' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
