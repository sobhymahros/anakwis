import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Icon } from '../icons';
import { C, FONT, shadow } from '../theme';
import { Screen, StatusBarRow, Hint } from '../components/ui';
import { welcome as W } from '../data/sample';

/**
 * First screen — the design's r7-01 «البداية».
 * One question decides which side of the app opens: the patient, or the family member.
 */
export function Welcome({ onPatient, onFollower }: { onPatient: () => void; onFollower: () => void }) {
  return (
    <Screen scroll={false}>
      <StatusBarRow />
      <View style={{ flex: 1 }} />
      <View style={s.hero}>
        <View style={s.logo}>
          <Icon name="check" size={44} color="#fff" sw={3.4} />
        </View>
        <Text style={s.app}>{W.app}</Text>
        <Text style={s.tagline}>{W.tagline}</Text>
        <View style={s.steps}>
          <Icon name="clock" size={15} color={C.green} sw={2.4} />
          <Text style={s.stepsText}>{W.steps}</Text>
        </View>
      </View>

      <Text style={s.question}>{W.question}</Text>

      <Pressable onPress={onPatient} style={[s.primary, shadow.green]}>
        <Icon name="check" size={30} color="#fff" sw={3} />
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={s.primaryTitle}>{W.patient.title}</Text>
          <Text style={s.primarySub}>{W.patient.sub}</Text>
        </View>
      </Pressable>

      <Pressable onPress={onFollower} style={s.secondary}>
        <Icon name="users" size={30} color={C.onLight} sw={2.1} />
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={s.secondaryTitle}>{W.follower.title}</Text>
          <Text style={s.secondarySub}>{W.follower.sub}</Text>
        </View>
      </Pressable>

      <View style={{ flex: 1 }} />
      <Hint>{W.hint}</Hint>
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center' },
  logo: { width: 84, height: 84, borderRadius: 26, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', ...shadow.green },
  app: { fontSize: 34, fontWeight: '800', color: C.text, fontFamily: FONT, marginTop: 14 },
  tagline: { fontSize: 15, fontWeight: '700', color: C.sub, fontFamily: FONT, marginTop: 5, textAlign: 'center', lineHeight: 22 },
  steps: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginTop: 14, backgroundColor: C.greenTint, borderRadius: 12, paddingVertical: 7, paddingHorizontal: 13 },
  stepsText: { fontSize: 13, fontWeight: '800', color: C.green, fontFamily: FONT },
  question: { fontSize: 20, fontWeight: '800', color: C.text, fontFamily: FONT, marginTop: 26, textAlign: 'right' },
  primary: { marginTop: 11, height: 96, borderRadius: 18, backgroundColor: C.green, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 13 },
  primaryTitle: { fontSize: 21, fontWeight: '800', color: '#fff', fontFamily: FONT, textAlign: 'right' },
  primarySub: { fontSize: 13.5, fontWeight: '700', color: '#fff', opacity: 0.9, fontFamily: FONT, marginTop: 2, textAlign: 'right' },
  secondary: { marginTop: 10, height: 96, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E2E6DE', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 13 },
  secondaryTitle: { fontSize: 21, fontWeight: '800', color: C.text, fontFamily: FONT, textAlign: 'right' },
  secondarySub: { fontSize: 13.5, fontWeight: '700', color: C.sub, fontFamily: FONT, marginTop: 2, textAlign: 'right' },
});
