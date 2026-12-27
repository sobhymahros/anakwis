import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { C, FONT, shadow } from '../theme';
import type { Med } from '../data/sample';
import {
  askNotifications,
  openAlarmSettings,
  openBatterySettings,
  prepare,
  status,
  testAlarm,
  type PermState,
} from '../alarm';

/**
 * Asked once, in the app, in plain Arabic, instead of dropping three system
 * dialogs on an elderly user with no explanation.
 */
export function AlarmSetup({
  med,
  onClose,
  onScheduled,
  onTest,
}: {
  med: Med | null;
  onClose: () => void;
  onScheduled?: () => void;
  /** the app decides what a test means on this platform */
  onTest?: () => void;
}) {
  const [perm, setPerm] = useState<PermState | null>(null);
  const [tested, setTested] = useState(false);

  const refresh = () => status().then(setPerm);

  useEffect(() => {
    prepare();
    refresh();
  }, []);

  const ready = perm?.notifications && perm?.exactAlarm && !perm?.batteryOptimised;

  const rows: { key: keyof PermState; title: string; sub: string; done: boolean; act: () => void }[] = perm
    ? [
        {
          key: 'notifications',
          title: 'الإشعارات',
          sub: 'عشان المنبّه يظهر على الشاشة',
          done: perm.notifications,
          act: async () => {
            await askNotifications();
            refresh();
          },
        },
        {
          key: 'exactAlarm',
          title: 'المنبهات والتذكيرات',
          sub: 'عشان المنبّه ييجي في ميعاده بالظبط',
          done: perm.exactAlarm,
          act: async () => {
            await openAlarmSettings();
          },
        },
        {
          key: 'batteryOptimised',
          title: 'توفير البطارية',
          sub: 'خليه غير مقيّد، وإلا الموبايل بيأخر المنبّه',
          done: !perm.batteryOptimised,
          act: async () => {
            await openBatterySettings();
          },
        },
      ]
    : [];

  return (
    <View style={s.wrap}>
      <View style={s.card}>
        <Text style={s.title}>خلّينا نجهّز المنبّه</Text>
        <Text style={s.lead}>
          المنبّه محتاج 3 حاجات عشان يرن على الشاشة المقفولة. كل حاجة هنطلبها منك لوحدها وبنقولك ليه.
        </Text>

        {rows.map((r) => (
          <View key={String(r.key)} style={s.row}>
            <View style={[s.dot, r.done ? s.dotOn : s.dotOff]}>
              <Text style={s.dotText}>{r.done ? '✓' : '!'}</Text>
            </View>
            <View style={s.rowBody}>
              <Text style={s.rowTitle}>{r.title}</Text>
              <Text style={s.rowSub}>{r.sub}</Text>
            </View>
            {!r.done && (
              <Pressable onPress={r.act} style={s.btn}>
                <Text style={s.btnText}>اسمح</Text>
              </Pressable>
            )}
          </View>
        ))}

        <Pressable
          onPress={async () => {
            if (onTest) {
              onTest();
              setTested(true);
              onScheduled?.();
              return;
            }
            if (!med) return;
            await testAlarm(med);
            setTested(true);
            onScheduled?.();
          }}
          style={[s.test, !perm?.notifications && s.testOff]}
          disabled={!perm?.notifications}
        >
          <Text style={s.testText}>
            {tested ? 'المنبّه التجريبي بعد 10 ثواني، اقفل الشاشة واستنى' : 'جرّب المنبّه بعد 10 ثواني'}
          </Text>
        </Pressable>

        <Pressable onPress={onClose} style={s.close}>
          <Text style={s.closeText}>{ready ? 'تمام، كمّل' : 'أكمّل دلوقتي وهظبطه بعدين'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(22,35,44,0.45)', justifyContent: 'flex-end', zIndex: 50 },
  card: { backgroundColor: C.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 30, ...shadow.card },
  title: { fontFamily: FONT, fontSize: 24, fontWeight: '700', color: C.text, textAlign: 'right' },
  lead: { fontFamily: FONT, fontSize: 15, color: C.sub, textAlign: 'right', marginTop: 8, lineHeight: 24 },
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, marginTop: 16 },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  dotOn: { backgroundColor: C.greenTint },
  dotOff: { backgroundColor: C.amberBg },
  dotText: { fontFamily: FONT, fontWeight: '700', color: C.text },
  rowBody: { flex: 1 },
  rowTitle: { fontFamily: FONT, fontSize: 17, fontWeight: '700', color: C.text, textAlign: 'right' },
  rowSub: { fontFamily: FONT, fontSize: 13, color: C.sub, textAlign: 'right', marginTop: 2 },
  btn: { backgroundColor: C.green, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 9 },
  btnText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: '#fff' },
  test: { marginTop: 22, backgroundColor: C.tileBg, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  testOff: { opacity: 0.45 },
  testText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.green },
  close: { marginTop: 12, paddingVertical: 12, alignItems: 'center' },
  closeText: { fontFamily: FONT, fontSize: 15, color: C.sub },
});
