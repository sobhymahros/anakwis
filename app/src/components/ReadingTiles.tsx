import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { C, FONT, shadow } from '../theme';
import { Icon } from '../icons';
import type { Reading } from '../data/sample';
import { READING_DEFS, READING_ORDER, kindOf, readingIsOut, type ReadingKind } from '../data/readings';
import { clockLabel, dateLabel } from '../dates';

/**
 * The four readings, two by two, on the home screen.
 *
 * A reading outside its normal range turns the tile dark red and blinks until
 * the person stops it. The patient stops it here; the follower stops it on his
 * own phone. Stopping the blink never deletes the reading.
 */
export function ReadingTiles({
  readings,
  muted,
  onOpen,
  onStop,
}: {
  readings: Reading[];
  muted: string[];
  onOpen: (kind: ReadingKind) => void;
  onStop: (kind: ReadingKind) => void;
}) {
  const latest: Partial<Record<ReadingKind, Reading>> = {};
  for (const r of readings) latest[kindOf(r)] = r;

  const blinking = READING_ORDER.filter((k) => {
    const r = latest[k];
    return !!r && readingIsOut(k, r.value) && !muted.includes(k);
  });

  return (
    <View>
      <View style={s.grid}>
        {READING_ORDER.map((kind) => (
          <Tile key={kind} kind={kind} reading={latest[kind]} blink={blinking.includes(kind)} onPress={() => onOpen(kind)} />
        ))}
      </View>
      {blinking.length > 0 ? (
        <Pressable onPress={() => blinking.forEach(onStop)} style={s.stopRow}>
          <Icon name="bell" size={16} color={C.red} sw={2.2} />
          <Text style={s.stopText}>
            {blinking.length === 1
              ? `القراءة مش في الطبيعي · وقّف التنبيه`
              : `${blinking.length} قراءات مش في الطبيعي · وقّف التنبيه`}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Tile({
  kind,
  reading,
  blink,
  onPress,
}: {
  kind: ReadingKind;
  reading?: Reading;
  blink: boolean;
  onPress: () => void;
}) {
  const def = READING_DEFS[kind];
  const out = !!reading && readingIsOut(kind, reading.value);
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!blink) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 550, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0, duration: 550, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [blink, pulse]);

  const dark = out ? '#7E1F14' : undefined;

  return (
    <Pressable onPress={onPress} style={[s.tile, dark ? { backgroundColor: dark, borderColor: dark } : null]}>
      {blink ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: 16, backgroundColor: '#B3261E', opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0, 0.85] }) }]}
        />
      ) : null}
      <View style={s.head}>
        <Icon name={def.icon as any} size={18} color={out ? '#fff' : def.color} sw={2.3} />
        <Text style={[s.label, out && { color: '#fff' }]} numberOfLines={1}>
          {def.label}
        </Text>
      </View>
      <Text style={[s.value, out && { color: '#fff' }]} numberOfLines={1}>
        {reading ? reading.value : '—'}
      </Text>
      <Text style={[s.meta, out && { color: '#FFE3DE' }]} numberOfLines={1}>
        {reading ? whenLabel(reading.at) : def.normal}
      </Text>
      {out ? (
        <View style={s.badge}>
          <Text style={s.badgeText}>مش في الطبيعي</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** «٢:١٧ بعد الظهر» today, «30 ديسمبر · ٢:١٧ بعد الظهر» before that. */
function whenLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? clockLabel(d) : `${dateLabel(d)} · ${clockLabel(d)}`;
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 9 },
  tile: {
    width: '48.5%',
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: C.divider,
    padding: 12,
    minHeight: 104,
    overflow: 'hidden',
    ...shadow.card,
  },
  head: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  label: { fontFamily: FONT, fontSize: 14, fontWeight: '700', color: C.sub },
  value: { fontFamily: FONT, fontSize: 26, fontWeight: '800', color: C.text, marginTop: 4, textAlign: 'right' },
  meta: { fontFamily: FONT, fontSize: 12, color: C.sub, marginTop: 2, textAlign: 'right' },
  badge: { position: 'absolute', top: 8, left: 8, backgroundColor: '#fff', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { fontFamily: FONT, fontSize: 10.5, fontWeight: '800', color: '#B3261E' },
  stopRow: {
    marginTop: 8,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FDECE9',
    borderRadius: 12,
    paddingVertical: 10,
  },
  stopText: { fontFamily: FONT, fontSize: 13.5, fontWeight: '800', color: '#B3261E' },
});
