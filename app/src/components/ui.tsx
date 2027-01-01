import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform, ScrollView, useWindowDimensions } from 'react-native';
import { Icon, IconName } from '../icons';
import { pillsLabel, daysLabel } from '../data/sample';
import { C, FONT, T, shadow } from '../theme';

/** The one rule the whole home screen follows: a normal tap records or does the
 *  thing, and holding the same element for three seconds opens that element's
 *  own settings. */
export const LONG_PRESS_MS = 3000;

/* ---------- screen shell ---------- */

export function Screen({ children, scroll = true, scrollRef }: { children: React.ReactNode; scroll?: boolean; scrollRef?: React.Ref<ScrollView> }) {
  const { width } = useWindowDimensions();
  const capped = Platform.OS === 'web' ? Math.min(width, 430) : width;
  const body = <View style={[s.screen, { width: capped }]}>{children}</View>;
  if (!scroll) return <View style={s.root}>{body}</View>;
  return (
    <View style={s.root}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        {body}
      </ScrollView>
    </View>
  );
}

/* The design draws a phone status bar inside each screen. On a real phone the OS
   draws it, so this only renders in the web preview (Platform.OS === 'web'). */
export function StatusBarRow({ time = '11:20' }: { time?: string }) {
  if (Platform.OS !== 'web') return <View style={{ height: 8 }} />;
  return (
    <View style={s.sb}>
      <Text style={s.sbTime}>{time}</Text>
      <View style={s.sbIcons}>
        <View style={s.bars}>
          {[4, 6.5, 9, 12].map((h, i) => (
            <View key={i} style={[s.bar, { height: h }]} />
          ))}
        </View>
        <View style={s.wifi}>
          <View style={[s.wifiArc, { width: 12, height: 6, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderWidth: 1.6, borderBottomWidth: 0 }]} />
          <View style={s.wifiDot} />
        </View>
        <View style={s.battery}>
          <View style={s.batteryFill} />
        </View>
      </View>
    </View>
  );
}

/* ---------- header ---------- */

export function PatientHeader({ initial, greeting, name, date, onAvatarLongPress, onNamePress }: { initial: string; greeting: string; name: string; date: string; onAvatarLongPress?: () => void; onNamePress?: () => void }) {
  const nameBlock = (
    <View>
      <Text style={s.t1}>{greeting}</Text>
      {name ? <Text style={s.t2}>{name}</Text> : null}
    </View>
  );
  return (
    <View style={s.hd}>
      {/* dev affordance: long-press the avatar to open the follower view (no accounts yet) */}
      <Pressable onLongPress={onAvatarLongPress} delayLongPress={400} style={s.av}>
        <Text style={s.avText}>{initial}</Text>
      </Pressable>
      {/* tapping the name is how the person changes whose phone this is */}
      {onNamePress ? (
        <Pressable onPress={onNamePress} style={s.nameTap} hitSlop={8}>
          {nameBlock}
        </Pressable>
      ) : (
        nameBlock
      )}
      <View style={s.timePill}>
        <Text style={s.timePillText}>{date}</Text>
      </View>
    </View>
  );
}

export function DetailHeader({ title, sub, onBack, action }: { title: string; sub: string; onBack?: () => void; action?: React.ReactNode }) {
  return (
    <View style={s.dh}>
      <Pressable onPress={onBack} style={s.back}>
        <Icon name="back" size={20} sw={2.6} />
      </Pressable>
      <View style={{ flexShrink: 1 }}>
        <Text style={s.dt}>{title}</Text>
        <Text style={s.ds}>{sub}</Text>
      </View>
      {action}
    </View>
  );
}

/* ---------- atoms ---------- */

export function Card({ children, style }: { children: React.ReactNode; style?: any }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Chip({ label, kind = 'n' }: { label: string; kind?: 'g' | 'r' | 'n' | 'b' | 'amber' }) {
  const map = {
    g: { bg: C.greenTint, fg: C.green },
    r: { bg: C.redTint, fg: C.red },
    n: { bg: '#EEF0EC', fg: '#5A686F' },
    b: { bg: C.blueTint, fg: C.blue },
    amber: { bg: C.amberBg, fg: C.amber },
  }[kind];
  return (
    <View style={[s.chip, { backgroundColor: map.bg }]}>
      <Text style={[s.chipText, { color: map.fg }]}>{label}</Text>
    </View>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={s.mtitleRow}>
      <Text style={s.mtitle}>{children}</Text>
      {right}
    </View>
  );
}

export function AddRow({ label, onPress }: { label: string; onPress?: () => void }) {
  const body = (
    <>
      <Icon name="plus" size={17} color={C.green} sw={3} />
      <Text style={s.addrowText}>{label}</Text>
    </>
  );
  if (!onPress) return <View style={s.addrow}>{body}</View>;
  return (
    <Pressable onPress={onPress} style={s.addrow}>
      {body}
    </Pressable>
  );
}

/* ---------- the two big patient buttons + the siren ---------- */

type BtnKind = 'green' | 'red' | 'alarm';

export function BigButton({
  kind, label, sub, icon, height, labelSize, onPress, onLongPress, style,
}: { kind: BtnKind; label: string; sub: string; icon: IconName; height?: number; labelSize?: number; onPress?: () => void; onLongPress?: () => void; style?: any }) {
  const bg = kind === 'green' ? C.green : kind === 'red' ? C.red : C.alarm;
  const sh = kind === 'green' ? shadow.green : kind === 'red' ? shadow.red : shadow.alarm;
  const alarm = kind === 'alarm';
  const iconBox = alarm ? 48 : 60;
  const size = labelSize ?? (alarm ? T.alarmButton : T.bigButton);
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={LONG_PRESS_MS}
      style={[s.btn, { backgroundColor: bg, height, borderRadius: alarm ? 22 : 26 }, sh, style]}
    >
      <View style={[s.btnIcon, { width: iconBox, height: iconBox, borderRadius: iconBox / 2, backgroundColor: alarm ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.18)' }]}>
        <Icon name={icon} size={alarm ? 26 : kind === 'red' ? 28 : 32} color="#fff" sw={alarm ? 2.2 : kind === 'red' ? 2.6 : 3.2} />
      </View>
      <View>
        <Text style={[s.btnLabel, { fontSize: size }]}>{label}</Text>
        <Text style={[s.btnSub, { fontSize: alarm ? 15 : T.headerSub }]}>{sub}</Text>
      </View>
    </Pressable>
  );
}

export function PrimaryButton({ label, icon = 'check', onPress, height = 62 }: { label: string; icon?: IconName; onPress?: () => void; height?: number }) {
  return (
    <Pressable onPress={onPress} style={[s.primary, { height }, shadow.green]}>
      <Icon name={icon} size={21} color="#fff" sw={3} />
      <Text style={s.primaryText}>{label}</Text>
    </Pressable>
  );
}

export function GhostButton({ label, icon, onPress, style }: { label: string; icon?: IconName; onPress?: () => void; style?: any }) {
  return (
    <Pressable onPress={onPress} style={[s.ghost, style]}>
      {icon ? <Icon name={icon} size={18} sw={2.2} /> : null}
      <Text style={s.ghostText}>{label}</Text>
    </Pressable>
  );
}

/* ---------- tiles ---------- */

export function Tile({ icon, label, tint, color }: { icon: IconName; label: string; tint: string; color: string }) {
  return (
    <View style={s.tile}>
      <View style={[s.tileIcon, { backgroundColor: tint }]}>
        <Icon name={icon} size={21} color={color} sw={2.1} />
      </View>
      <Text style={s.tileLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export type DoseLamp = { label: string; state: 'taken' | 'due' | 'missed' | 'soon' };

export function MedRow({ name, when, taken, remaining, daysLeft, runningOut, lamps, onPress, onLongPress }: {
  name: string; when: string; taken: boolean; remaining?: number; daysLeft?: number; runningOut?: boolean; lamps?: DoseLamp[]; onPress?: () => void; onLongPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={LONG_PRESS_MS} style={s.mrow}>
      <View style={[s.led, { backgroundColor: taken ? C.green : C.ledRed, shadowColor: taken ? C.green : C.ledRed }]}>
        {taken ? <Icon name="check" size={22} color="#fff" sw={3.6} /> : <View style={s.dot} />}
      </View>
      <View style={{ flexShrink: 1 }}>
        <Text style={s.mname}>{name}</Text>
        <Text style={s.mds}>{when}</Text>
        {remaining !== undefined ? (
          <Text style={[s.mpill, runningOut && { color: C.amber }]}>
            فاضل {pillsLabel(remaining)} · {daysLabel(daysLeft ?? 0)}
          </Text>
        ) : null}
      </View>
      <View style={{ marginRight: 'auto', marginLeft: 0, alignItems: 'flex-end', gap: 6 }}>
        {lamps && lamps.length > 0 ? (
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 5, justifyContent: 'flex-end' }}>
            {lamps.map((l, i) => (
              <View key={`${l.label}-${i}`} style={[s.lamp, { backgroundColor: LAMP_BG[l.state], borderColor: LAMP_BORDER[l.state] }]}>
                <View style={[s.lampDot, { backgroundColor: LAMP_DOT[l.state] }]} />
                <Text style={[s.lampText, { color: LAMP_DOT[l.state] }]}>{l.label}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <Chip label={taken ? 'اتاخد' : 'مستني'} kind={taken ? 'g' : 'r'} />
      </View>
    </Pressable>
  );
}

export function ReadingTile({ label, value, unit, at, icon, color }: { label: string; value: string; unit?: string; at: string; icon: IconName; color: string }) {
  return (
    <View style={s.rtile}>
      <View style={s.rtileHead}>
        <Icon name={icon} size={14} color={color} sw={2.2} />
        <Text style={s.rtileLabel}>{label}</Text>
      </View>
      <View style={s.rtileValueRow}>
        <Text style={s.rtileValue}>{value}</Text>
        {unit ? (
          <Text style={[s.rtileUnit, unit === 'في الدقيقة' && { fontFamily: FONT }]}>{unit}</Text>
        ) : null}
      </View>
      <Text style={s.rtileAt}>{at}</Text>
    </View>
  );
}

export function Hint({ children, style }: { children: React.ReactNode; style?: any }) {
  return <Text style={[s.hint, style]}>{children}</Text>;
}

/* ---------- styles ---------- */

const LAMP_BG: Record<DoseLamp['state'], string> = { taken: '#E7F4EE', due: '#FFF4E0', missed: '#FDECEA', soon: '#F1F3EE' };
const LAMP_BORDER: Record<DoseLamp['state'], string> = { taken: '#BFE3D2', due: '#F3D9A6', missed: '#F3C9C2', soon: '#E2E6DE' };
const LAMP_DOT: Record<DoseLamp['state'], string> = { taken: C.green, due: C.amber, missed: C.red, soon: '#9AA6A0' };

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, alignItems: 'center' },
  screen: { flexGrow: 1, backgroundColor: C.bg, paddingHorizontal: 18, paddingBottom: 16 },

  sb: { height: 40, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  sbTime: { fontSize: 16, fontWeight: '700', color: C.text, fontFamily: FONT },
  sbIcons: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, opacity: 0.85 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 1.2 },
  bar: { width: 3, borderRadius: 1, backgroundColor: C.text },
  wifi: { width: 17, height: 12, alignItems: 'center', justifyContent: 'flex-end' },
  wifiArc: { borderColor: C.text },
  wifiDot: { width: 2.4, height: 2.4, borderRadius: 2, backgroundColor: C.text, marginTop: 1 },
  battery: { width: 25, height: 12, borderRadius: 3, borderWidth: 1.2, borderColor: 'rgba(22,35,44,.4)', padding: 1.6 },
  batteryFill: { flex: 1, borderRadius: 1.6, backgroundColor: C.text, maxWidth: 14 },

  hd: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, marginTop: 2 },
  nameTap: { flexShrink: 1 },
  av: { width: 52, height: 52, borderRadius: 18, backgroundColor: '#DDEBE2', alignItems: 'center', justifyContent: 'center' },
  avText: { fontSize: 25, fontWeight: '800', color: C.green, fontFamily: FONT },
  t1: { fontSize: 18, fontWeight: '600', color: C.sub, fontFamily: FONT, textAlign: 'right' },
  t2: { fontSize: 26, fontWeight: '800', color: C.text, fontFamily: FONT, textAlign: 'right' },
  timePill: { marginRight: 'auto', backgroundColor: '#fff', borderRadius: 14, paddingVertical: 7, paddingHorizontal: 11, ...shadow.card },
  timePillText: { fontSize: 13.5, fontWeight: '700', color: C.sub, fontFamily: FONT },

  dh: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginTop: 4, marginBottom: 2 },
  back: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow.card },
  dt: { fontSize: 24, fontWeight: '800', color: C.text, fontFamily: FONT, textAlign: 'right' },
  ds: { fontSize: 13.5, fontWeight: '600', color: C.sub, fontFamily: FONT, textAlign: 'right' },

  card: { backgroundColor: '#fff', borderRadius: 22, ...shadow.card },
  chip: { borderRadius: 99, paddingVertical: 3, paddingHorizontal: 9 },
  chipText: { fontSize: T.chip, fontWeight: '700', fontFamily: FONT },
  mtitleRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  mtitle: { fontSize: T.sectionTitle, fontWeight: '800', color: C.text, fontFamily: FONT },
  addrow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7, borderTopWidth: 1, borderTopColor: C.divider, paddingTop: 12, paddingBottom: 4 },
  addrowText: { fontSize: 16, fontWeight: '800', color: C.green, fontFamily: FONT },

  btn: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 18, paddingHorizontal: 22 },
  btnIcon: { alignItems: 'center', justifyContent: 'center' },
  btnLabel: { fontWeight: '800', color: '#fff', fontFamily: FONT, textAlign: 'right' },
  btnSub: { fontWeight: '600', color: '#fff', opacity: 0.92, fontFamily: FONT, textAlign: 'right' },

  primary: { borderRadius: 18, backgroundColor: C.green, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryText: { fontSize: 19, fontWeight: '800', color: '#fff', fontFamily: FONT },
  ghost: { height: 56, borderRadius: 16, backgroundColor: '#fff', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, shadowColor: '#16232C', shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  ghostText: { fontSize: 17, fontWeight: '800', color: C.onLight, fontFamily: FONT },

  tile: { flex: 1, backgroundColor: '#fff', borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 2, ...shadow.card },
  tileIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontSize: 12.5, fontWeight: '800', color: C.onLight, fontFamily: FONT },

  mrow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 13, borderTopWidth: 1, borderTopColor: C.divider, paddingVertical: 11 },
  led: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.14, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } },
  dot: { width: 13, height: 13, borderRadius: 7, backgroundColor: 'rgba(255,255,255,.9)' },
  mname: { fontSize: T.rowName, fontWeight: '700', color: C.text, fontFamily: FONT, textAlign: 'right' },
  mpill: { fontSize: 12, fontWeight: '800', color: C.sub, fontFamily: FONT, marginTop: 2, textAlign: 'right' },
  mds: { fontSize: T.secondary, fontWeight: '600', color: C.sub, fontFamily: FONT, marginTop: 1, textAlign: 'right' },

  lamp: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, borderRadius: 9, borderWidth: 1, paddingVertical: 3, paddingHorizontal: 6 },
  lampDot: { width: 7, height: 7, borderRadius: 4 },
  lampText: { fontSize: 11, fontWeight: '800', fontFamily: FONT },
  rtile: { width: '48.5%', backgroundColor: C.tileBg, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 },
  rtileHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5 },
  rtileLabel: { fontSize: 12.5, fontWeight: '800', color: C.sub, fontFamily: FONT },
  rtileValueRow: { flexDirection: 'row-reverse', alignItems: 'baseline', gap: 3, marginTop: 3 },
  rtileValue: { fontSize: 25, fontWeight: '800', color: C.text, fontFamily: FONT, writingDirection: 'ltr' },
  rtileUnit: { fontSize: T.unit, fontWeight: '700', color: C.sub, writingDirection: 'ltr' },
  rtileAt: { fontSize: 11.5, fontWeight: '700', color: C.sub, fontFamily: FONT, textAlign: 'right' },

  hint: { fontSize: T.hint, fontWeight: '600', color: C.sub, fontFamily: FONT, textAlign: 'center', lineHeight: 19 },
});
