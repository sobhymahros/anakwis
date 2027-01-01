import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { C, FONT } from '../theme';
import { Icon } from '../icons';
import { Screen, DetailHeader, Card, Chip, PrimaryButton, Hint } from '../components/ui';
import { shareReport, downloadReport, type ReportInput } from '../report/pdf';
import { READING_DEFS, kindOf } from '../data/readings';
import { clockLabel, dateLabel, todayLabel } from '../dates';
import type { Med, Choice, Reading } from '../data/sample';
import type { Checkins, DoseEntry, EmergencyEvent, FoodEntry, Profile, ScanEntry } from '../store';
import type { ReportScope } from './PatientHome';

const SCOPES: { key: ReportScope; label: string }[] = [
  { key: 'all', label: 'كل حاجة' },
  { key: 'check', label: 'الفحص' },
  { key: 'meds', label: 'الأدوية' },
  { key: 'food', label: 'الأكل' },
  { key: 'water', label: 'الشرب' },
];

/** «الفحص اليومي»: the report the doctor takes. */
export function Report({
  scope: initialScope,
  onBack,
  patientName,
  profile,
  meds,
  choices,
  readings,
  events,
  food,
  doses,
  checkins,
  scans,
  onNameChange,
}: {
  scope: ReportScope;
  onBack: () => void;
  patientName: string;
  profile: Profile;
  meds: Med[];
  choices: Record<string, Choice>;
  readings: Reading[];
  events: EmergencyEvent[];
  food: FoodEntry[];
  doses: DoseEntry[];
  checkins: Checkins;
  scans: ScanEntry[];
  onNameChange: (v: string) => void;
}) {
  const [scope, setScope] = useState<ReportScope>(initialScope);
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [name, setName] = useState(patientName);

  const input: ReportInput = {
    meds: scope === 'meds' || scope === 'all' ? meds : [],
    choices,
    readings: scope === 'all' || scope === 'check' ? readings : [],
    events,
    food: scope === 'food' || scope === 'water' || scope === 'all' ? food : [],
    doses: scope === 'meds' || scope === 'all' ? doses : [],
    checkins,
    scans: scope === 'all' || scope === 'check' ? scans : [],
    patientName: name,
    profile,
    periodDays: days,
  };

  const run = async (kind: 'send' | 'download') => {
    setBusy(true);
    setNote('');
    if (kind === 'send') {
      const res = await shareReport(input);
      setNote(res === 'shared' ? 'اختار واتساب من القائمة، والتقرير هيروح مع الرسالة' : 'معرفناش نجهّز الملف، جرّب تاني');
    } else {
      const res = await downloadReport(input, `anakois-report-${new Date().toISOString().slice(0, 10)}.pdf`);
      setNote(res.ok ? `الملف اتحفظ في ${res.where}` : 'معرفناش نحفظ الملف، جرّب تاني');
    }
    setBusy(false);
  };

  return (
    <Screen>
      <DetailHeader title="الفحص اليومي" sub="تقرير جاهز للدكتور في أي وقت" onBack={onBack} />

      <Card style={{ marginTop: 10, padding: 16 }}>
        <Text style={s.label}>اسم المريض زي ما يظهر للدكتور</Text>
        <TextInput
          value={name}
          onChangeText={(t) => { setName(t); onNameChange(t); }}
          placeholder="من غير اسم"
          placeholderTextColor={C.sub}
          style={s.input}
          textAlign="right"
        />
        <Text style={s.label}>الفترة</Text>
        <View style={s.chips}>
          {SCOPES.map((sc) => (
            <Pressable key={sc.key} onPress={() => setScope(sc.key)} style={[s.chip, scope === sc.key && s.chipOn]}>
              <Text style={[s.chipText, scope === sc.key && s.chipTextOn]}>{sc.label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.chips}>
          {[7, 30, 90, 365].map((d) => (
            <Pressable key={d} onPress={() => setDays(d)} style={[s.chip, days === d && s.chipOn]}>
              <Text style={[s.chipText, days === d && s.chipTextOn]}>{d === 365 ? 'سنة' : `${d} يوم`}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.label}>أو اكتب عدد الأيام</Text>
        <TextInput
          value={String(days)}
          onChangeText={(t) => {
            const n = Number(t.replace(/[^\d]/g, ''));
            setDays(Number.isFinite(n) && n > 0 ? Math.min(3650, n) : 1);
          }}
          keyboardType="number-pad"
          style={s.input}
          textAlign="right"
        />
        <Text style={s.from}>من {dateLabel(new Date(Date.now() - (days - 1) * 86400000))} لحد {todayLabel()}</Text>
      </Card>

      <View style={s.actions}>
        <Pressable onPress={() => run('send')} disabled={busy} style={[s.send, busy && { opacity: 0.6 }]}>
          <Icon name="send" size={18} color="#fff" sw={2.2} />
          <Text style={s.sendText}>{busy ? '...' : 'إرسال'}</Text>
        </Pressable>
        <Pressable onPress={() => run('download')} disabled={busy} style={[s.dl, busy && { opacity: 0.6 }]}>
          <Icon name="download" size={18} color={C.green} sw={2.2} />
          <Text style={s.dlText}>تحميل</Text>
        </Pressable>
      </View>
      {!!note && <Text style={s.note}>{note}</Text>}

      <Card style={{ marginTop: 12, padding: 16 }}>
        <Text style={s.cardTitle}>اللي في التقرير</Text>
        <Row label="الاسم" value={name || 'من غير اسم'} />
        <Row label="السن" value={profile.age || '—'} />
        <Row label="الأمراض" value={profile.diseases || '—'} />
        <Row label="العمليات" value={profile.operations || '—'} />
        <Row label="الأدوية" value={meds.length ? `${meds.length}` : 'مفيش'} />
        <Row label="جرعات اتاخدت" value={doses.filter((d) => d.status === 'taken').length ? `${doses.filter((d) => d.status === 'taken').length}` : 'مفيش'} />
        <Row label="جرعات ما اتخدتش" value={doses.filter((d) => d.status === 'skipped').length ? `${doses.filter((d) => d.status === 'skipped').length}` : 'مفيش'} />
        <Row label="الأكل" value={food.filter((f) => f.kind === 'food').length ? `${food.filter((f) => f.kind === 'food').length}` : 'مفيش'} />
        <Row label="الشرب" value={food.filter((f) => f.kind === 'drink').length ? `${food.filter((f) => f.kind === 'drink').length}` : 'مفيش'} />
        <Row label="وقت النوم" value={`${checkins.quietStart} → ${checkins.quietEnd}`} />
        <Row label="الأشعة والتحاليل" value={scans.length ? `${scans.length}` : 'مفيش'} />
        <Row label="القراءات" value={readings.length ? `${readings.length}` : 'مفيش'} />
        <Row label="أحداث الطوارئ" value={events.length ? `${events.length}` : 'مفيش'} />
      </Card>

      <Card style={{ marginTop: 10, padding: 16 }}>
        <Text style={s.cardTitle}>آخر القراءات</Text>
        {readings.length === 0 ? (
          <Text style={s.none}>مفيش قراءات مسجلة.</Text>
        ) : (
          readings.slice(-6).reverse().map((r) => (
            <Row
              key={r.id}
              label={READING_DEFS[kindOf(r)].label}
              value={`${r.value} ${r.unit || ''} · ${clockLabel(new Date(r.at))}`}
            />
          ))
        )}
      </Card>

      <Hint style={{ marginTop: 12 }}>
        التقرير بيتبني من اللي إنت مسجله بس، يوم بيوم: القراءات والأدوية حسب مواعيدها والأكل والشرب والنوم. مفيش حاجة بتتكتب من عندنا.
      </Hint>
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: FONT, fontSize: 13.5, fontWeight: '700', color: C.sub, textAlign: 'right', marginTop: 10, marginBottom: 6 },
  input: { height: 52, borderRadius: 14, borderWidth: 1.5, borderColor: C.divider, paddingHorizontal: 14, fontFamily: FONT, fontSize: 16, color: C.text },
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { paddingHorizontal: 14, height: 42, borderRadius: 12, backgroundColor: C.tileBg, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: C.green },
  chipText: { fontFamily: FONT, fontSize: 14, fontWeight: '700', color: C.text },
  chipTextOn: { color: '#fff' },
  from: { fontFamily: FONT, fontSize: 12.5, color: C.sub, textAlign: 'right', marginTop: 8 },
  actions: { flexDirection: 'row-reverse', gap: 10, marginTop: 12 },
  send: { flex: 1, height: 58, borderRadius: 16, backgroundColor: '#25D366', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sendText: { fontFamily: FONT, fontSize: 17, fontWeight: '800', color: '#fff' },
  dl: { flex: 1, height: 58, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.green, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  dlText: { fontFamily: FONT, fontSize: 17, fontWeight: '800', color: C.green },
  note: { fontFamily: FONT, fontSize: 13.5, color: C.green, textAlign: 'right', marginTop: 8, fontWeight: '700' },
  cardTitle: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text, textAlign: 'right', marginBottom: 8 },
  row: { flexDirection: 'row-reverse', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: C.divider, gap: 12 },
  rowLabel: { fontFamily: FONT, fontSize: 14, color: C.sub, fontWeight: '700' },
  rowValue: { fontFamily: FONT, fontSize: 14, color: C.text, fontWeight: '800', textAlign: 'left', flexShrink: 1 },
  none: { fontFamily: FONT, fontSize: 13.5, color: C.sub, textAlign: 'right' },
});
