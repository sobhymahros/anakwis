import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform } from 'react-native';
import { Icon } from '../icons';
import { C, FONT, shadow } from '../theme';
import { StatusBarRow, Hint } from '../components/ui';
import { doseLabel, medAlarm, pillsLabel, type Med } from '../data/sample';

/**
 * Full-screen medicine alarm — the design's r4-01 «تنبيه الدوا», turned into a screen
 * that cannot be swiped away: there is no back button and no close icon. The only ways
 * out are «أخدته» or «مش هاخده دلوقتي». Snooze is offered, but it keeps the alarm open.
 */
export function MedAlarm({
  med, remaining, onTaken, onSkipped, onSnooze,
}: { med: Med | null; remaining: number; onTaken: () => void; onSkipped: () => void; onSnooze: () => void }) {
  // No medicine, no alarm screen: it is only ever opened for a medicine in the user's own list.
  if (!med) return null;
  const name = med.name;
  const dose = doseLabel(med.perDose);
  const when = `النهاردة · ${med.when.split('·')[0].trim()}`;
  const bars = [18, 30, 46, 62, 78, 62, 44, 66, 84, 58, 38, 26, 16];
  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
      <View style={s.inner}>
        <StatusBarRow time="12:00" />
        <Text style={s.when}>{when}</Text>

        <View style={s.circleWrap}>
          <View style={s.circleOuter}>
            <View style={s.circleInner}>
              <Icon name="bell" size={62} color="#fff" sw={1.9} />
            </View>
          </View>
        </View>

        <View style={s.bars}>
          {bars.map((h, i) => (
            <View key={i} style={[s.bar, { height: h }]} />
          ))}
        </View>

        <Text style={s.title}>{medAlarm.title}</Text>
        <Text style={s.med}>{name} · {dose}</Text>
        <View style={s.voiceRow}>
          <Icon name="bell" size={16} color={C.green} sw={2.1} />
          <Text style={s.voice}>{medAlarm.voice}</Text>
        </View>
        <View style={s.pillChip}>
          <Icon name="pill" size={15} color={C.amber} sw={2.2} />
          <Text style={s.pillChipText}>فاضل {pillsLabel(remaining)} في العلبة</Text>
        </View>

        <View style={{ flex: 1 }} />

        <Pressable onPress={onTaken} style={[s.taken, shadow.green]}>
          <Icon name="check" size={26} color="#fff" sw={3.2} />
          <Text style={s.takenText}>أخدته</Text>
        </Pressable>

        <Pressable onPress={onSkipped} style={s.skipped}>
          <Icon name="alert" size={20} color={C.onLight} sw={2.2} />
          <Text style={s.skippedText}>مش هاخده دلوقتي</Text>
        </Pressable>

        <Pressable onPress={onSnooze} style={s.snooze}>
          <Icon name="clock" size={18} color={C.sub} sw={2.2} />
          <Text style={s.snoozeText}>فكّرني بعد 10 دقايق</Text>
        </Pressable>

        {Platform.OS === 'web' ? (
          <Hint style={{ marginTop: 8 }}>دي شاشة المنبّه. الصوت والرنين بيشتغلوا في تطبيق الأندرويد.</Hint>
        ) : null}
        <Hint style={{ marginTop: 8 }}>{medAlarm.notDismissable}</Hint>
      </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: 'center' },
  root: { flex: 1, backgroundColor: '#fff', alignItems: 'center' },
  inner: { flex: 1, width: '100%', maxWidth: 430, paddingHorizontal: 18, paddingBottom: 16 },
  when: { fontSize: 14, fontWeight: '700', color: C.sub, fontFamily: FONT, textAlign: 'center', marginTop: 6 },
  circleWrap: { alignItems: 'center', marginTop: 18 },
  circleOuter: { width: 196, height: 196, borderRadius: 98, backgroundColor: C.greenTint, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'rgba(15,122,85,.16)' },
  circleInner: { width: 136, height: 136, borderRadius: 68, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', ...shadow.green },
  bars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 4, height: 88, marginTop: 12 },
  bar: { width: 6, borderRadius: 4, backgroundColor: C.green, opacity: 0.85 },
  title: { fontSize: 36, fontWeight: '800', color: C.text, fontFamily: FONT, textAlign: 'center', marginTop: 8 },
  med: { fontSize: 19, fontWeight: '700', color: '#4A5A62', fontFamily: FONT, textAlign: 'center', marginTop: 6 },
  voiceRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 12 },
  voice: { fontSize: 13.5, fontWeight: '700', color: C.green, fontFamily: FONT },
  pillChip: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, alignSelf: 'center', marginTop: 10, backgroundColor: C.amberBg, borderRadius: 12, paddingVertical: 7, paddingHorizontal: 12 },
  pillChipText: { fontSize: 13, fontWeight: '800', color: C.amber, fontFamily: FONT },
  taken: { height: 74, borderRadius: 18, backgroundColor: C.green, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 9 },
  takenText: { fontSize: 23, fontWeight: '800', color: '#fff', fontFamily: FONT },
  skipped: { marginTop: 10, height: 60, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E2E6DE', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  skippedText: { fontSize: 18, fontWeight: '800', color: C.onLight, fontFamily: FONT },
  snooze: { marginTop: 10, height: 44, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7 },
  snoozeText: { fontSize: 15, fontWeight: '800', color: C.sub, fontFamily: FONT },
});
