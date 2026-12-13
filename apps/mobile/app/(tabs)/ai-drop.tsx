import { Text, View } from 'react-native';
import { ScreenShell } from '@/components/ScreenShell';

const CHIPS = ['Pilani Campus', 'Delhi T3', 'Sun 13 Dec', '17:00 ± 90m', '1 trolley'];

/** Step 3 wires this to /api/parse-ride. */
export default function AiDropScreen() {
  return (
    <ScreenShell
      kicker="AI Drop"
      title="Type it, paste it, or drop a ticket"
      body="One sentence in. Editable confirmation chips out. Publish in a single tap."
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
        <Text style={{ color: 'rgba(237,241,247,0.75)', fontSize: 12.5, fontStyle: 'italic' }}>
          &ldquo;need a cab to delhi t3 sunday evening around 5, flight at 8:40&rdquo;
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
          {CHIPS.map((chip) => (
            <View
              key={chip}
              style={{
                borderRadius: 999,
                borderWidth: 1,
                borderColor: 'rgba(91,140,255,0.32)',
                backgroundColor: 'rgba(91,140,255,0.12)',
                paddingHorizontal: 10,
                paddingVertical: 4,
              }}
            >
              <Text style={{ color: 'rgba(237,241,247,0.85)', fontSize: 11 }}>{chip}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScreenShell>
  );
}
