import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Icon } from '../icons';
import { C, FONT, T } from '../theme';
import { Screen, StatusBarRow, DetailHeader, Card, Chip, Hint } from '../components/ui';
import { daysLeft, isRunningOut, pillsLabel, daysLabel, interactionCards, CHOICE_LABEL, type Med, type Choice, type Reading } from '../data/sample';
import type { EmergencyEvent } from '../store';
import { clockLabel, dateLabel } from '../dates';

/**
 * The follower view. Everything on it comes from the data saved on this phone:
 * the patient's name as the follower typed it, the last check-in, the medicines,
 * the readings and the emergency events. With nothing recorded it says so, calmly.
 */
export function Follower({
  onBack,
  patientName = '',
  relation,
  meds = [],
  choices = {},
  readings = [],
  events = [],
  checkState,
  lastCheckAt,
}: {
  onBack?: () => void;
  patientName?: string;
  relation?: string;
  meds?: Med[];
  choices?: Record<string, Choice>;
  readings?: Reading[];
  events?: EmergencyEvent[];
  checkState?: 'ok' | 'tired';
  lastCheckAt?: string;
}) {
  const name = patientName.trim();
  const who = name || 'المريض';
  const low = meds.filter(isRunningOut);
  const warns = interactionCards(meds).map((c) => ({ med: meds.find((m) => m.id === c.medId) as Med, other: c.other }));
  const recent = [...events].slice(-4).reverse();
  const nothing = !lastCheckAt && meds.length === 0 && readings.length === 0 && events.length === 0;

  const eventText = (e: EmergencyEvent) => (e.kind === 'sos' ? 'ضغط «الحقوني»' : 'قال إنه تعبان');
  const eventTime = (iso: string) => {
    const d = new Date(iso);
    return `${dateLabel(d)} · ${clockLabel(d)}`;
  };

  return (
    <Screen>
      <StatusBarRow />
      <DetailHeader title={who} sub={relation ? relation : 'متابعة'} onBack={onBack} />

      {nothing ? (
        <Card style={{ marginTop: 10, paddingHorizontal: 18, paddingVertical: 20, alignItems: 'center' }}>
          <View style={s.emptyIcon}>
            <Icon name="users" size={26} color={C.green} sw={2.1} />
          </View>
          <Text style={s.emptyTitle}>لسه مفيش حاجة من {who}</Text>
          <Text style={s.emptyBody}>
            أول ما يسجّل «أنا كويس»، أو يضيف دوا، أو يحصل أي حدث، هتلاقيه هنا. مفيش تنبيه ولا استنتاج من غير بيانات.
          </Text>
        </Card>
      ) : (
        <>
          <Card style={{ marginTop: 10, paddingHorizontal: 16, paddingTop: 13, paddingBottom: 8 }}>
            <Text style={s.cardTitle}>آخر حاجة</Text>
            {lastCheckAt ? (
              <View style={s.row}>
                <View style={[s.rowIcon, { backgroundColor: checkState === 'tired' ? C.amberBg : C.greenTint }]}>
                  <Icon name={checkState === 'tired' ? 'alert' : 'check'} size={14} color={checkState === 'tired' ? C.amber : C.green} sw={2.6} />
                </View>
                <View style={{ flexShrink: 1 }}>
                  <Text style={s.rowTitle}>{checkState === 'tired' ? 'قال إنه تعبان' : 'قال «أنا كويس»'}</Text>
                  <Text style={s.rowSub}>{eventTime(lastCheckAt)}</Text>
                </View>
              </View>
            ) : null}
            {recent.map((e) => (
              <View key={e.id} style={s.row}>
                <View style={[s.rowIcon, { backgroundColor: e.kind === 'sos' ? '#FBE3DA' : C.amberBg }]}>
                  <Icon name={e.kind === 'sos' ? 'siren' : 'alert'} size={14} color={e.kind === 'sos' ? C.alarm : C.amber} sw={2.3} />
                </View>
                <View style={{ flexShrink: 1 }}>
                  <Text style={s.rowTitle}>{eventText(e)}</Text>
                  <Text style={s.rowSub}>{eventTime(e.at)}</Text>
                </View>
                <View style={{ marginRight: 'auto' }}>
                  <Chip label={e.calledAt ? 'اتصل بحد' : 'ما اتصلش'} kind={e.calledAt ? 'g' : 'n'} />
                </View>
              </View>
            ))}
            {!lastCheckAt && recent.length === 0 ? <Text style={s.none}>مفيش تسجيل لسه.</Text> : null}
          </Card>

          <Card style={{ marginTop: 9, paddingHorizontal: 16, paddingTop: 13, paddingBottom: 8 }}>
            <Text style={s.cardTitle}>الأدوية</Text>
            {meds.length === 0 ? (
              <Text style={s.none}>مفيش أدوية مسجلة.</Text>
            ) : (
              meds.map((m) => (
                <View key={m.id} style={s.row}>
                  <View style={[s.rowIcon, { backgroundColor: m.taken ? C.greenTint : C.redTint }]}>
                    <Icon name="pill" size={14} color={m.taken ? C.green : C.red} sw={2.3} />
                  </View>
                  <View style={{ flexShrink: 1 }}>
                    <Text style={s.rowTitle}>{m.name}</Text>
                    <Text style={s.rowSub}>فاضل {pillsLabel(m.remaining)} · {daysLabel(daysLeft(m))}</Text>
                  </View>
                  <View style={{ marginRight: 'auto' }}>
                    <Chip label={m.taken ? 'اتاخد' : 'مستني'} kind={m.taken ? 'g' : 'r'} />
                  </View>
                </View>
              ))
            )}
          </Card>

          {warns.length > 0 ? (
            <Card style={{ marginTop: 9, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 }}>
              <Text style={s.cardTitle}>تحذير تعارض أدوية</Text>
              {warns.map(({ med, other }) => (
                <View key={med.id} style={s.warnRow}>
                  <Text style={s.warnName}>{med.name}</Text>
                  <Text style={s.warnOther}>مع {other}</Text>
                  <Text style={s.warnChoice}>
                    {choices[med.id] ? `المريض اختار: ${CHOICE_LABEL[choices[med.id]]}` : 'لسه ما اختارش'}
                  </Text>
                </View>
              ))}
            </Card>
          ) : null}

          {low.length > 0 ? (
            <Card style={{ marginTop: 9, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 }}>
              <Text style={s.cardTitle}>الدوا قرب يخلص</Text>
              {low.map((m) => (
                <View key={m.id} style={s.lowRow}>
                  <Text style={s.lowName}>{m.name}</Text>
                  <Text style={s.lowMeta}>فاضل {pillsLabel(m.remaining)} · {daysLabel(daysLeft(m))}</Text>
                </View>
              ))}
            </Card>
          ) : null}

          {readings.length > 0 ? (
            <Card style={{ marginTop: 9, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 }}>
              <Text style={s.cardTitle}>القراءات</Text>
              {readings.map((r) => (
                <View key={r.label} style={s.lowRow}>
                  <Text style={s.lowName}>{r.label}</Text>
                  <Text style={s.lowMeta}>{r.value}{r.unit ? ` ${r.unit}` : ''} · {r.at}</Text>
                </View>
              ))}
            </Card>
          ) : null}
        </>
      )}

      <View style={{ flex: 1 }} />
      <Hint>
        مفيش سيرفر لسه: اللي بتشوفه هنا هو اللي اتسجل على الجهاز ده. التطبيق ما بيستنتجش حاجة من نفسه.
      </Hint>
    </Screen>
  );
}

const s = StyleSheet.create({
  emptyIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: C.greenTint, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: FONT, fontSize: 19, fontWeight: '800', color: C.text, textAlign: 'center', marginTop: 12 },
  emptyBody: { fontFamily: FONT, fontSize: 13.5, fontWeight: '700', color: C.sub, textAlign: 'center', lineHeight: 22, marginTop: 8 },
  cardTitle: { fontSize: T.followerName, fontWeight: '800', color: C.text, fontFamily: FONT, textAlign: 'right' },
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: 11, borderTopWidth: 1, borderTopColor: C.divider, paddingVertical: 9, marginTop: 2 },
  rowIcon: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14.5, fontWeight: '700', color: C.text, fontFamily: FONT, textAlign: 'right' },
  rowSub: { fontSize: 12.5, fontWeight: '600', color: C.sub, fontFamily: FONT, marginTop: 1, textAlign: 'right' },
  none: { fontFamily: FONT, fontSize: 13.5, fontWeight: '700', color: C.sub, textAlign: 'right', paddingVertical: 10 },
  warnRow: { borderTopWidth: 1, borderTopColor: '#F0DFB8', paddingTop: 8, marginTop: 8 },
  warnName: { fontSize: 15, fontWeight: '800', color: C.text, fontFamily: FONT, textAlign: 'right' },
  warnOther: { fontSize: 13, fontWeight: '700', color: C.amber, fontFamily: FONT, marginTop: 2, textAlign: 'right' },
  warnChoice: { fontSize: 12.5, fontWeight: '800', color: C.green, fontFamily: FONT, marginTop: 4, textAlign: 'right' },
  lowRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: C.divider, paddingVertical: 8, marginTop: 6 },
  lowName: { fontSize: 15, fontWeight: '700', color: C.text, fontFamily: FONT, textAlign: 'right' },
  lowMeta: { fontSize: 13, fontWeight: '800', color: C.amber, fontFamily: FONT, textAlign: 'left' },
});
