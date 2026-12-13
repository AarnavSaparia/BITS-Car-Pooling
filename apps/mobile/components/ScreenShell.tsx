import type { ReactNode } from 'react';
import { Dimensions, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette } from '@bits/shared';
import { AmbientOrbs } from './AmbientOrbs';
import { RefractiveGlass } from './glass/RefractiveGlass';

const CARD_WIDTH = Dimensions.get('window').width - 40;
const CARD_HEIGHT = 168;

/**
 * A minimal screen shell for the Step 1–2 scaffold: dark graphite base, ambient
 * orbs, one GPU-glass card. Step 4 replaces the body of each screen.
 */
export function ScreenShell({
  kicker,
  title,
  body,
  children,
}: {
  kicker: string;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <AmbientOrbs />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 24, paddingBottom: 140 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.kicker}>{kicker}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{body}</Text>

        <View style={styles.card}>
          <RefractiveGlass
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            radius={28}
            tier="heavy"
          />
          <View style={styles.cardContent}>
            <View style={styles.pill}>
              <Text style={styles.pillText}>Step 1 + 2 glass engine</Text>
            </View>
            <Text style={styles.cardTitle}>Tilt the phone</Text>
            <Text style={styles.cardBody}>
              The specular rim and the colour split along the edge follow the gyroscope in real
              time.
            </Text>
          </View>
        </View>

        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.graphite },
  content: { paddingHorizontal: 20 },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    color: 'rgba(91,140,255,0.8)',
  },
  title: {
    marginTop: 12,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '700',
    letterSpacing: -1,
    color: palette.cloud,
  },
  body: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 21,
    color: 'rgba(237,241,247,0.55)',
  },
  card: {
    marginTop: 26,
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 28,
    overflow: 'hidden',
  },
  cardContent: {
    ...StyleSheet.absoluteFillObject,
    padding: 18,
    justifyContent: 'flex-end',
  },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(91,140,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(91,140,255,0.35)',
  },
  pillText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.8, color: palette.sunshine },
  cardTitle: {
    marginTop: 10,
    fontSize: 17,
    fontWeight: '600',
    color: palette.cloud,
  },
  cardBody: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 17,
    color: 'rgba(237,241,247,0.5)',
  },
});
