import { Text, View } from 'react-native';
import { ScreenShell } from '@/components/ScreenShell';

/** Step 4 adds the real Google OAuth session and the reliability history. */
export default function ProfileScreen() {
  return (
    <ScreenShell
      kicker="Profile"
      title="Verified BITS, every time"
      body="Google OAuth is locked to @pilani.bits-pilani.ac.in, so a ride is always a real student."
    >
      <View
        style={{
          marginTop: 20,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: 'rgba(237,241,247,0.14)',
          backgroundColor: 'rgba(9,13,22,0.72)',
          padding: 16,
        }}
      >
        <Text style={{ color: '#EDF1F7', fontSize: 15, fontWeight: '600' }}>Aarnav S.</Text>
        <Text style={{ color: 'rgba(237,241,247,0.5)', fontSize: 11.5, marginTop: 2 }}>
          pilani.bits-pilani.ac.in · Main Gate
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 14, gap: 6 }}>
          <Text style={{ color: '#EDF1F7', fontSize: 28, fontWeight: '600' }}>94</Text>
          <Text style={{ color: 'rgba(242,244,241,0.45)', fontSize: 11, paddingBottom: 4 }}>
            / 100 ride reliability
          </Text>
        </View>
      </View>
    </ScreenShell>
  );
}
