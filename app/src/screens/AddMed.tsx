import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Image, Platform, Modal } from 'react-native';
import { Screen, DetailHeader, Card, SectionTitle, Hint } from '../components/ui';
import { C, FONT } from '../theme';
import type { Med } from '../data/sample';
import { TimePicker } from '../components/TimePicker';
import { timeLabel } from '../alarm-time';

/** The five times an elderly patient actually takes medicine. */
const SLOTS: { time: string; label: string }[] = [
  { time: '08:00', label: '8 الصبح' },
  { time: '12:00', label: '12 الظهر' },
  { time: '14:00', label: '2 العصر' },
  { time: '20:00', label: '8 بالليل' },
  { time: '22:00', label: '10 بالليل' },
];

function labelOf(time: string) {
  return SLOTS.find((s) => s.time === time)?.label ?? time;
}

function slug(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^\w\u0600-\u06FF-]/g, '').slice(0, 24) || 'med';
}

/** «8 الصبح · لسه» أو «10 الصبح · اتاخد» — the line under the medicine name. */
function whenLine(times: string[], taken: boolean) {
  const label = [...times].sort().map(labelOf).join(' · ');
  return `${label} · ${taken ? 'اتاخد' : 'لسه'}`;
}

/**
 * Add a medicine by hand, or edit one that is already saved, including deleting it.
 * Nothing here decides a dose: the numbers come from the prescription the user reads.
 */
export function AddMed({
  existing,
  initial,
  onSave,
  onDelete,
  onBack,
}: {
  existing: Med[];
  initial?: Med | null;
  onSave: (m: Med) => void;
  onDelete?: (m: Med) => void;
  onBack: () => void;
}) {
  const editing = !!initial;
  const [name, setName] = useState(initial?.name ?? '');
  const [perDose, setPerDose] = useState(initial?.perDose ?? 1);
  const [perDay, setPerDay] = useState(initial?.perDay ?? 1);
  const [times, setTimes] = useState<string[]>(initial?.times?.length ? [...initial.times] : ['08:00']);
  const [remaining, setRemaining] = useState(initial?.remaining ?? 30);
  const [photo, setPhoto] = useState<string | null>(initial?.photo ?? null);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingTime, setEditingTime] = useState<number | null>(null);

  const setCount = (n: number) => {
    setPerDay(n);
    const next = [...times];
    while (next.length < n) next.push(SLOTS[next.length]?.time ?? '20:00');
    setTimes(next.slice(0, n));
  };

  const pickPhoto = async () => {
    try {
      const picker = require('expo-image-picker');
      const perm = await picker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        const lib = await picker.requestMediaLibraryPermissionsAsync();
        if (!lib.granted) return;
        const res = await picker.launchImageLibraryAsync({ quality: 0.6 });
        if (!res.canceled && res.assets?.[0]?.uri) setPhoto(res.assets[0].uri);
        return;
      }
      const res = await picker.launchCameraAsync({ quality: 0.6 });
      if (!res.canceled && res.assets?.[0]?.uri) setPhoto(res.assets[0].uri);
    } catch {
      /* camera is optional: the manual fields are the real path */
    }
  };

  const save = () => {
    const clean = name.trim();
    if (clean.length < 2) return setError('اكتب اسم الدوا');
    const duplicate = existing.some((m) => m.name.trim() === clean && m.id !== initial?.id);
    if (duplicate) return setError('الدوا ده مضاف بالفعل');
    const sorted = [...times].sort();
    const med: Med = {
      id: initial?.id ?? `${slug(clean)}-${Date.now().toString(36)}`,
      name: clean,
      when: whenLine(sorted, initial?.taken ?? false),
      taken: initial?.taken ?? false,
      remaining: Math.max(0, remaining),
      perDose,
      perDay,
      times: sorted,
      ...(photo ? { photo } : {}),
    } as Med;
    onSave(med);
  };

  return (
    <Screen>
      <DetailHeader
        title={editing ? 'تعديل الدوا' : 'إضافة دوا'}
        sub={editing ? 'غيّر اللي عايزه واحفظ' : 'اكتبه من الروشتة زي ما هي'}
        onBack={onBack}
      />

      <Card style={{ marginTop: 14 }}>
        <SectionTitle>اسم الدوا</SectionTitle>
        <TextInput
          style={s.input}
          value={name}
          onChangeText={(v) => {
            setName(v);
            setError('');
          }}
          placeholder="اسم الدوا زي ما هو مكتوب في الروشتة"
          placeholderTextColor={C.sub}
          textAlign="right"
        />

        <SectionTitle>الجرعة في المرة</SectionTitle>
        <View style={s.chips}>
          {[1, 2, 3].map((n) => (
            <Pressable key={n} onPress={() => setPerDose(n)} style={[s.chip, perDose === n && s.chipOn]}>
              <Text style={[s.chipText, perDose === n && s.chipTextOn]}>{n === 1 ? 'قرص' : n === 2 ? 'قرصين' : '3 أقراص'}</Text>
            </Pressable>
          ))}
        </View>

        <SectionTitle>كام مرة في اليوم</SectionTitle>
        <View style={s.chips}>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Pressable key={n} onPress={() => setCount(n)} style={[s.chip, perDay === n && s.chipOn]}>
              <Text style={[s.chipText, perDay === n && s.chipTextOn]}>{n === 1 ? 'مرة' : n === 2 ? 'مرتين' : `${n} مرات`}</Text>
            </Pressable>
          ))}
        </View>

        {times.map((t, i) => (
          <Pressable
            key={i}
            onPress={() => setEditingTime(i)}
            style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', height: 54, borderRadius: 14, backgroundColor: C.tileBg, paddingHorizontal: 14, marginTop: 8 }}
          >
            <Text style={{ fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.text }}>
              {perDay === 1 ? 'الميعاد' : `المرة ${i + 1}`}
            </Text>
            <Text style={{ fontFamily: FONT, fontSize: 15, fontWeight: '800', color: C.green }}>{timeLabel(t)}</Text>
          </Pressable>
        ))}

        <SectionTitle>كام قرص في العلبة</SectionTitle>
        <View style={s.stepper}>
          <Pressable style={s.stepBtn} onPress={() => setRemaining((r) => Math.max(0, r - 10))}>
            <Text style={s.stepText}>−</Text>
          </Pressable>
          <Text style={s.stepValue}>{remaining}</Text>
          <Pressable style={s.stepBtn} onPress={() => setRemaining((r) => r + 10)}>
            <Text style={s.stepText}>+</Text>
          </Pressable>
        </View>

        {Platform.OS !== 'web' && (
          <Pressable style={s.photoRow} onPress={pickPhoto}>
            <Text style={s.photoText}>{photo ? 'صورة العلبة اتضافت' : 'صوّر العلبة (اختياري)'}</Text>
            {photo ? <Image source={{ uri: photo }} style={s.thumb} /> : null}
          </Pressable>
        )}

        {!!error && <Text style={s.error}>{error}</Text>}
      </Card>

      <Pressable style={s.save} onPress={save}>
        <Text style={s.saveText}>{editing ? 'احفظ التعديل' : 'احفظ الدوا'}</Text>
      </Pressable>

      {editing && onDelete ? (
        <Pressable style={s.delete} onPress={() => setConfirmDelete(true)}>
          <Text style={s.deleteText}>امسح الدوا</Text>
        </Pressable>
      ) : null}

      <TimePicker
        visible={editingTime !== null}
        value={editingTime !== null ? times[editingTime] : '08:00'}
        title={editingTime !== null && perDay > 1 ? `المرة ${editingTime + 1}` : 'الميعاد'}
        onCancel={() => setEditingTime(null)}
        onConfirm={(hhmm) => {
          if (editingTime === null) return;
          const next = [...times];
          next[editingTime] = hhmm;
          setTimes(next);
          setEditingTime(null);
        }}
      />

      {confirmDelete ? (
        <Modal transparent visible animationType="fade" onRequestClose={() => setConfirmDelete(false)}>
          <View style={s.overlay}>
          <View style={s.confirmCard}>
            <Text style={s.confirmTitle}>تمسح «{initial?.name}»؟</Text>
            <Text style={s.confirmBody}>هيتشال من القايمة ومن التقرير، ومواعيده هتقف.</Text>
            <View style={s.confirmRow}>
              <Pressable
                style={[s.confirmBtn, { backgroundColor: C.red }]}
                onPress={() => {
                  if (initial && onDelete) onDelete(initial);
                }}
              >
                <Text style={[s.confirmText, { color: '#fff' }]}>أيوة، امسح</Text>
              </Pressable>
              <Pressable style={[s.confirmBtn, s.confirmCancel]} onPress={() => setConfirmDelete(false)}>
                <Text style={[s.confirmText, { color: C.onLight }]}>رجوع</Text>
              </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      <Hint>لو فيه تعارض مع دوا تاني، هيظهرلك تحذير بعد الحفظ. الدوا بيتحفظ عادي في كل الأحوال.</Hint>
    </Screen>
  );
}

const s = StyleSheet.create({
  input: {
    fontFamily: FONT,
    fontSize: 18,
    color: C.text,
    backgroundColor: C.tileBg,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 10,
  },
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: C.tileBg, borderWidth: 1, borderColor: C.divider },
  chipOn: { backgroundColor: C.greenTint, borderColor: C.green },
  chipText: { fontFamily: FONT, fontSize: 15, color: C.onLight },
  chipTextOn: { color: C.green, fontWeight: '700' },
  stepper: { flexDirection: 'row-reverse', alignItems: 'center', gap: 18, marginTop: 10 },
  stepBtn: { width: 46, height: 46, borderRadius: 14, backgroundColor: C.tileBg, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: FONT, fontSize: 24, color: C.text },
  stepValue: { fontFamily: FONT, fontSize: 24, fontWeight: '700', color: C.text, minWidth: 54, textAlign: 'center' },
  photoRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, paddingVertical: 12 },
  photoText: { fontFamily: FONT, fontSize: 16, color: C.green, fontWeight: '700' },
  thumb: { width: 54, height: 54, borderRadius: 12 },
  error: { fontFamily: FONT, fontSize: 14, color: C.red, textAlign: 'right', marginTop: 12 },
  save: { backgroundColor: C.green, borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 18 },
  saveText: { fontFamily: FONT, fontSize: 18, fontWeight: '700', color: '#fff' },
  delete: { marginTop: 12, borderRadius: 16, paddingVertical: 14, alignItems: 'center', borderWidth: 1.5, borderColor: '#F3C9C2', backgroundColor: '#fff' },
  deleteText: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.red },
  confirmTitle: { fontFamily: FONT, fontSize: 17, fontWeight: '800', color: C.text, textAlign: 'right' },
  confirmBody: { fontFamily: FONT, fontSize: 13.5, fontWeight: '700', color: C.onLight, textAlign: 'right', marginTop: 6, lineHeight: 20 },
  confirmRow: { flexDirection: 'row-reverse', gap: 9, marginTop: 12 },
  confirmBtn: { flex: 1, height: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  confirmCancel: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E2E6DE' },
  confirmText: { fontFamily: FONT, fontSize: 15.5, fontWeight: '800' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(22,35,44,0.45)', justifyContent: 'flex-end', zIndex: 60 },
  confirmCard: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 26 },
});
