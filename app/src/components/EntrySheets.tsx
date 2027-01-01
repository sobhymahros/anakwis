import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { C, FONT, shadow } from '../theme';
import { Icon } from '../icons';
import { PrimaryButton } from './ui';
import { TimePicker } from './TimePicker';
import { PhotoCapture } from './PhotoCapture';
import { READING_DEFS, READING_ORDER, parseReading, type ReadingKind } from '../data/readings';
import { timeLabel } from '../alarm-time';
import type { Checkins } from '../store';
import { readPhoto } from '../ocr';

/* ------------------------------------------------------------------ shell */

function Sheet({
  visible,
  title,
  sub,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  sub?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          <View style={s.head}>
            <Pressable onPress={onClose} style={s.close} hitSlop={10}>
              <Text style={s.closeText}>✕</Text>
            </Pressable>
            <View style={{ flexShrink: 1 }}>
              <Text style={s.title}>{title}</Text>
              {!!sub && <Text style={s.sub}>{sub}</Text>}
            </View>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/* ------------------------------------------------------------------ reading */

export type ReadingDraft = { kind: ReadingKind; value: string; photo?: string };

export function ReadingSheet({
  visible,
  initialKind = 'pressure',
  onClose,
  onSave,
}: {
  visible: boolean;
  initialKind?: ReadingKind;
  onClose: () => void;
  onSave: (r: ReadingDraft) => void;
}) {
  const [kind, setKind] = useState<ReadingKind>(initialKind);
  const [value, setValue] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [error, setError] = useState('');
  const [camera, setCamera] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState('');
  const def = READING_DEFS[kind];

  const reset = () => {
    setValue('');
    setPhoto(undefined);
    setError('');
    setScanNote('');
  };

  const onPhoto = async (uri: string) => {
    setPhoto(uri);
    setCamera(false);
    setScanning(true);
    setScanNote('بنقرا الرقم من الصورة…');
    const res = await readPhoto(kind, uri);
    setScanning(false);
    if (res.value) {
      setValue(res.value);
      setScanNote(`القراءة اللي شفناها في الصورة: ${res.value} — راجعها قبل الحفظ`);
    } else {
      setScanNote('مقدرناش نقرا الرقم من الصورة. اكتبه بإيدك، والصورة هتفضل معاك.');
    }
  };

  const save = () => {
    const parsed = parseReading(kind, value);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    onSave({ kind, value: parsed.value, photo });
    reset();
  };

  return (
    <Sheet visible={visible} title="سجّل قراءة" sub="اكتب الرقم زي ما هو على جهاز القياس" onClose={() => { reset(); onClose(); }}>
      <View style={s.chips}>
        {READING_ORDER.map((k) => (
          <Pressable
            key={k}
            onPress={() => { setKind(k); setError(''); setValue(''); }}
            style={[s.chip, kind === k && s.chipOn]}
          >
            <Text style={[s.chipText, kind === k && s.chipTextOn]}>{READING_DEFS[k].label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.cameraRow}>
        <Pressable onPress={() => setCamera(true)} style={s.cameraBtn}>
          <Icon name="camera" size={18} color={C.green} sw={2.2} />
          <Text style={s.cameraText}>{photo ? 'صورة اتاخدت · صوّر تاني' : 'صوّر جهاز القياس'}</Text>
        </Pressable>
      </View>

      {!!scanNote && <Text style={[s.hintLine, { color: C.green, fontWeight: '700' }]}>{scanning ? '...' : scanNote}</Text>}

      <TextInput
        value={value}
        onChangeText={(t) => { setValue(t); setError(''); setScanNote(''); }}
        placeholder={def.hint}
        placeholderTextColor={C.sub}
        keyboardType={kind === 'pressure' ? 'numbers-and-punctuation' : 'numeric'}
        style={s.input}
        textAlign="right"
      />
      <Text style={s.hintLine}>{def.normal}</Text>
      {!!error && <Text style={s.error}>{error}</Text>}

      <PrimaryButton label="احفظ القراءة" onPress={save} />
      <PhotoCapture
        visible={camera}
        onClose={() => setCamera(false)}
        onPhoto={onPhoto}
      />
    </Sheet>
  );
}

/* ------------------------------------------------------------------ food */

export function FoodSheet({
  visible,
  initialKind = 'food',
  slot,
  onClose,
  onSave,
}: {
  visible: boolean;
  initialKind?: 'food' | 'drink';
  /** the scheduled time this entry answers, when it was opened from a tile */
  slot?: string;
  onClose: () => void;
  onSave: (f: { kind: 'food' | 'drink'; text: string; slot?: string }) => void;
}) {
  const [kind, setKind] = useState<'food' | 'drink'>(initialKind);
  const [text, setText] = useState('');
  return (
    <Sheet
      visible={visible}
      title={kind === 'food' ? 'سجّل أكل' : 'سجّل شرب'}
      sub={slot ? `ميعاد ${timeLabel(slot)} — اكتب اللي أكلته أو شربته` : 'اكتب اللي أكلته أو شربته، ولو عايز تكتب حاجة اكتبها'}
      onClose={() => { setText(''); onClose(); }}
    >
      <View style={s.chips}>
        <Pressable onPress={() => setKind('food')} style={[s.chip, kind === 'food' && s.chipOn]}>
          <Text style={[s.chipText, kind === 'food' && s.chipTextOn]}>أكل</Text>
        </Pressable>
        <Pressable onPress={() => setKind('drink')} style={[s.chip, kind === 'drink' && s.chipOn]}>
          <Text style={[s.chipText, kind === 'drink' && s.chipTextOn]}>شرب</Text>
        </Pressable>
      </View>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={kind === 'food' ? 'مثال: فطار ورا الدوا' : 'مثال: كوباية مية'}
        placeholderTextColor={C.sub}
        style={s.input}
        textAlign="right"
      />
      <PrimaryButton
        label="احفظ"
        onPress={() => {
          const clean = text.trim();
          if (!clean) return;
          onSave({ kind, text: clean, slot });
          setText('');
        }}
      />
    </Sheet>
  );
}

/* ------------------------------------------------------------------ check-ins */

export function CheckinSheet({
  visible,
  initial,
  onClose,
  onSave,
}: {
  visible: boolean;
  initial: Checkins;
  onClose: () => void;
  onSave: (c: Checkins) => void;
}) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [times, setTimes] = useState<string[]>(initial.times.length ? initial.times : ['10:00']);
  const [editing, setEditing] = useState<number | null>(null);

  const setCount = (n: number) => {
    const next = [...times];
    while (next.length < n) next.push('12:00');
    while (next.length > n) next.pop();
    setTimes(next);
  };

  return (
    <Sheet visible={visible} title="مواعيد الفحص" sub="التطبيق يسألك «إنت كويس؟» في المواعيد دي" onClose={onClose}>
      <View style={s.toggleRow}>
        <Switch
          value={enabled}
          onValueChange={setEnabled}
          trackColor={{ true: C.green, false: '#D8DDD6' }}
          thumbColor="#fff"
        />
        <Text style={s.toggleText}>{enabled ? 'الفحص شغال' : 'الفحص مقفول'}</Text>
      </View>

      <Text style={s.label}>كام مرة في اليوم؟</Text>
      <View style={s.chips}>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <Pressable key={n} onPress={() => setCount(n)} style={[s.chip, times.length === n && s.chipOn]}>
            <Text style={[s.chipText, times.length === n && s.chipTextOn]}>{n}</Text>
          </Pressable>
        ))}
      </View>

      {times.map((t, i) => (
        <Pressable key={`${i}-${t}`} onPress={() => setEditing(i)} style={s.timeRow}>
          <Icon name="bell" size={16} color={C.green} sw={2.2} />
          <Text style={s.timeText}>المرة {i + 1}</Text>
          <Text style={s.timeValue}>{timeLabel(t)}</Text>
        </Pressable>
      ))}

      <PrimaryButton label="احفظ المواعيد" onPress={() => onSave({ ...initial, enabled, times: [...times].sort() })} />

      <TimePicker
        visible={editing !== null}
        value={editing !== null ? times[editing] : '10:00'}
        title={`المرة ${(editing ?? 0) + 1}`}
        onCancel={() => setEditing(null)}
        onConfirm={(hhmm) => {
          if (editing === null) return;
          const next = [...times];
          next[editing] = hhmm;
          setTimes(next);
          setEditing(null);
        }}
      />
    </Sheet>
  );
}

/* ------------------------------------------------------- reminder times */

export function ReminderTimesSheet({
  visible,
  title,
  times,
  counts = [1, 2, 3, 4, 5, 6, 7, 8],
  onClose,
  onSave,
}: {
  visible: boolean;
  title: string;
  times: string[];
  /** how many times a day the person may choose — food and drink offer 3 or 4 */
  counts?: number[];
  onClose: () => void;
  onSave: (times: string[]) => void;
}) {
  const [list, setList] = useState<string[]>(times.length ? times : ['08:00']);
  const [editing, setEditing] = useState<number | null>(null);

  const setCount = (n: number) => {
    const next = [...list];
    while (next.length < n) next.push('12:00');
    while (next.length > n) next.pop();
    setList(next);
  };

  return (
    <Sheet visible={visible} title={title} sub="التطبيق ينبّهك في المواعيد دي" onClose={onClose}>
      <Text style={s.label}>كام مرة في اليوم؟</Text>
      <View style={s.chips}>
        {counts.map((n) => (
          <Pressable key={n} onPress={() => setCount(n)} style={[s.chip, list.length === n && s.chipOn]}>
            <Text style={[s.chipText, list.length === n && s.chipTextOn]}>{n}</Text>
          </Pressable>
        ))}
      </View>
      {list.map((t, i) => (
        <Pressable key={`${i}-${t}`} onPress={() => setEditing(i)} style={s.timeRow}>
          <Icon name="bell" size={16} color={C.green} sw={2.2} />
          <Text style={s.timeText}>المرة {i + 1}</Text>
          <Text style={s.timeValue}>{timeLabel(t)}</Text>
        </Pressable>
      ))}
      <PrimaryButton label="احفظ المواعيد" onPress={() => onSave([...list].sort())} />
      <TimePicker
        visible={editing !== null}
        value={editing !== null ? list[editing] : '08:00'}
        title={`المرة ${(editing ?? 0) + 1}`}
        onCancel={() => setEditing(null)}
        onConfirm={(hhmm) => {
          if (editing === null) return;
          const next = [...list];
          next[editing] = hhmm;
          setList(next);
          setEditing(null);
        }}
      />
    </Sheet>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(22,35,44,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: 26, maxHeight: '88%' },
  head: { flexDirection: 'row-reverse', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 },
  close: { width: 34, height: 34, borderRadius: 12, backgroundColor: C.tileBg, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontFamily: FONT, fontSize: 16, color: C.sub, fontWeight: '800' },
  title: { fontFamily: FONT, fontSize: 21, fontWeight: '800', color: C.text, textAlign: 'right' },
  sub: { fontFamily: FONT, fontSize: 14, color: C.sub, textAlign: 'right', marginTop: 4, lineHeight: 21 },
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { paddingHorizontal: 16, height: 44, borderRadius: 12, backgroundColor: C.tileBg, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: C.green },
  chipText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.text },
  chipTextOn: { color: '#fff' },
  cameraRow: { marginTop: 12 },
  cameraBtn: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, borderRadius: 14, borderWidth: 1.5, borderColor: C.green, borderStyle: 'dashed' },
  cameraText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.green },
  input: { marginTop: 12, height: 58, borderRadius: 14, borderWidth: 1.5, borderColor: C.divider, paddingHorizontal: 14, fontFamily: FONT, fontSize: 22, fontWeight: '800', color: C.text, backgroundColor: '#fff' },
  hintLine: { fontFamily: FONT, fontSize: 13, color: C.sub, marginTop: 6, textAlign: 'right' },
  error: { fontFamily: FONT, fontSize: 14, color: '#B3261E', marginTop: 6, textAlign: 'right', fontWeight: '700' },
  toggleRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, paddingVertical: 6 },
  toggleText: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text },
  label: { fontFamily: FONT, fontSize: 14, fontWeight: '700', color: C.sub, textAlign: 'right', marginTop: 14 },
  timeRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, height: 54, borderRadius: 14, backgroundColor: C.tileBg, paddingHorizontal: 14, marginTop: 8 },
  timeText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.text },
  timeValue: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: C.green, marginRight: 'auto' },
});
