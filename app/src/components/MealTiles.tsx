import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { C, FONT, shadow } from '../theme';
import { Icon } from '../icons';
import { LONG_PRESS_MS } from './ui';
import { clockLabel } from '../dates';
import { shortTimeLabel, timeLabel } from '../alarm-time';
import type { FoodEntry } from '../store';

/**
 * الأكل والشرب على شكل خانات زي خانات الضغط والسكر.
 *
 * كل خانة هي ميعاد واحد من المواعيد اللي الشخص ظبطها. الضغطة العادية تسجّل
 * الوجبة أو الشرب، والضغطة المطوّلة ٣ ثواني تفتح مواعيد الأكل أو الشرب.
 *
 * الترتيب: ٣ مواعيد جنب بعض، أو ٤ جنب بعض، ولو الشاشة ضيقة الأربعة يبقوا ٢ فوق ٢.
 */
export function MealTiles({
  kind,
  times,
  entries,
  onRecord,
  onSettings,
}: {
  kind: 'food' | 'drink';
  times: string[];
  entries: FoodEntry[];
  onRecord: (slot: string) => void;
  onSettings: () => void;
}) {
  const { width } = useWindowDimensions();
  const list = [...times].filter(Boolean).sort();
  const today = new Date().toDateString();

  // ٣ أو ٤ في الصف، والـ٤ بيتقسموا ٢ فوق ٢ على الشاشات الضيقة
  const perRow = list.length <= 4 ? (list.length === 4 && width < 360 ? 2 : list.length) : 2;
  const rows: string[][] = [];
  for (let i = 0; i < list.length; i += Math.max(1, perRow)) rows.push(list.slice(i, i + Math.max(1, perRow)));

  const recordedFor = (slot: string) =>
    entries.filter((e) => e.kind === kind && e.slot === slot && new Date(e.at).toDateString() === today).slice(-1)[0];

  const last = entries.filter((e) => e.kind === kind).slice(-1)[0];

  const label = kind === 'food' ? 'الأكل' : 'الشرب';

  if (!list.length) {
    return (
      <Pressable onPress={onSettings} delayLongPress={LONG_PRESS_MS} style={s.empty}>
        <Icon name={kind === 'food' ? 'food' : 'cup'} size={16} color={C.green} sw={2.2} />
        <Text style={s.emptyText}>مفيش مواعيد {label} — دوس تظبطها</Text>
      </Pressable>
    );
  }

  return (
    <View>
      {rows.map((row, ri) => (
        <View key={`row-${ri}`} style={[s.row, ri > 0 && { marginTop: 8 }]}>
          {row.map((slot) => {
            const done = recordedFor(slot);
            return (
              <Pressable
                key={slot}
                onPress={() => onRecord(slot)}
                onLongPress={onSettings}
                delayLongPress={LONG_PRESS_MS}
                style={[s.tile, done ? s.tileDone : null]}
              >
                <View style={s.head}>
                  <Icon name={kind === 'food' ? 'food' : 'cup'} size={15} color={done ? C.green : C.sub} sw={2.2} />
                  <Text style={[s.time, done && { color: C.green }]} numberOfLines={1}>
                    {perRow >= 4 ? shortTimeLabel(slot) : timeLabel(slot)}
                  </Text>
                </View>
                <Text style={[s.value, done ? s.valueDone : null]} numberOfLines={1}>
                  {done ? done.text : 'لسه'}
                </Text>
                <Text style={[s.meta, done && { color: C.green }]} numberOfLines={1}>
                  {done ? 'اتسجّل' : 'دوس تسجّل'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      {last ? (
        <Text style={s.last} numberOfLines={1}>
          آخر تسجيل: {last.text} · {clockLabel(new Date(last.at))}
        </Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row-reverse', gap: 8 },
  tile: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.divider,
    paddingVertical: 9,
    paddingHorizontal: 9,
    minHeight: 86,
    justifyContent: 'space-between',
    ...shadow.card,
  },
  tileDone: { borderColor: C.green, backgroundColor: '#F2FAF6' },
  head: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4 },
  time: { fontFamily: FONT, fontSize: 11.5, fontWeight: '800', color: C.sub, flexShrink: 1 },
  value: { fontFamily: FONT, fontSize: 14, fontWeight: '800', color: C.text, marginTop: 4, textAlign: 'right' },
  valueDone: { color: C.green },
  meta: { fontFamily: FONT, fontSize: 11, fontWeight: '700', color: C.sub, marginTop: 2, textAlign: 'right' },
  last: { fontFamily: FONT, fontSize: 12, color: C.sub, textAlign: 'right', marginTop: 8 },
  empty: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    backgroundColor: C.greenTint,
    borderRadius: 12,
  },
  emptyText: { fontFamily: FONT, fontSize: 13, fontWeight: '800', color: C.green },
});
