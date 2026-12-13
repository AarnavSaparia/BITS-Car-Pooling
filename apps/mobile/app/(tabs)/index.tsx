import { Text, View } from 'react-native';
import { ScreenShell } from '@/components/ScreenShell';

/**
 * Step 4 wires this to the same Firestore feed the web app reads.
 * Until then it shows the honest empty state — no invented rides.
 */
export default function ExploreScreen() {
  return (
    <ScreenShell
      kicker="Explore / Match"
      title="Live overlaps, not group spam"
      body="Ranked by route, time-window overlap, free seats and luggage fit."
    >
      <View
        style={{
          marginTop: 22,
          borderRadius: 18,
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: 'rgba(237,241,247,0.18)',
          padding: 18,
        }}
      >
        <Text style={{ color: '#EDF1F7', fontSize: 13, fontWeight: '600' }}>
          No open rides right now
        </Text>
        <Text
          style={{ color: 'rgba(237,241,247,0.45)', fontSize: 11.5, marginTop: 6, lineHeight: 17 }}
        >
          Rides are read live from Firestore. Post one from the web app or the AI Drop tab and it
          appears here.
        </Text>
      </View>
    </ScreenShell>
  );
}
