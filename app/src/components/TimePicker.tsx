import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C, FONT, shadow } from '../theme';
import { PrimaryButton } from './ui';

/**
 * A 24-hour time picker: the hour and the minute, in the shape an elderly user
 * can hit. No AM/PM switch, no dial, no keyboard — two columns and a big number.
 */
export function TimePicker({
  visible,
  value,
  title,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  value: string;
  title?: string;
  onCancel: () => void;
  onConfirm: (hhmm: string) => void;
}) {
  const [h, m] = (value || '08:00').split(':').map(Number);
  const [hour, setHour] = useState(Number.isFinite(h) ? h : 8);
  const [minute, setMinute] = useState(Number.isFinite(m) ? m : 0);

  const hourLabel = hour % 12 === 0 ? 12 : hour % 12;
  const suffix = hour < 12 ? 'الصبح' : hour < 17 ? 'الظهر' : hour < 20 ? 'العصر' : 'بالليل';

  const step = (setter: (n: number) => void, current: number, delta: number, max: number) => {
    const next = (current + delta + max + 1) % (max + 1);
    setter(next);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={s.wrap}>
        <View style={s.card}>
          <Text style={s.title}>{title || 'اختار الوقت'}</Text>
          <Text style={s.big}>
            {hourLabel}:{String(minute).padStart(2, '0')} {suffix}
          </Text>

          <View style={s.row}>
            <Text style={s.colLabel}>الساعة</Text>
            <View style={s.stepper}>
              <Pressable onPress={() => step(setHour, hour, -1, 23)} style={s.stepBtn} hitSlop={8}>
                <Text style={s.stepText}>−</Text>
              </Pressable>
              <Text style={s.stepValue}>{String(hour).padStart(2, '0')}</Text>
              <Pressable onPress={() => step(setHour, hour, 1, 23)} style={s.stepBtn} hitSlop={8}>
                <Text style={s.stepText}>+</Text>
              </Pressable>
            </View>
          </View>

          <View style={s.row}>
            <Text style={s.colLabel}>الدقيقة</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((mm) => (
                <Pressable
                  key={mm}
                  onPress={() => setMinute(mm)}
                  style={[s.minute, minute === mm && s.minuteOn]}
                >
                  <Text style={[s.minuteText, minute === mm && s.minuteTextOn]}>{String(mm).padStart(2, '0')}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <PrimaryButton
            label="تمام"
            onPress={() => onConfirm(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`)}
          />
          <Pressable onPress={onCancel} style={s.cancel}>
            <Text style={s.cancelText}>إلغاء</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: 'rgba(22,35,44,0.45)', justifyContent: 'center', padding: 18 },
  card: { backgroundColor: '#fff', borderRadius: 22, padding: 20, ...shadow.card },
  title: { fontFamily: FONT, fontSize: 19, fontWeight: '800', color: C.text, textAlign: 'right', marginBottom: 6 },
  big: { fontFamily: FONT, fontSize: 34, fontWeight: '800', color: C.green, textAlign: 'center', marginBottom: 14 },
  row: { marginBottom: 14 },
  colLabel: { fontFamily: FONT, fontSize: 14, fontWeight: '700', color: C.sub, textAlign: 'right', marginBottom: 6 },
  stepper: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 18 },
  stepBtn: { width: 56, height: 56, borderRadius: 16, backgroundColor: C.tileBg, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: FONT, fontSize: 28, fontWeight: '800', color: C.green },
  stepValue: { fontFamily: FONT, fontSize: 30, fontWeight: '800', color: C.text, minWidth: 60, textAlign: 'center' },
  minute: { minWidth: 52, height: 44, borderRadius: 12, backgroundColor: C.tileBg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  minuteOn: { backgroundColor: C.green },
  minuteText: { fontFamily: FONT, fontSize: 16, fontWeight: '700', color: C.text },
  minuteTextOn: { color: '#fff' },
  cancel: { marginTop: 8, height: 44, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.sub },
});
