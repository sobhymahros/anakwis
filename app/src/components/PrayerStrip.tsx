import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, FONT } from '../theme';
import { Icon } from '../icons';
import { prayerClock, prayerState, prayersFor, type PrayerKind } from '../data/prayers';

/**
 * The prayer times on the home screen: the next one, and a lamp for each one.
 * A prayer's lamp is lit from its own time until the next one's, then it goes
 * out on its own — the same idea as the medicine lamp.
 *
 * It re-reads the clock every 20 seconds so the lamp moves without a reload.
 */
export function PrayerStrip({
  kind,
  offsetMinutes,
  onPress,
}: {
  kind: PrayerKind;
  offsetMinutes: number;
  onPress: () => void;
}) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(t);
  }, []);

  const list = prayersFor(kind, now, offsetMinutes);
  const { currentIndex, nextIndex, nextAt } = prayerState(list, now);
  const next = nextIndex < list.length ? list[nextIndex] : null;
  const current = currentIndex >= 0 ? list[currentIndex] : null;

  const left = nextAt ? Math.max(0, Math.round((nextAt.getTime() - now.getTime()) / 60_000)) : 0;
  const leftText = left >= 60 ? `بعد ${Math.floor(left / 60)} ساعة و${left % 60} دقيقة` : `بعد ${left} دقيقة`;

  return (
    <Pressable onPress={onPress} style={s.card}>
      <View style={s.head}>
        <View style={s.titleRow}>
          <Icon name="bell" size={15} color={C.green} sw={2.2} />
          <Text style={s.title}>مواقيت الصلاة</Text>
        </View>
        <Text style={s.kind}>{kind === 'christian' ? 'مسيحي' : 'إسلامي'}</Text>
      </View>

      <View style={s.nextRow}>
        <Text style={s.nextName}>{next ? next.label : current ? current.label : '—'}</Text>
        <Text style={s.nextTime}>{next ? prayerClock(next.at) : current ? prayerClock(current.at) : ''}</Text>
      </View>
      <Text style={s.nextHint}>{next ? leftText : 'خلصت مواعيد النهارده'}</Text>

      <View style={s.lamps}>
        {list.map((p, i) => {
          const lit = i === currentIndex;
          const passed = i < currentIndex;
          return (
            <View key={p.id} style={[s.lamp, lit && s.lampOn]}>
              <View style={[s.dot, { backgroundColor: lit ? C.green : passed ? '#9AA6A0' : C.checkOff }]} />
              <Text style={[s.lampLabel, lit && { color: C.green }]} numberOfLines={1}>
                {p.label}
              </Text>
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { marginTop: 10, backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 14, paddingTop: 11, paddingBottom: 12, borderWidth: 1.5, borderColor: C.divider },
  head: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  titleRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  title: { fontFamily: FONT, fontSize: 15.5, fontWeight: '800', color: C.text, textAlign: 'right' },
  kind: { fontFamily: FONT, fontSize: 11.5, fontWeight: '800', color: C.sub },
  nextRow: { flexDirection: 'row-reverse', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 7 },
  nextName: { fontFamily: FONT, fontSize: 21, fontWeight: '800', color: C.text },
  nextTime: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: C.green },
  nextHint: { fontFamily: FONT, fontSize: 12.5, fontWeight: '700', color: C.sub, textAlign: 'right', marginTop: 1 },
  lamps: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 5, marginTop: 9 },
  lamp: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, borderRadius: 9, borderWidth: 1, borderColor: C.divider, paddingVertical: 3, paddingHorizontal: 7, backgroundColor: '#FAFBF8' },
  lampOn: { borderColor: '#BFE3D2', backgroundColor: C.greenTint },
  dot: { width: 7, height: 7, borderRadius: 4 },
  lampLabel: { fontFamily: FONT, fontSize: 11, fontWeight: '800', color: C.sub },
});
