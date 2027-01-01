import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C, FONT, shadow, T } from '../theme';
import { Icon } from '../icons';
import { Card, SectionTitle, Chip, BigButton, MedRow, AddRow, Hint, StatusBarRow, PatientHeader, LONG_PRESS_MS } from '../components/ui';
import { ReadingTiles } from '../components/ReadingTiles';
import { MealTiles } from '../components/MealTiles';
import { daysLeft, isRunningOut, interactionCards, type Med, type Choice, type Reading } from '../data/sample';
import { InteractionCard } from '../components/InteractionCard';
import { PrayerStrip } from '../components/PrayerStrip';
import { READING_DEFS, type ReadingKind } from '../data/readings';
import { clockLabel, dateLabel, greetingLabel, todayLabel } from '../dates';
import { timeLabel } from '../alarm-time';
import type { Checkins, FoodEntry, PrayerSettings, ScanEntry } from '../store';

export type ReportScope = 'all' | 'check' | 'meds' | 'food' | 'water';

/**
 * The patient's home.
 *
 * Order, as the patient asked for it:
 *  1. the three big buttons first, with nothing written above them but his name,
 *  2. the emergency number straight under them,
 *  3. then the check-in card, the readings, the medicines, and the food and
 *     water tiles.
 *
 * One rule everywhere on this screen: a normal tap records or does the thing,
 * and holding the same element for three seconds opens its own settings.
 */
export function PatientHome({
  variant = 'full',
  meds,
  choices,
  onChoice,
  onReport,
  onFollowers,
  readings,
  mutedAlerts,
  onOpenReading,
  onStopAlert,
  onAddFood,
  onEditTimes,
  onRecordMeal,
  food,
  foodTimes,
  drinkTimes,
  checkins,
  checkinDue,
  onAnswerCheckin,
  checkState,
  lastCheckAt,
  patientName,
  contactName,
  onSos,
  onUnwell,
  onEditContact,
  onTestAlarm,
  onMedTaken,
  onMedEdit,
  onAddMed,
  onEditCheckins,
  onScans,
  onProfile,
  onChangePerson,
  onPrayers,
  prayers,
  gapMinutes,
}: {
  variant?: 'full' | 'min';
  meds: Med[];
  choices: Record<string, Choice>;
  onChoice?: (medId: string, c: Choice) => void;
  onReport: (scope: ReportScope) => void;
  onFollowers: () => void;
  readings: Reading[];
  mutedAlerts: string[];
  onOpenReading: (kind: ReadingKind) => void;
  onStopAlert: (kind: ReadingKind) => void;
  onAddFood: (kind: 'food' | 'drink') => void;
  onEditTimes: (kind: 'food' | 'drink') => void;
  /** a tile for one scheduled time: the tap records that meal or drink */
  onRecordMeal: (kind: 'food' | 'drink', slot: string) => void;
  food: FoodEntry[];
  foodTimes: string[];
  drinkTimes: string[];
  checkins: Checkins;
  checkinDue?: string;
  onAnswerCheckin: (kind: 'ok' | 'tired') => void;
  checkState?: 'ok' | 'tired';
  lastCheckAt?: string;
  patientName?: string;
  contactName?: string;
  onSos: () => void;
  onUnwell: () => void;
  onEditContact: () => void;
  onTestAlarm: () => void;
  /** tap a medicine row: that dose is recorded as taken */
  onMedTaken: (m: Med) => void;
  /** hold a medicine row for three seconds: its own settings */
  onMedEdit: (m: Med) => void;
  onAddMed: () => void;
  onEditCheckins: () => void;
  onScans: () => void;
  onProfile: () => void;
  /** tapping the name opens the screen that changes whose phone this is */
  onChangePerson: () => void;
  onPrayers: () => void;
  prayers?: PrayerSettings;
  gapMinutes: number;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const medsY = useRef(0);
  const cards = interactionCards(meds);
  const name = (patientName ?? '').trim();
  const lastCheck = lastCheckAt ? clockLabel(new Date(lastCheckAt)) : 'لسه ما قلتش';

  const lastOf = (kind: 'food' | 'drink') => food.filter((f) => f.kind === kind).slice(-1)[0];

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

  const checkCard = (
    <Card style={{ marginTop: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 }}>
      <View style={s.checkRow}>
        <View>
          <Text style={s.k}>آخر مرة قلت «أنا كويس»</Text>
          <View style={s.vRow}>
            {lastCheckAt ? <Icon name="check" size={18} color={C.green} sw={3.2} /> : null}
            <Text style={[s.v, { color: lastCheckAt ? C.green : C.sub }]}>{lastCheck}</Text>
          </View>
        </View>
      </View>
      <Pressable onPress={onEditCheckins} style={s.checkinRow}>
        <Text style={s.checkinText}>
          مواعيد الفحص ووقت النوم{checkins.enabled ? ` · ${checkins.times.map(timeLabel).join(' · ')}` : ' · مقفول'}
        </Text>
      </Pressable>
    </Card>
  );

  const threeButtons = (
    <>
      <CheckinBlink due={!!checkinDue}>
        <BigButton
          kind="green"
          label="أنا كويس"
          sub={checkState === 'ok' ? 'اتسجلت حالًا' : 'حالتي تمام'}
          icon="check"
          height={132}
          onPress={() => onAnswerCheckin('ok')}
          onLongPress={onEditCheckins}
        />
      </CheckinBlink>
      <View style={{ height: 9 }} />
      <BigButton
        kind="red"
        label="أنا تعبان"
        sub={checkState === 'tired' ? 'اتسجلت حالًا' : 'مكالمة جاهزة'}
        icon="alert"
        height={132}
        onPress={onUnwell}
        onLongPress={onEditCheckins}
      />
      <View style={{ height: 9 }} />
      <BigButton
        kind="alarm"
        label="الحقوني"
        sub="جرس بصوت عالي ومكالمة"
        icon="siren"
        height={78}
        onPress={onSos}
        onLongPress={onEditContact}
      />
    </>
  );

  const emergencyRow = (
    <Pressable onPress={onEditContact} onLongPress={onEditContact} delayLongPress={LONG_PRESS_MS} style={[s.contact, !contactName && s.contactOff]}>
      <Icon name={contactName ? 'phone' : 'alert'} size={15} color={contactName ? C.sub : C.amber} sw={2.2} />
      <Text style={[s.contactText, !contactName && { color: C.amber }]}>
        {contactName ? `الطوارئ: ${contactName} · تغيير` : 'مفيش رقم طوارئ متسجل · اضغط وسجّله'}
      </Text>
    </Pressable>
  );

  if (variant === 'min') {
    return (
      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
        <StatusBarRow />
        <PatientHeader
          initial={name ? name.charAt(0) : 'أ'}
          greeting={name ? greetingLabel() : 'أهلاً بيك'}
          name={name}
          date={todayLabel()}
          onAvatarLongPress={onFollowers}
          onNamePress={onChangePerson}
        />
        <View style={{ height: 16 }} />
        <BigButton kind="green" label="أنا كويس" sub={checkState === 'ok' ? 'اتسجلت حالًا' : 'حالتي تمام'} icon="check" height={150} labelSize={38} onPress={() => onAnswerCheckin('ok')} onLongPress={onEditCheckins} />
        <View style={{ height: 12 }} />
        <BigButton kind="red" label="أنا تعبان" sub={checkState === 'tired' ? 'اتسجلت حالًا' : 'مكالمة جاهزة'} icon="alert" height={150} labelSize={38} onPress={onUnwell} />
        <View style={{ height: 12 }} />
        <BigButton kind="alarm" label="الحقوني" sub="جرس بصوت عالي ومكالمة" icon="siren" height={96} labelSize={28} onPress={onSos} onLongPress={onEditContact} />
        <View style={{ height: 12 }} />
        {emergencyRow}
        {checkCard}
        {prayers?.enabled ? (
          <PrayerStrip kind={prayers.kind} offsetMinutes={prayers.offsetMinutes} onPress={onPrayers} />
        ) : null}
      </ScrollView>
    );
  }

  return (
    <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 28 }}>
      <StatusBarRow />
      <PatientHeader
        initial={name ? name.charAt(0) : 'أ'}
        greeting={name ? greetingLabel() : 'أهلاً بيك'}
        name={name}
        date={todayLabel()}
        onAvatarLongPress={onFollowers}
        onNamePress={onChangePerson}
      />

      {/* ١ + ٢: the three buttons first, the emergency number straight under them */}
      {threeButtons}
      {emergencyRow}

      {checkCard}

      {prayers?.enabled ? (
        <PrayerStrip kind={prayers.kind} offsetMinutes={prayers.offsetMinutes} onPress={onPrayers} />
      ) : null}

      {checkinDue ? (
        <Pressable onPress={() => onAnswerCheckin('ok')} style={s.dueCard}>
          <Text style={s.dueTitle}>إنت كويس؟</Text>
          <Text style={s.dueBody}>دوس «أنا كويس» أو «أنا تعبان» عشان نطمن عليك ونطمّن اللي بيتابعك.</Text>
        </Pressable>
      ) : null}

      {gapWarning ? (
        <View style={s.warnCard}>
          <Text style={s.warnTitle}>فاصل الأكل والدوا</Text>
          <Text style={s.warnBody}>{gapWarning}</Text>
        </View>
      ) : null}

      <Pressable onPress={onTestAlarm} style={s.testRow}>
        <Icon name="bell" size={15} color={C.green} sw={2.2} />
        <Text style={s.testText}>جرّب المنبّه</Text>
      </Pressable>

      <View style={s.tiles}>
        <Pressable onPress={onFollowers} style={s.tileWrap}>
          <Tile icon="users" label="المتابعين" tint={C.greenTint} color={C.green} />
        </Pressable>
        <Pressable onPress={onProfile} style={s.tileWrap}>
          <Tile icon="doc" label="بياناتي" tint="#F1F3EE" color={C.onLight} />
        </Pressable>
      </View>
      <View style={[s.tiles, { marginTop: 8 }]}>
        <Pressable onPress={onScans} style={s.tileWrap}>
          <Tile icon="scan" label="الأشعة والتحاليل" tint="#E7F1F8" color="#2C6E9B" />
        </Pressable>
        <Pressable onPress={() => onReport('all')} style={s.tileWrap}>
          <Tile icon="doc" label="الفحص اليومي" tint={C.greenTint} color={C.green} />
        </Pressable>
      </View>
      <View style={[s.tiles, { marginTop: 8 }]}>
        <Pressable onPress={onPrayers} style={s.tileWrap}>
          <Tile icon="bell" label={prayers?.enabled ? 'مواقيت الصلاة' : 'مواقيت الصلاة · مقفول'} tint="#F3EEF9" color={C.purple} />
        </Pressable>
        <View style={s.tileWrap} />
      </View>

      {/* the four readings */}
      <View style={{ marginTop: 12 }}>
        <SectionTitle right={<Pressable onPress={() => onReport('all')}><Text style={s.smallLink}>تقرير</Text></Pressable>}>
          القراءات
        </SectionTitle>
        <ReadingTiles readings={readings} muted={mutedAlerts} onOpen={onOpenReading} onStop={onStopAlert} />
      </View>

      {/* medicines */}
      <View onLayout={(e) => { medsY.current = e.nativeEvent.layout.y; }}>
        <Card style={{ marginTop: 12, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 4 }}>
          <SectionTitle right={<Pressable onPress={() => onReport('meds')}><Text style={s.smallLink}>تقرير</Text></Pressable>}>
            أدوية اليوم
          </SectionTitle>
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
                  onPress={() => onMedTaken(m)}
                  onLongPress={() => onMedEdit(m)}
                />
                {!!(m.times && m.times.length) && (
                  <Text style={s.medTimes}>{m.times.map(timeLabel).join(' · ')}</Text>
                )}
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

      {/* food */}
      <Card style={{ marginTop: 10, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 12 }}>
        <SectionTitle right={<Pressable onPress={() => onReport('food')}><Text style={s.smallLink}>تقرير</Text></Pressable>}>
          الأكل
        </SectionTitle>
        <View style={{ marginTop: 8 }}>
          <MealTiles
            kind="food"
            times={foodTimes}
            entries={food}
            onRecord={(slot) => onRecordMeal('food', slot)}
            onSettings={() => onEditTimes('food')}
          />
        </View>
        <AddRow label="سجّل حاجة تانية" onPress={() => onAddFood('food')} />
      </Card>

      {/* water */}
      <Card style={{ marginTop: 10, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 12 }}>
        <SectionTitle right={<Pressable onPress={() => onReport('water')}><Text style={s.smallLink}>تقرير</Text></Pressable>}>
          الشرب
        </SectionTitle>
        <View style={{ marginTop: 8 }}>
          <MealTiles
            kind="drink"
            times={drinkTimes}
            entries={food}
            onRecord={(slot) => onRecordMeal('drink', slot)}
            onSettings={() => onEditTimes('drink')}
          />
        </View>
        <AddRow label="سجّل شرب" onPress={() => onAddFood('drink')} />
      </Card>

      <View style={{ height: 10 }} />
    </ScrollView>
  );
}

/** The «أنا كويس» tile blinks while a scheduled check-in is waiting for an answer. */
function CheckinBlink({ due, children }: { due: boolean; children: React.ReactNode }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!due) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [due, pulse]);
  return (
    <View style={{ marginTop: 9 }}>
      {children}
      {due ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: 18, borderWidth: 4, borderColor: '#B3261E', opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.15, 1] }) }]}
        />
      ) : null}
    </View>
  );
}

function Tile({ icon, label, tint, color }: { icon: any; label: string; tint: string; color: string }) {
  return (
    <View style={[s.tile, { backgroundColor: tint }]}>
      <Icon name={icon} size={20} color={color} sw={2.2} />
      <Text style={[s.tileLabel, { color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  checkRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'flex-start' },
  k: { fontSize: T.label, fontWeight: '600', color: C.sub, fontFamily: FONT, textAlign: 'right' },
  vRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginTop: 1 },
  v: { fontSize: T.cardValue, fontWeight: '800', color: C.text, fontFamily: FONT, textAlign: 'right' },
  checkinRow: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.divider },
  checkinText: { fontFamily: FONT, fontSize: 13.5, color: C.sub, textAlign: 'right', fontWeight: '700' },
  dueCard: { marginTop: 9, backgroundColor: '#FFF4E0', borderRadius: 14, borderWidth: 1.5, borderColor: '#F3D9A6', padding: 14 },
  dueTitle: { fontFamily: FONT, fontSize: 17, fontWeight: '800', color: '#8A5A00', textAlign: 'right' },
  dueBody: { fontFamily: FONT, fontSize: 13.5, color: '#8A5A00', textAlign: 'right', marginTop: 4, lineHeight: 21 },
  warnCard: { marginTop: 9, backgroundColor: '#FFF4E0', borderRadius: 14, borderWidth: 1.5, borderColor: '#F3D9A6', padding: 12 },
  warnTitle: { fontFamily: FONT, fontSize: 14.5, fontWeight: '800', color: '#8A5A00', textAlign: 'right' },
  warnBody: { fontFamily: FONT, fontSize: 13, color: '#8A5A00', textAlign: 'right', marginTop: 4, lineHeight: 20 },
  contact: { marginTop: 10, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8 },
  contactOff: { backgroundColor: '#FFF4E0', borderRadius: 12 },
  contactText: { fontFamily: FONT, fontSize: 13, fontWeight: '700', color: C.sub, textAlign: 'center' },
  testRow: { marginTop: 4, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8 },
  testText: { fontFamily: FONT, fontSize: 13.5, fontWeight: '700', color: C.green },
  tiles: { flexDirection: 'row-reverse', gap: 8, marginTop: 10 },
  tileWrap: { flex: 1 },
  tile: { borderRadius: 16, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderColor: C.divider },
  tileLabel: { fontFamily: FONT, fontSize: 13.5, fontWeight: '800' },
  smallLink: { fontFamily: FONT, fontSize: 12.5, fontWeight: '800', color: C.green },
  empty: { fontFamily: FONT, fontSize: 13.5, color: C.sub, textAlign: 'right', marginTop: 8, lineHeight: 21 },
  medTimes: { fontFamily: FONT, fontSize: 12.5, color: C.green, textAlign: 'right', marginTop: -4, marginBottom: 6, fontWeight: '700' },
});
