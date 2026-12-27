import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, Modal, ScrollView } from 'react-native';
import { Icon } from '../icons';
import { C, FONT, shadow } from '../theme';
import { Screen, StatusBarRow, DetailHeader, Card, Chip, PrimaryButton, GhostButton, Hint } from '../components/ui';
import { interactionCards, CHOICE_LABEL, type Med, type Choice, type Reading } from '../data/sample';
import type { EmergencyEvent } from '../store';
import { clockLabel, dateLabel } from '../dates';
import { exportReport, shareReportToWhatsApp } from '../report/pdf';
import { todayLabel } from '../dates';

/**
 * The report — the patient's entry point to the document for the doctor (r3-06 / r14-01).
 * Every number on this screen and inside the PDF comes from what the user entered.
 * When there is nothing entered, it says so instead of filling a figure.
 */
export function Report({ onBack, meds = [], choices = {}, readings = [], events = [], patientName = '', onNameChange }: {
  onBack?: () => void;
  meds?: Med[];
  choices?: Record<string, Choice>;
  readings?: Reading[];
  events?: EmergencyEvent[];
  patientName?: string;
  onNameChange?: (name: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [period, setPeriod] = useState(0);
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState(false);
  const periods = ['آخر شهر', '3 شهور', 'آخر سنة'];

  const runExport = async () => {
    setBusy(true);
    const res = await exportReport({ meds, choices, readings, events, patientName });
    setBusy(false);
    setNote(
      res === 'failed'
        ? 'معرفناش نجهّز الملف، جرّب تاني'
        : res === 'printed'
          ? 'اتفتح نافذة الطباعة، اختار حفظ PDF'
          : 'التقرير جاهز، اختار فين تحفظه',
    );
  };

  const shareWhatsApp = async () => {
    setBusy(true);
    const res = await shareReportToWhatsApp({ meds, choices, readings, events, patientName });
    setBusy(false);
    setNote(
      res === 'shared'
        ? 'اختار واتساب من القائمة اللي فتحت، والملف هيروح مع الرسالة'
        : res === 'opened'
          ? 'اتفتح واتساب برسالة فيها ملخص التقرير'
          : 'معرفناش نجهّز الملف، جرّب تاني',
    );
  };

  const warns = interactionCards(meds).map((c) => ({
    med: meds.find((m) => m.id === c.medId) as Med,
    w: { other: c.other },
  }));

  const inside = [
    meds.length ? 'الأدوية ومواعيدها' : null,
    readings.length ? 'القراءات' : null,
    warns.length ? 'تنبيهات التعارض' : null,
    events.length ? 'أحداث «الحقوني» و«أنا تعبان»' : null,
  ].filter(Boolean) as string[];

  const eventLabel = (k: EmergencyEvent['kind']) => (k === 'sos' ? 'ضغط «الحقوني»' : 'قال إنه تعبان');
  const eventTime = (at: string) => {
    const d = new Date(at);
    return `${dateLabel(d)} · ${clockLabel(d)}`;
  };

  return (
    <Screen>
      <StatusBarRow />
      <DetailHeader title="التقرير" sub="جاهز للدكتور في أي وقت" onBack={onBack} />

      <Card style={{ marginTop: 9, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 }}>
        <Text style={s.cardTitle}>اسم المريض</Text>
        <TextInput
          style={s.input}
          value={patientName}
          onChangeText={(v) => onNameChange?.(v)}
          placeholder="اكتب الاسم زي ما تحب يظهر للدكتور"
          placeholderTextColor={C.sub}
          textAlign="right"
        />
        <Text style={s.nameHint}>لو سيبت الاسم فاضي، التقرير هيطلع من غير اسم.</Text>
      </Card>

      <View style={s.periods}>
        {periods.map((p, i) => {
          const active = i === period;
          return (
            <Pressable key={p} onPress={() => setPeriod(i)} style={[s.period, active && { backgroundColor: C.green, ...shadow.green }]}>
              <Text style={[s.periodText, active && { color: '#fff' }]}>{p}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={s.periodHint}>الفترة لسه مش بتغيّر التقرير. التقرير بيطلع بكل اللي مسجل دلوقتي.</Text>

      <Pressable style={[s.exportBtn, busy && { opacity: 0.6 }]} onPress={runExport} disabled={busy}>
        <Icon name="doc" size={18} color="#fff" sw={2.2} />
        <Text style={s.exportText}>{busy ? 'بنجهّز الملف…' : 'حمّل التقرير PDF'}</Text>
      </Pressable>
      {!!note && <Text style={s.note}>{note}</Text>}

      <Card style={{ marginTop: 9, paddingHorizontal: 16, paddingVertical: 13 }}>
        <View style={s.sumHead}>
          <Text style={s.cardTitle}>اللي في التقرير دلوقتي</Text>
          <Chip label={todayLabel()} />
        </View>
        <View style={s.sumRow}>
          <Text style={s.sumLabel}>أدوية</Text>
          <Text style={[s.sumValue, meds.length ? null : { color: C.sub }]}>{meds.length ? `${meds.length}` : 'مفيش'}</Text>
        </View>
        <View style={s.sumRow}>
          <Text style={s.sumLabel}>قراءات</Text>
          <Text style={[s.sumValue, readings.length ? null : { color: C.sub }]}>{readings.length ? `${readings.length}` : 'مفيش'}</Text>
        </View>
        <View style={s.sumRow}>
          <Text style={s.sumLabel}>تنبيهات تعارض</Text>
          <Text style={[s.sumValue, warns.length ? null : { color: C.sub }]}>{warns.length ? `${warns.length}` : 'مفيش'}</Text>
        </View>
        <View style={[s.sumRow, { borderBottomWidth: 0 }]}>
          <Text style={s.sumLabel}>أحداث طوارئ</Text>
          <Text style={[s.sumValue, events.length ? null : { color: C.sub }]}>{events.length ? `${events.length}` : 'مفيش'}</Text>
        </View>
        {meds.length === 0 && readings.length === 0 ? (
          <Text style={s.empty}>مفيش حاجة مسجلة لسه. ضيف دوا من الرئيسية، والتقرير هيتبني لوحده.</Text>
        ) : null}
      </Card>

      {warns.length > 0 ? (
        <Card style={{ marginTop: 9, paddingHorizontal: 15, paddingTop: 11, paddingBottom: 10 }}>
          <Text style={s.cardTitle}>تحذيرات تعارض الأدوية</Text>
          {warns.map(({ med, w }) => (
            <View key={med.id} style={s.row}>
              <Text style={s.rowText}>{med.name} مع {w.other}</Text>
              <Text style={s.rowChoice}>
                {choices[med.id] ? `قرار المريض: ${CHOICE_LABEL[choices[med.id]]}` : 'لسه ما اتقررش'}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {events.length > 0 ? (
        <Card style={{ marginTop: 9, paddingHorizontal: 15, paddingTop: 11, paddingBottom: 10 }}>
          <Text style={s.cardTitle}>الأحداث</Text>
          {[...events].reverse().slice(0, 20).map((e) => (
            <View key={e.id} style={s.row}>
              <Text style={s.rowText}>{eventLabel(e.kind)}</Text>
              <Text style={s.rowMeta}>{eventTime(e.at)}</Text>
              <Text style={s.rowChoice}>{e.calledAt ? 'اتصل بحد' : 'ما اتصلش'}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <Card style={{ marginTop: 9, paddingHorizontal: 15, paddingTop: 11, paddingBottom: 10 }}>
        <Text style={s.cardTitle}>اللي جوّاه</Text>
        {inside.length === 0 ? (
          <Text style={s.empty}>مفيش أقسام لسه، لأن مفيش بيانات.</Text>
        ) : (
          inside.map((c) => (
            <View key={c} style={s.row}>
              <Text style={s.rowText}>{c}</Text>
            </View>
          ))
        )}
      </Card>

      <View style={{ flex: 1 }} />
      <PrimaryButton label="معاينة التقرير" icon="doc" height={62} onPress={() => setPreview(true)} />
      <View style={{ flexDirection: 'row-reverse', gap: 9, marginTop: 9 }}>
        <GhostButton label="واتساب" icon="whats" style={{ flex: 1 }} onPress={shareWhatsApp} />
        <GhostButton label="PDF" icon="down" style={{ flex: 1 }} onPress={runExport} />
      </View>
      <Hint style={{ marginTop: 10 }}>التقرير بيتولد من البيانات المسجلة على الموبايل، ومفيش سيرفر.</Hint>

      <Modal transparent visible={preview} animationType="fade" onRequestClose={() => setPreview(false)}>
        <View style={s.pvOverlay}>
          <View style={s.pvSheet}>
            <Text style={s.pvTitle}>معاينة التقرير</Text>
            <Text style={s.pvSub}>ده اللي هيطلع في الملف، من غير أي حاجة مش مكتوبة.</Text>
            <ScrollView style={{ maxHeight: 430 }} contentContainerStyle={{ paddingBottom: 8 }}>
              <Text style={s.pvH}>المريض</Text>
              <Text style={s.pvT}>{patientName.trim() || 'من غير اسم'}</Text>
              <Text style={s.pvH}>الملخص</Text>
              <Text style={s.pvT}>أدوية: {meds.length}</Text>
              <Text style={s.pvT}>قراءات: {readings.length}</Text>
              <Text style={s.pvT}>تنبيهات تعارض: {warns.length}</Text>
              <Text style={s.pvT}>أحداث طوارئ: {events.length}</Text>
              <Text style={s.pvH}>الأدوية</Text>
              {meds.length === 0 ? <Text style={s.pvT}>مفيش أدوية مسجلة</Text> : meds.map((m) => (
                <Text key={m.id} style={s.pvT}>{m.name} · {m.perDose} قرص · {m.times.length} مرة في اليوم · فاضل {m.remaining}</Text>
              ))}
              <Text style={s.pvH}>القراءات</Text>
              {readings.length === 0 ? <Text style={s.pvT}>مفيش قراءات مسجلة</Text> : readings.map((r, i) => (
                <Text key={`${r.label}-${i}`} style={s.pvT}>{r.label}: {r.value} {r.unit ?? ''} · {r.at}</Text>
              ))}
              <Text style={s.pvH}>الأحداث</Text>
              {events.length === 0 ? <Text style={s.pvT}>مفيش أحداث</Text> : events.map((e) => (
                <Text key={e.id} style={s.pvT}>{eventLabel(e.kind)} · {eventTime(e.at)}{e.calledAt ? ' · اتصل' : ' · ما اتصلش'}</Text>
              ))}
            </ScrollView>
            <Pressable style={s.pvClose} onPress={() => setPreview(false)}>
              <Text style={s.pvCloseText}>قفل المعاينة</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const s = StyleSheet.create({
  exportBtn: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.green, borderRadius: 16, paddingVertical: 14, marginTop: 12 },
  exportText: { fontFamily: FONT, fontSize: 16, fontWeight: '700', color: '#fff' },
  note: { fontFamily: FONT, fontSize: 13, color: C.sub, textAlign: 'right', marginTop: 8 },
  periods: { flexDirection: 'row-reverse', gap: 7, marginTop: 12 },
  period: { flex: 1, height: 40, borderRadius: 13, backgroundColor: '#F1F3EE', alignItems: 'center', justifyContent: 'center' },
  periodText: { fontSize: 14, fontWeight: '800', color: '#5A686F', fontFamily: FONT },
  periodHint: { fontFamily: FONT, fontSize: 12, color: C.sub, textAlign: 'right', marginTop: 7 },
  input: {
    fontFamily: FONT,
    fontSize: 17,
    color: C.text,
    backgroundColor: C.tileBg,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 9,
  },
  nameHint: { fontFamily: FONT, fontSize: 12, color: C.sub, textAlign: 'right', marginTop: 7 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: C.text, fontFamily: FONT, textAlign: 'right' },
  sumHead: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  sumRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: C.divider, paddingVertical: 9, marginTop: 4 },
  sumLabel: { fontFamily: FONT, fontSize: 14.5, fontWeight: '700', color: C.onLight, textAlign: 'right' },
  sumValue: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text },
  empty: { fontFamily: FONT, fontSize: 13.5, fontWeight: '700', color: C.sub, textAlign: 'right', lineHeight: 21, marginTop: 10 },
  row: { borderTopWidth: 1, borderTopColor: C.divider, paddingVertical: 8 },
  rowChoice: { fontSize: 12.5, fontWeight: '800', color: C.amber, fontFamily: FONT, marginTop: 3, textAlign: 'right' },
  rowMeta: { fontSize: 12, fontWeight: '700', color: C.sub, fontFamily: FONT, marginTop: 2, textAlign: 'right' },
  rowText: { fontSize: 14, fontWeight: '700', color: C.text, fontFamily: FONT, textAlign: 'right' },
  pvOverlay: { flex: 1, backgroundColor: 'rgba(18,32,26,.42)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  pvSheet: { width: '100%', maxWidth: 430, backgroundColor: '#fff', borderRadius: 20, padding: 18 },
  pvTitle: { fontSize: 21, fontWeight: '800', color: C.text, fontFamily: FONT, textAlign: 'right' },
  pvSub: { fontSize: 13, color: C.sub, fontFamily: FONT, textAlign: 'right', marginTop: 5, lineHeight: 20 },
  pvH: { fontSize: 13.5, fontWeight: '800', color: C.green, fontFamily: FONT, textAlign: 'right', marginTop: 14 },
  pvT: { fontSize: 14.5, color: C.text, fontFamily: FONT, textAlign: 'right', marginTop: 4, lineHeight: 22 },
  pvClose: { marginTop: 14, height: 50, borderRadius: 14, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  pvCloseText: { fontSize: 17, fontWeight: '800', color: '#fff', fontFamily: FONT },
});
