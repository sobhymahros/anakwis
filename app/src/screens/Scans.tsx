import React, { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { C, FONT, shadow } from '../theme';
import { Icon } from '../icons';
import { Screen, DetailHeader, Card, PrimaryButton } from '../components/ui';
import { PhotoCapture } from '../components/PhotoCapture';
import { clockLabel, dateLabel } from '../dates';
import type { ScanEntry } from '../store';

/** الأشعة والتحاليل: a photo of the paper, its type, and what it says. */
export function Scans({
  scans,
  onBack,
  onAdd,
  onDelete,
}: {
  scans: ScanEntry[];
  onBack: () => void;
  onAdd: (entry: Omit<ScanEntry, 'id' | 'at'>) => void;
  onDelete: (id: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<'scan' | 'test'>('test');
  const [type, setType] = useState('');
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [camera, setCamera] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setType('');
    setText('');
    setPhoto(undefined);
    setError('');
  };

  return (
    <Screen>
      <DetailHeader title="الأشعة والتحاليل" sub={`${scans.length} مسجل`} onBack={onBack} />

      {scans.length === 0 ? (
        <Card style={{ marginTop: 10, padding: 18, alignItems: 'center' }}>
          <View style={s.emptyIcon}>
            <Icon name="scan" size={26} color={C.green} sw={2.1} />
          </View>
          <Text style={s.emptyTitle}>مفيش أشعة ولا تحاليل لسه</Text>
          <Text style={s.emptyBody}>صوّر الورقة أو اكتب نوعها، والتقرير هيطلع بيها للدكتور.</Text>
        </Card>
      ) : (
        scans.map((sc) => (
          <Card key={sc.id} style={{ marginTop: 9, padding: 14 }}>
            <View style={s.row}>
              <View style={[s.badge, sc.kind === 'scan' ? { backgroundColor: '#E7F1F8' } : { backgroundColor: C.greenTint }]}>
                <Icon name={sc.kind === 'scan' ? 'xray' : 'flask'} size={16} color={sc.kind === 'scan' ? '#2C6E9B' : C.green} sw={2.2} />
              </View>
              <View style={{ flex: 1, flexShrink: 1 }}>
                <Text style={s.type}>{sc.type || (sc.kind === 'scan' ? 'أشعة' : 'تحليل')}</Text>
                <Text style={s.meta}>
                  {dateLabel(new Date(sc.at))} · {clockLabel(new Date(sc.at))}
                </Text>
              </View>
              <Pressable onPress={() => onDelete(sc.id)} hitSlop={8} style={s.del}>
                <Text style={s.delText}>امسح</Text>
              </Pressable>
            </View>
            {!!sc.text && <Text style={s.text}>{sc.text}</Text>}
            {!!sc.photo && <Image source={{ uri: sc.photo }} style={s.photo} />}
          </Card>
        ))
      )}

      <Pressable onPress={() => setAdding(true)} style={s.add}>
        <Icon name="plus" size={18} color={C.green} sw={2.4} />
        <Text style={s.addText}>ضيف أشعة أو تحليل</Text>
      </Pressable>

      <Modal visible={adding} transparent animationType="slide" onRequestClose={() => setAdding(false)}>
        <View style={s.overlay}>
          <View style={s.modal}>
            <Text style={s.modalTitle}>أشعة أو تحليل</Text>
            <View style={s.chips}>
              <Pressable onPress={() => setKind('test')} style={[s.chip, kind === 'test' && s.chipOn]}>
                <Text style={[s.chipText, kind === 'test' && s.chipTextOn]}>تحليل</Text>
              </Pressable>
              <Pressable onPress={() => setKind('scan')} style={[s.chip, kind === 'scan' && s.chipOn]}>
                <Text style={[s.chipText, kind === 'scan' && s.chipTextOn]}>أشعة</Text>
              </Pressable>
            </View>
            <TextInput
              value={type}
              onChangeText={setType}
              placeholder={kind === 'scan' ? 'نوع الأشعة (مثال: أشعة صدر)' : 'نوع التحليل (مثال: صورة دم كاملة)'}
              placeholderTextColor={C.sub}
              style={s.input}
              textAlign="right"
            />
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="النتيجة أو اللي مكتوب في التقرير"
              placeholderTextColor={C.sub}
              style={[s.input, { height: 96, paddingTop: 12 }]}
              multiline
              textAlign="right"
            />
            <Pressable onPress={() => setCamera(true)} style={s.cameraBtn}>
              <Icon name="camera" size={18} color={C.green} sw={2.2} />
              <Text style={s.cameraText}>{photo ? 'صورة اتاخدت · صوّر تاني' : 'صوّر الورقة'}</Text>
            </Pressable>
            {!!photo && <Image source={{ uri: photo }} style={[s.photo, { marginTop: 10 }]} />}
            {!!error && <Text style={s.error}>{error}</Text>}
            <PrimaryButton
              label="احفظ"
              onPress={() => {
                if (!type.trim() && !photo) return setError('اكتب النوع أو صوّر الورقة');
                onAdd({ kind, type: type.trim(), text: text.trim(), photo });
                reset();
                setAdding(false);
              }}
            />
            <Pressable onPress={() => { reset(); setAdding(false); }} style={s.cancel}>
              <Text style={s.cancelText}>إلغاء</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <PhotoCapture
        visible={camera}
        onClose={() => setCamera(false)}
        onPhoto={(uri) => {
          setPhoto(uri);
          setCamera(false);
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  badge: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  type: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text, textAlign: 'right' },
  meta: { fontFamily: FONT, fontSize: 12.5, color: C.sub, textAlign: 'right', marginTop: 2 },
  del: { paddingHorizontal: 10, height: 30, borderRadius: 9, backgroundColor: '#FDECE9', alignItems: 'center', justifyContent: 'center' },
  delText: { fontFamily: FONT, fontSize: 12.5, fontWeight: '800', color: '#B3261E' },
  text: { fontFamily: FONT, fontSize: 14, color: C.text, textAlign: 'right', marginTop: 10, lineHeight: 22 },
  photo: { width: '100%', height: 170, borderRadius: 12, marginTop: 10, backgroundColor: C.tileBg },
  add: { marginTop: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, height: 54, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.divider },
  addText: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.green },
  emptyIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: C.greenTint, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  emptyTitle: { fontFamily: FONT, fontSize: 16.5, fontWeight: '800', color: C.text, textAlign: 'center' },
  emptyBody: { fontFamily: FONT, fontSize: 13.5, color: C.sub, textAlign: 'center', marginTop: 6, lineHeight: 21 },
  overlay: { flex: 1, backgroundColor: 'rgba(22,35,44,0.45)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#fff', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: 26, ...shadow.card },
  modalTitle: { fontFamily: FONT, fontSize: 21, fontWeight: '800', color: C.text, textAlign: 'right', marginBottom: 8 },
  chips: { flexDirection: 'row-reverse', gap: 8, marginBottom: 10 },
  chip: { paddingHorizontal: 18, height: 44, borderRadius: 12, backgroundColor: C.tileBg, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: C.green },
  chipText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.text },
  chipTextOn: { color: '#fff' },
  input: { minHeight: 54, borderRadius: 14, borderWidth: 1.5, borderColor: C.divider, paddingHorizontal: 14, fontFamily: FONT, fontSize: 16, color: C.text, marginBottom: 10 },
  cameraBtn: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, borderRadius: 14, borderWidth: 1.5, borderColor: C.green, borderStyle: 'dashed' },
  cameraText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.green },
  error: { fontFamily: FONT, fontSize: 13.5, color: '#B3261E', textAlign: 'right', marginTop: 8, fontWeight: '700' },
  cancel: { marginTop: 8, height: 44, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.sub },
});
