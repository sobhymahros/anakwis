import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Icon } from '../icons';
import { C, FONT } from '../theme';
import { CHOICE_LABEL, type Choice } from '../data/sample';

/**
 * The amber interaction warning. It never blocks anything: the medicine is already saved
 * and its schedule is already running when this shows. Both actions only record a choice.
 */
export function InteractionCard({
  text, choice, onContinue, onAsk,
}: { text: string; choice?: Choice; onContinue: () => void; onAsk: () => void }) {
  return (
    <View style={s.card}>
      <View style={s.head}>
        <View style={s.iconBox}>
          <Icon name="alert" size={17} color={C.amber} sw={2.2} />
        </View>
        <Text style={s.text}>{text}</Text>
      </View>

      <View style={s.actions}>
        <Pressable onPress={onContinue} style={[s.btn, s.continueBtn, choice === 'continuing' && s.chosen]}>
          {choice === 'continuing' ? <Icon name="check" size={16} color={C.green} sw={3} /> : null}
          <Text style={[s.btnText, { color: C.green }]}>هكمّل</Text>
        </Pressable>
        <Pressable onPress={onAsk} style={[s.btn, s.askBtn, choice === 'willAsk' && s.askChosen]}>
          {choice === 'willAsk' ? <Icon name="check" size={16} color="#fff" sw={3} /> : null}
          <Text style={[s.btnText, { color: choice === 'willAsk' ? '#fff' : C.onLight }]}>هستشير الدكتور</Text>
        </Pressable>
      </View>

      {choice ? (
        <Text style={s.recorded}>اتسجل: {CHOICE_LABEL[choice]} · الدوا متسجل ومواعيده شغالة</Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.amberBg, borderWidth: 1, borderColor: C.amberBorder, borderRadius: 16, paddingVertical: 11, paddingHorizontal: 12, marginTop: 8, marginBottom: 4 },
  head: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 9 },
  iconBox: { width: 30, height: 30, borderRadius: 10, backgroundColor: '#F6E3BE', alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, fontSize: 13.5, fontWeight: '700', color: C.amberInk, fontFamily: FONT, lineHeight: 21, textAlign: 'right' },
  actions: { flexDirection: 'row-reverse', gap: 8, marginTop: 10 },
  btn: { flex: 1, height: 44, borderRadius: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6 },
  continueBtn: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E2E6DE' },
  askBtn: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E2E6DE' },
  chosen: { borderColor: C.green },
  askChosen: { backgroundColor: C.green, borderColor: C.green },
  btnText: { fontSize: 14.5, fontWeight: '800', fontFamily: FONT },
  recorded: { fontSize: 11.5, fontWeight: '700', color: C.amber, fontFamily: FONT, marginTop: 8, textAlign: 'right' },
});
