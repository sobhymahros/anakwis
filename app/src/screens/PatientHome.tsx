import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { Icon } from '../icons';
import { C, FONT, T } from '../theme';
import { Screen, StatusBarRow, PatientHeader, Card, BigButton, Tile, MedRow, ReadingTile, AddRow, SectionTitle, Chip, Hint, type DoseLamp } from '../components/ui';
import { daysLeft, isRunningOut, interactionCards, type Med, type Choice, type Reading } from '../data/sample';
import type { FoodEntry, Checkins } from '../store';
import { InteractionCard } from '../components/InteractionCard';
import { clockLabel, greetingLabel, todayLabel } from '../dates';

/**
 * Patient home — the design's two states:
 *  - 'full': every capability on (r16-07-home-full)
 *  - 'min':  only the check-in and the siren, buttons grown to fill the screen (r16-07-home-min)
 * Decision 1: the two buttons stay the biggest thing; nothing pushes them down.
 * Everything on this screen comes from what the user entered. An empty app shows empty states.
 */
export function PatientHome({ variant, meds = [], choices = {}, onChoice, onReport, onFollower, onMedPress, onAddMed, readings = [], food = [], onAddReading, onAddFood, checkins, gapMinutes = 30, onEditCheckins, checkState, onCheckIn, lastCheckAt, patientName, contactName, onSos, onUnwell, onEditContact, onTestAlarm }: {
  variant: 'full' | 'min';
  meds?: Med[];
  choices?: Record<string, Choice>;
  onChoice?: (medId: string, c: Choice) => void;
  onReport?: () => void;
  onFollower?: () => void;
  onMedPress?: (m: Med) => void;
  onAddMed?: () => void;
  readings?: Reading[];
  food?: FoodEntry[];
  onAddReading?: () => void;
  onAddFood?: () => void;
  checkins?: Checkins;
  gapMinutes?: number;
  onEditCheckins?: () => void;
  checkState?: 'ok' | 'tired';
  onCheckIn?: (kind: 'ok' | 'tired') => void;
  lastCheckAt?: string;
  patientName?: string;
  contactName?: string;
  onSos?: () => void;
  onUnwell?: () => void;
  onEditContact?: () => void;
  onTestAlarm?: () => void;
}) {
  const newest = (kind: 'food' | 'drink') => {
    const list = food.filter((f) => f.kind === kind);
    const last = list[list.length - 1];
    if (!last) return '';
    return last.text ? `${last.text} · ${last.at}` : last.at;
  };
  const lastFood = newest('food');
  const lastDrink = newest('drink');

  // one lamp per dose: taken (green), due now (amber), missed (red), still to come (grey)
  const lampsFor = (m: Med): DoseLamp[] => {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    return (m.times ?? []).slice().sort().map((t) => {
      const [h, mi] = t.split(':').map(Number);
      const at = h * 60 + (mi || 0);
      const label = `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'ص' : h < 17 ? 'ظ' : h < 20 ? 'ع' : 'م'}`;
      const state: DoseLamp['state'] = m.taken ? 'taken' : at < nowMin - 60 ? 'missed' : at <= nowMin + 30 ? 'due' : 'soon';
      return { label, state };
    });
  };

  // the last check-in time that already passed today
  const missedCheckin = (() => {
    if (!checkins?.enabled || !checkins.times.length) return null;
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const passed = checkins.times
      .map((t) => { const [h, mi] = t.split(':').map(Number); return { t, at: h * 60 + (mi || 0) }; })
      .filter((x) => x.at <= nowMin)
      .sort((a, b) => b.at - a.at);
    if (!passed.length) return null;
    const last = passed[0];
    const lastCheck = lastCheckAt ? new Date(lastCheckAt) : null;
    const sameDay = lastCheck && lastCheck.toDateString() === now.toDateString();
    const checkMin = sameDay ? lastCheck!.getHours() * 60 + lastCheck!.getMinutes() : -1;
    if (checkMin >= last.at) return null;
    return last.t;
  })();

  // the next check-in still to come today
  const nextCheckin = (() => {
    if (!checkins?.enabled || !checkins.times.length) return '';
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const upcoming = checkins.times
      .map((t) => { const [h, mi] = t.split(':').map(Number); return { t, at: h * 60 + (mi || 0) }; })
      .filter((x) => x.at > nowMin)
      .sort((a, b) => a.at - b.at);
    if (!upcoming.length) return '';
    const h = Math.floor(upcoming[0].at / 60);
    return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'الصبح' : h < 17 ? 'الظهر' : h < 20 ? 'العصر' : 'بالليل'}`;
  })();

  // gap between food and a dose
  const gapWarning = (() => {
    const lastEat = food.filter((f) => f.kind === 'food').slice(-1)[0];
    if (!lastEat || !meds.length) return '';
    const dueSoon = meds.find((m) => !m.taken && (m.times ?? []).some((t) => {
      const [h, mi] = t.split(':').map(Number);
      const now = new Date();
      const diff = (h * 60 + (mi || 0)) - (now.getHours() * 60 + now.getMinutes());
      return diff >= 0 && diff <= gapMinutes;
    }));
    if (!dueSoon) return '';
    return `فيه دوا (${dueSoon.name}) قريب، والفاصل اللي اخترته بين الأكل والدوا ${gapMinutes} دقيقة. راجع الدكتور لو الدوا لازم يتاخد على معدة فاضية.`;
  })();

  const name = (patientName ?? '').trim();
  const cards = interactionCards(meds);
  // The tiles above the cards must do something when pressed: the first two open the list
  // they name, and the two that are not built yet say so instead of doing nothing.
  const scrollRef = useRef<ScrollView>(null);
  const medsY = useRef(0);
  const [soon, setSoon] = useState<null | 'labs' | 'xray'>(null);
  const openMeds = () => {
    if (!meds.length) {
      onAddMed?.();
      return;
    }
    scrollRef.current?.scrollTo({ y: Math.max(0, medsY.current - 8), animated: true });
  };
  const { height } = useWindowDimensions();
  // The design's minimal home grows both buttons so they fill the screen.
  // Derive the height from the viewport so that stays true on any phone height.
  const bigH = Math.max(140, Math.min(200, Math.round((height - 600) / 2)));
  const lastCheck = lastCheckAt ? clockLabel(new Date(lastCheckAt)) : 'لسه ما قلتش';

  const checkCard = (compact: boolean) => (
    <Card style={{ marginTop: compact ? 8 : 14, paddingHorizontal: 16, paddingTop: compact ? 10 : 16, paddingBottom: compact ? 9 : 14 }}>
      <View style={s.checkRow}>
        <View>
          <Text style={s.k}>آخر مرة قلت «أنا كويس»</Text>
          <View style={s.vRow}>
            {lastCheckAt ? <Icon name="check" size={19} color={C.green} sw={3.2} /> : null}
            <Text style={[s.v, { color: lastCheckAt ? C.green : C.sub }]}>{lastCheck}</Text>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[s.k, { textAlign: 'left' }]}>{compact ? 'الفحص الجاي' : 'السؤال الجاي'}</Text>
          <Text style={[s.v, { textAlign: 'left', color: nextCheckin ? C.green : C.sub, fontSize: 16 }]}>{nextCheckin || 'مش متحدد'}</Text>
        </View>
      </View>
    </Card>
  );

  const header = (
    <PatientHeader
      initial={name ? name.charAt(0) : 'أ'}
      greeting={name ? greetingLabel() : 'أهلاً بيك'}
      name={name}
      date={todayLabel()}
      onAvatarLongPress={onFollower}
    />
  );

  if (variant === 'min') {
    return (
      <Screen scroll={false}>
        <StatusBarRow />
        {header}
        {checkCard(false)}
        <View style={{ flex: 1 }} />
        <BigButton kind="green" label="أنا كويس" sub={checkState === 'ok' ? 'اتسجلت حالًا' : 'حالتي تمام'} icon="check" height={bigH} labelSize={40} onPress={() => onCheckIn?.('ok')} />
        <View style={{ height: 12 }} />
        <BigButton kind="red" label="أنا تعبان" sub={checkState === 'tired' ? 'اتسجلت حالًا' : 'مكالمة جاهزة'} icon="alert" height={bigH} labelSize={40} onPress={() => onUnwell?.()} />
        <View style={{ height: 12 }} />
        <BigButton kind="alarm" label="الحقوني" sub="جرس بصوت عالي ومكالمة" icon="siren" height={96} labelSize={28} onPress={() => onSos?.()} />
        <Hint style={{ marginTop: 10 }}>مفيش حاجة تانية. إحنا بس بنطمن عليك</Hint>
      </Screen>
    );
  }

  return (
    <Screen scrollRef={scrollRef}>
      <StatusBarRow />
      {header}
      {checkCard(true)}
      {missedCheckin ? (
        <Pressable onPress={onEditCheckins} style={s.warnCard}>
          <Text style={s.warnTitle}>فاتك فحص الساعة {missedCheckin}</Text>
          <Text style={s.warnBody}>لسه مسجلتش «أنا كويس» من وقتها. اضغط هنا لو عايز تغيّر المواعيد.</Text>
        </Pressable>
      ) : null}
      {gapWarning ? (
        <View style={s.warnCard}>
          <Text style={s.warnTitle}>فاصل الأكل والدوا</Text>
          <Text style={s.warnBody}>{gapWarning}</Text>
        </View>
      ) : null}
      <Pressable onPress={onEditCheckins} style={s.checkinRow}>
        <Text style={s.checkinText}>
          مواعيد الفحص ووقت النوم{checkins?.enabled ? ` · ${checkins.times.length} مواعيد` : ' · مقفول'}
        </Text>
      </Pressable>

      <View style={{ marginTop: 9 }}>
        <BigButton kind="green" label="أنا كويس" sub={checkState === 'ok' ? 'اتسجلت حالًا' : 'حالتي تمام'} icon="check" height={136} onPress={() => onCheckIn?.('ok')} />
      </View>
      <View style={{ marginTop: 9 }}>
        <BigButton kind="red" label="أنا تعبان" sub={checkState === 'tired' ? 'اتسجلت حالًا' : 'مكالمة جاهزة'} icon="alert" height={136} onPress={() => onUnwell?.()} />
      </View>
      <View style={{ marginTop: 9 }}>
        <BigButton kind="alarm" label="الحقوني" sub="جرس بصوت عالي ومكالمة" icon="siren" height={78} onPress={() => onSos?.()} />
      </View>

      <Pressable onPress={onEditContact} style={[s.contact, !contactName && s.contactOff]}>
        <Icon name={contactName ? 'phone' : 'alert'} size={15} color={contactName ? C.sub : C.amber} sw={2.2} />
        <Text style={[s.contactText, !contactName && { color: C.amber }]}>
          {contactName ? `الطوارئ: ${contactName} · تغيير` : 'مفيش رقم طوارئ متسجل · اضغط وسجّله'}
        </Text>
      </Pressable>

      <Pressable onPress={onTestAlarm} style={s.testRow}>
        <Icon name="bell" size={15} color={C.green} sw={2.2} />
        <Text style={s.testText}>جرّب المنبّه</Text>
      </Pressable>

      <View style={s.tiles}>
        <Pressable onPress={openMeds} style={s.tileWrap}>
          <Tile icon="pill" label="أدوية" tint={C.greenTint} color={C.green} />
        </Pressable>
        <Pressable onPress={onAddFood} style={s.tileWrap}>
          <Tile icon="food" label="أكل وشرب" tint="#FDF1DE" color={C.amber} />
        </Pressable>
        <Pressable onPress={() => setSoon('labs')} style={s.tileWrap}>
          <Tile icon="flask" label="التحاليل" tint={C.blueTint} color={C.blue} />
        </Pressable>
        <Pressable onPress={() => setSoon('xray')} style={s.tileWrap}>
          <Tile icon="xray" label="الأشعة" tint={C.purpleTint} color={C.purple} />
        </Pressable>
        <Pressable onPress={onReport} style={s.tileWrap}>
          <Tile icon="doc" label="تقرير" tint="#F1F3EE" color={C.onLight} />
        </Pressable>
      </View>

      {soon ? (
        <View style={s.soonCard}>
          <Text style={s.soonTitle}>{soon === 'labs' ? 'التحاليل' : 'الأشعة'} — لسه مش جوه التطبيق</Text>
          <Text style={s.soonBody}>
            مفيش مكان ترفع فيه صورة التحليل أو الأشعة في النسخة دي. لما تتضاف، هتلاقيها هنا وهتظهر في التقرير.
          </Text>
          <Pressable onPress={() => setSoon(null)} style={s.soonClose}>
            <Text style={s.soonCloseText}>تمام</Text>
          </Pressable>
        </View>
      ) : null}

      <View onLayout={(e) => { medsY.current = e.nativeEvent.layout.y; }}>
      <Card style={{ marginTop: 9, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 4 }}>
        <SectionTitle right={<Chip label={todayLabel()} />}>أدوية اليوم</SectionTitle>
        {meds.length === 0 ? (
          <Text style={s.empty}>مفيش أدوية مضافة لسه. اضغط «ضيف دوا» تحت واكتب الدوا من الروشتة.</Text>
        ) : null}
        {meds.map((m) => {
          const w = cards.find((c) => c.medId === m.id);
          return (
            <View key={m.id}>
              <MedRow
                name={m.name}
                when={m.when}
                taken={m.taken}
                remaining={m.remaining}
                daysLeft={daysLeft(m)}
                runningOut={isRunningOut(m)}
                lamps={lampsFor(m)}
                onPress={() => onMedPress?.(m)}
              />
              {w ? (
                <InteractionCard
                  text={w.text}
                  choice={choices[m.id]}
                  onContinue={() => onChoice?.(m.id, 'continuing')}
                  onAsk={() => onChoice?.(m.id, 'willAsk')}
                />
              ) : null}
            </View>
          );
        })}
        <AddRow label={meds.length === 0 ? 'ضيف أول دوا' : 'ضيف دوا'} onPress={onAddMed} />
      </Card>
      </View>

      <Card style={{ marginTop: 9, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 12 }}>
        <SectionTitle right={<Chip label="النهارده" kind="g" />}>الأكل والشرب</SectionTitle>
        <View style={s.foodRow}>
          <View style={s.foodBox}>
            <View style={s.foodHead}>
              <Icon name="food" size={14} color={C.green} sw={2.2} />
              <Text style={s.foodLabel}>الأكل</Text>
            </View>
            <Text style={s.foodValue}>{lastFood || 'مفيش تسجيل'}</Text>
          </View>
          <View style={s.foodBox}>
            <View style={s.foodHead}>
              <Icon name="cup" size={14} color={C.blue} sw={2.2} />
              <Text style={s.foodLabel}>الشرب</Text>
            </View>
            <Text style={s.foodValue}>{lastDrink || 'مفيش تسجيل'}</Text>
          </View>
        </View>
        <AddRow label="سجّل أكل أو شرب" onPress={onAddFood} />
      </Card>

      <Card style={{ marginTop: 9, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 12 }}>
        <SectionTitle right={<Chip label={readings.length ? `${readings.length} قراءات` : 'مفيش'} kind={readings.length ? 'g' : 'n'} />}>آخر القراءات</SectionTitle>
        {readings.length === 0 ? (
          <Text style={s.empty}>مفيش قراءات مسجلة لسه.</Text>
        ) : (
          <View style={s.readGrid}>
            {readings.map((r) => (
              <ReadingTile key={r.label} label={r.label} value={r.value} unit={r.unit} at={r.at} icon={r.icon} color={r.color} />
            ))}
          </View>
        )}
        <AddRow label="سجّل قراءة" onPress={onAddReading} />
      </Card>
      <View style={{ height: 10 }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  checkRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'flex-start' },
  k: { fontSize: T.label, fontWeight: '600', color: C.sub, fontFamily: FONT, textAlign: 'right' },
  vRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginTop: 1 },
  v: { fontSize: T.cardValue, fontWeight: '800', color: C.text, fontFamily: FONT, textAlign: 'right' },
  tiles: { flexDirection: 'row-reverse', gap: 7, marginTop: 9 },
  tileWrap: { flex: 1 },
  soonCard: { marginTop: 9, backgroundColor: C.tileBg, borderRadius: 14, borderWidth: 1.5, borderColor: C.divider, padding: 12 },
  soonTitle: { fontSize: 14.5, fontWeight: '800', color: C.text, fontFamily: FONT, textAlign: 'right' },
  soonBody: { fontSize: 13, color: C.sub, fontFamily: FONT, textAlign: 'right', marginTop: 4, lineHeight: 20 },
  soonClose: { marginTop: 10, alignSelf: 'flex-end', paddingVertical: 6, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#fff' },
  soonCloseText: { fontSize: 13.5, fontWeight: '800', color: C.green, fontFamily: FONT },
  foodRow: { flexDirection: 'row-reverse', gap: 8, marginTop: 10 },
  foodBox: { flex: 1, backgroundColor: C.tileBg, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 11 },
  foodHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  foodLabel: { fontSize: 12, fontWeight: '800', color: C.sub, fontFamily: FONT },
  foodValue: { fontSize: 15, fontWeight: '800', color: C.sub, fontFamily: FONT, marginTop: 5, textAlign: 'right' },
  readGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 10, justifyContent: 'space-between' },
  contact: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 10, paddingVertical: 6 },
  contactOff: { backgroundColor: C.amberBg, borderWidth: 1, borderColor: C.amberBorder, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12 },
  warnCard: { marginTop: 9, backgroundColor: '#FFF4E0', borderRadius: 14, borderWidth: 1.5, borderColor: '#F3D9A6', padding: 12 },
  warnTitle: { fontSize: 14.5, fontWeight: '800', color: C.amber, fontFamily: FONT, textAlign: 'right' },
  warnBody: { fontSize: 13, color: C.onLight, fontFamily: FONT, textAlign: 'right', marginTop: 4, lineHeight: 20 },
  checkinRow: { marginTop: 9, alignItems: 'center' },
  checkinText: { fontSize: 13, fontWeight: '700', color: C.sub, fontFamily: FONT, textDecorationLine: 'underline' },
  contactText: { fontFamily: FONT, fontSize: 12.5, fontWeight: '800', color: C.sub },
  testRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 4 },
  testText: { fontFamily: FONT, fontSize: 12.5, fontWeight: '800', color: C.green },
  empty: { fontSize: 13.5, fontWeight: '700', color: C.sub, fontFamily: FONT, textAlign: 'right', lineHeight: 21, marginTop: 10, marginBottom: 6 },
});
