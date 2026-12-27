import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Modal, ScrollView } from 'react-native';
import { C, FONT } from '../theme';
import type { Reading } from '../data/sample';
import type { FoodEntry } from '../store';
import { clockLabel, todayLabel } from '../dates';

/** The four readings a patient actually writes down. Nothing is calculated here. */
const READING_KINDS: { key: string; label: string; unit: string; icon: Reading['icon']; color: string; hint: string }[] = [
  { key: 'bp', label: 'الضغط', unit: 'مم زئبق', icon: 'heart', color: C.red, hint: 'مثال: 120/80' },
  { key: 'sugar', label: 'السكر', unit: 'mg/dl', icon: 'drop', color: C.amber, hint: 'مثال: 110' },
  { key: 'oxygen', label: 'الأكسجين', unit: '%', icon: 'pulse', color: C.blue, hint: 'مثال: 97' },
  { key: 'pulse', label: 'النبض', unit: 'في الدقيقة', icon: 'heart', color: C.green, hint: 'مثال: 76' },
];

function Sheet({
  visible,
  title,
  sub,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  sub: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>{title}</Text>
          <Text style={s.sub}>{sub}</Text>
          <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ paddingBottom: 6 }}>
            {children}
          </ScrollView>
          <Pressable style={s.close} onPress={onClose}>
            <Text style={s.closeText}>إلغاء</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

/** «سجّل قراءة»: the patient types the number they read on their own device. */
export function ReadingSheet({
  visible,
  onClose,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (r: Reading) => void;
}) {
  const [kind, setKind] = useState(READING_KINDS[0].key);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const picked = READING_KINDS.find((k) => k.key === kind) ?? READING_KINDS[0];

  const save = () => {
    const clean = value.trim().replace(/[^\d/.]/g, '');
    if (!clean) return setError('اكتب القراءة زي ما هي على الجهاز');
    const reading: Reading = {
      label: picked.label,
      value: clean,
      unit: picked.unit,
      at: `${todayLabel()} · ${clockLabel()}`,
      icon: picked.icon,
      color: picked.color,
    };
    setValue('');
    setError('');
    onSave(reading);
  };

  return (
    <Sheet visible={visible} title="سجّل قراءة" sub="اكتب الرقم زي ما هو على جهاز القياس" onClose={onClose}>
      <View style={s.chips}>
        {READING_KINDS.map((k) => (
          <Pressable key={k.key} onPress={() => { setKind(k.key); setError(''); }} style={[s.chip, kind === k.key && s.chipOn]}>
            <Text style={[s.chipText, kind === k.key && s.chipTextOn]}>{k.label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.label}>{picked.label}</Text>
      <TextInput
        value={value}
        onChangeText={(v) => { setValue(v); setError(''); }}
        placeholder={picked.hint}
        placeholderTextColor="#9AA6A0"
        keyboardType="numbers-and-punctuation"
        style={s.input}
      />
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable style={s.primary} onPress={save}>
        <Text style={s.primaryText}>احفظ القراءة</Text>
      </Pressable>
      <Text style={s.foot}>القراءة بتتحفظ على الموبايل بس، ومحدش بيتنبّه لوحده.</Text>
    </Sheet>
  );
}

/** «سجّل أكل أو شرب»: a short note the patient writes, kept for the report. */
export function FoodSheet({
  visible,
  onClose,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (f: FoodEntry) => void;
}) {
  const [kind, setKind] = useState<'food' | 'drink'>('food');
  const [text, setText] = useState('');

  const save = () => {
    const clean = text.trim();
    const entry: FoodEntry = {
      id: `${Date.now()}`,
      kind,
      text: clean,
      at: `${todayLabel()} · ${clockLabel()}`,
    };
    setText('');
    onSave(entry);
  };

  return (
    <Sheet
      visible={visible}
      title="سجّل أكل أو شرب"
      sub="سجّل اللي أكلته أو شربته، ولو عايز تكتب حاجة اكتبها"
      onClose={onClose}
    >
      <View style={s.chips}>
        <Pressable onPress={() => setKind('food')} style={[s.chip, kind === 'food' && s.chipOn]}>
          <Text style={[s.chipText, kind === 'food' && s.chipTextOn]}>أكل</Text>
        </Pressable>
        <Pressable onPress={() => setKind('drink')} style={[s.chip, kind === 'drink' && s.chipOn]}>
          <Text style={[s.chipText, kind === 'drink' && s.chipTextOn]}>شرب</Text>
        </Pressable>
      </View>
      <Text style={s.label}>تفاصيل (اختياري)</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={kind === 'food' ? 'مثال: فطار ورا الدوا' : 'مثال: كوباية مية'}
        placeholderTextColor="#9AA6A0"
        style={s.input}
      />
      <Pressable style={s.primary} onPress={save}>
        <Text style={s.primaryText}>احفظ</Text>
      </Pressable>
      <Text style={s.foot}>بيتحفظ على الموبايل بس، ومفيش تنبيه تلقائي بفاصل الأكل.</Text>
    </Sheet>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(18,32,26,.42)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  sheet: { width: '100%', maxWidth: 430, backgroundColor: '#fff', borderRadius: 20, padding: 18 },
  title: { fontSize: 21, fontWeight: '800', color: C.text, fontFamily: FONT, textAlign: 'right' },
  sub: { fontSize: 13.5, color: C.sub, fontFamily: FONT, textAlign: 'right', marginTop: 6, lineHeight: 21 },
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#F1F3EE', borderWidth: 1.5, borderColor: '#E2E6DE' },
  chipOn: { backgroundColor: C.greenTint, borderColor: C.green },
  chipText: { fontSize: 15, fontWeight: '800', color: C.onLight, fontFamily: FONT },
  chipTextOn: { color: C.green },
  label: { fontSize: 13.5, fontWeight: '800', color: C.sub, fontFamily: FONT, textAlign: 'right', marginTop: 16 },
  input: { marginTop: 7, height: 48, borderRadius: 12, borderWidth: 1.5, borderColor: '#E2E6DE', paddingHorizontal: 12, fontSize: 17, color: C.text, fontFamily: FONT, textAlign: 'right' },
  error: { fontSize: 13, color: C.red, fontFamily: FONT, textAlign: 'right', marginTop: 7 },
  primary: { marginTop: 16, height: 54, borderRadius: 14, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 18, fontWeight: '800', color: '#fff', fontFamily: FONT },
  foot: { fontSize: 12.5, color: C.sub, fontFamily: FONT, textAlign: 'right', marginTop: 10, lineHeight: 19 },
  step: { width: 46, height: 42, borderRadius: 12, backgroundColor: '#F1F3EE', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#E2E6DE' },
  stepText: { fontSize: 22, fontWeight: '800', color: C.green, fontFamily: FONT },
  gapValue: { fontSize: 16, fontWeight: '800', color: C.text, fontFamily: FONT, minWidth: 90, textAlign: 'center' },
  close: { marginTop: 12, height: 44, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 15, fontWeight: '800', color: C.sub, fontFamily: FONT },
});

/** «مواعيد الفحص»: the times the app should ask, and the window it must stay silent. */
const CHECK_TIMES = ['08:00', '10:00', '12:00', '14:00', '18:00', '20:00'];
const QUIET = ['21:00', '22:00', '23:00', '00:00', '06:00', '07:00', '08:00'];

function timeLabel(t: string) {
  const [h] = t.split(':').map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  const suffix = h < 12 ? 'الصبح' : h < 17 ? 'الظهر' : h < 20 ? 'العصر' : 'بالليل';
  return `${hour} ${suffix}`;
}

export function CheckinSheet({
  visible,
  onClose,
  onSave,
  initial,
  gapMinutes,
  onGapChange,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (c: { enabled: boolean; times: string[]; quietStart: string; quietEnd: string }) => void;
  initial: { enabled: boolean; times: string[]; quietStart: string; quietEnd: string };
  gapMinutes: number;
  onGapChange: (n: number) => void;
}) {
  const [times, setTimes] = useState<string[]>(initial.times);
  const [quietStart, setQuietStart] = useState(initial.quietStart);
  const [quietEnd, setQuietEnd] = useState(initial.quietEnd);
  const [enabled, setEnabled] = useState(initial.enabled);

  // The sheet stays mounted between openings, so it has to take the saved values each time
  // it opens; otherwise it shows whatever was there on the first render, even after saving.
  useEffect(() => {
    if (!visible) return;
    setTimes(initial.times);
    setQuietStart(initial.quietStart);
    setQuietEnd(initial.quietEnd);
    setEnabled(initial.enabled);
  }, [visible, initial]);

  const toggle = (t: string) => setTimes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t].sort()));

  return (
    <Sheet
      visible={visible}
      title="مواعيد الفحص"
      sub="التطبيق يسألك «إنت كويس؟» في المواعيد دي، ويسكت خالص في وقت النوم"
      onClose={onClose}
    >
      <Pressable onPress={() => setEnabled(!enabled)} style={[s.chip, enabled && s.chipOn, { alignSelf: 'flex-end', marginTop: 12 }]}>
        <Text style={[s.chipText, enabled && s.chipTextOn]}>{enabled ? 'الفحص شغال' : 'الفحص مقفول'}</Text>
      </Pressable>

      <Text style={s.label}>مواعيد الفحص</Text>
      <View style={s.chips}>
        {CHECK_TIMES.map((t) => (
          <Pressable key={t} onPress={() => toggle(t)} style={[s.chip, times.includes(t) && s.chipOn]}>
            <Text style={[s.chipText, times.includes(t) && s.chipTextOn]}>{timeLabel(t)}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={s.label}>وقت النوم: من</Text>
      <View style={s.chips}>
        {QUIET.map((t) => (
          <Pressable key={`qs-${t}`} onPress={() => setQuietStart(t)} style={[s.chip, quietStart === t && s.chipOn]}>
            <Text style={[s.chipText, quietStart === t && s.chipTextOn]}>{timeLabel(t)}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={s.label}>لحد</Text>
      <View style={s.chips}>
        {QUIET.map((t) => (
          <Pressable key={`qe-${t}`} onPress={() => setQuietEnd(t)} style={[s.chip, quietEnd === t && s.chipOn]}>
            <Text style={[s.chipText, quietEnd === t && s.chipTextOn]}>{timeLabel(t)}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={s.label}>الفاصل بين الأكل والدوا</Text>
      <View style={[s.chips, { alignItems: 'center' }]}>
        <Pressable onPress={() => onGapChange(Math.max(0, gapMinutes - 15))} style={s.step}>
          <Text style={s.stepText}>−</Text>
        </Pressable>
        <Text style={s.gapValue}>{gapMinutes} دقيقة</Text>
        <Pressable onPress={() => onGapChange(Math.min(180, gapMinutes + 15))} style={s.step}>
          <Text style={s.stepText}>+</Text>
        </Pressable>
      </View>

      <Pressable style={s.primary} onPress={() => onSave({ enabled, times: times.slice().sort(), quietStart, quietEnd })}>
        <Text style={s.primaryText}>احفظ المواعيد</Text>
      </Pressable>
      <Text style={s.foot}>
        على الموبايل، التنبيهات دي بتشتغل من التطبيق نفسه بدون سيرفر، وبتسكت جوه وقت النوم. على المتصفح مفيش تنبيه بيوصل والتطبيق مقفول.
      </Text>
    </Sheet>
  );
}
