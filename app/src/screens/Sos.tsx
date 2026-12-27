import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform, Linking, ScrollView } from 'react-native';
import { Icon } from '../icons';
import { C, FONT, shadow } from '../theme';
import { StatusBarRow, Hint } from '../components/ui';
import type { EmergencyContact } from '../store';

/**
 * Two states, one screen:
 *  - 'sos'    : «الحقوني». The siren is already ringing and loops until it is stopped here.
 *  - 'unwell' : «أنا تعبان». Calm, no siren, offers the same call, with a button to start the siren.
 * Neither state contacts anyone by itself: the call button opens the phone dialler with the number filled.
 */
export function Sos({
  mode,
  contact,
  onCall,
  onStopSiren,
  onStartSiren,
  onDone,
}: {
  mode: 'sos' | 'unwell';
  contact: EmergencyContact;
  onCall: () => void;
  onStopSiren: () => void;
  onStartSiren: () => void;
  onDone: () => void;
}) {
  const sos = mode === 'sos';
  const accent = sos ? C.alarm : C.amber;
  const whatsapp = () => {
    const digits = contact.phone.replace(/[^\d]/g, '');
    const intl = digits.startsWith('0') ? `20${digits.slice(1)}` : digits;
    Linking.openURL(`https://wa.me/${intl}`).catch(() => {});
  };
  const call = () => {
    onCall();
    const digits = contact.phone.replace(/[^\d+]/g, '');
    Linking.openURL(`tel:${digits}`).catch(() => {});
  };

  return (
    <View style={[s.root, { backgroundColor: sos ? '#FFF7F3' : C.bg }]}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.inner}>
          <StatusBarRow />
          <View style={[s.circle, { backgroundColor: accent }]}>
            <Icon name="siren" size={sos ? 64 : 54} color="#fff" sw={2.1} />
          </View>

          <Text style={s.title}>{sos ? 'الحقوني' : 'إنت قلت إنك تعبان'}</Text>
          <Text style={s.sub}>
            {sos ? 'الجرس شغال وبيفضل يرن لحد ما توقفه.' : 'تقدر تكلم حد يطمن عليك.'}
          </Text>

          <View style={{ flex: 1 }} />

          <Pressable onPress={call} style={[s.call, shadow.green]}>
            <Icon name="phone" size={26} color="#fff" sw={2.3} />
            <Text style={s.callText}>اتصل بـ {contact.name}</Text>
          </Pressable>

          <Pressable onPress={whatsapp} style={s.wa}>
            <Text style={s.waText}>واتساب {contact.name}</Text>
          </Pressable>

          {sos ? (
            <Pressable onPress={onStopSiren} style={s.stop}>
              <Icon name="bell" size={20} color={C.onLight} sw={2.2} />
              <Text style={s.stopText}>وقف الجرس</Text>
            </Pressable>
          ) : (
            <>
              <Pressable onPress={onStartSiren} style={s.siren}>
                <Icon name="siren" size={20} color={accent} sw={2.2} />
                <Text style={[s.sirenText, { color: accent }]}>شغّل الجرس بصوت عالي</Text>
              </Pressable>
              <Pressable onPress={onDone} style={s.done}>
                <Text style={s.doneText}>رجعت كويس</Text>
              </Pressable>
            </>
          )}

          <Hint style={{ marginTop: 10 }}>مفيش حد اتبلّغ لوحده. المكالمة إنت اللي بتعملها من هنا.</Hint>
          {Platform.OS === 'web' ? (
            <Hint style={{ marginTop: 4 }}>الجرس بصوت عالي شغال في تطبيق الأندرويد بس.</Hint>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, alignItems: 'center' },
  scroll: { flexGrow: 1, justifyContent: 'center' },
  inner: { flex: 1, width: '100%', maxWidth: 430, paddingHorizontal: 18, paddingBottom: 16 },
  circle: { width: 150, height: 150, borderRadius: 75, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginTop: 26, ...shadow.alarm },
  title: { fontFamily: FONT, fontSize: 38, fontWeight: '800', color: C.text, textAlign: 'center', marginTop: 18 },
  sub: { fontFamily: FONT, fontSize: 17, fontWeight: '700', color: C.onLight, textAlign: 'center', marginTop: 8, lineHeight: 26 },
  call: { height: 84, borderRadius: 20, backgroundColor: C.green, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 10 },
  callText: { fontFamily: FONT, fontSize: 24, fontWeight: '800', color: '#fff' },
  wa: { marginTop: 10, height: 52, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#CFE7DA', alignItems: 'center', justifyContent: 'center' },
  waText: { fontSize: 17, fontWeight: '800', color: C.green, fontFamily: FONT },
  stop: { marginTop: 12, height: 68, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#E2E6DE', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  stopText: { fontFamily: FONT, fontSize: 20, fontWeight: '800', color: C.onLight },
  siren: { marginTop: 12, height: 62, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.amberBorder, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sirenText: { fontFamily: FONT, fontSize: 18, fontWeight: '800' },
  done: { marginTop: 10, height: 50, alignItems: 'center', justifyContent: 'center' },
  doneText: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.sub },
});
