import { Text, View } from 'react-native';
import { ScreenShell } from '@/components/ScreenShell';

/** Step 4 adds the Realtime seat counter and the per-ride mini-chat. */
export default function MyRidesScreen() {
  return (
    <ScreenShell
      kicker="My Rides"
      title="Locked, split, and out of the group"
      body="Live seat count, trip room, fare split and the WhatsApp handoff."
    >
      <View
        style={{
          marginTop: 20,
          borderRadius: 20,
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: 'rgba(237,241,247,0.18)',
          padding: 18,
        }}
      >
        <Text style={{ color: '#EDF1F7', fontSize: 13, fontWeight: '600' }}>
          No rides yet
        </Text>
        <Text
          style={{ color: 'rgba(237,241,247,0.45)', fontSize: 11.5, marginTop: 6, lineHeight: 17 }}
        >
          Hosted and joined rides show up here once you sign in with your campus account.
        </Text>
      </View>
    </ScreenShell>
  );
}
