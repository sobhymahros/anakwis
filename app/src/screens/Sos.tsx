import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C, FONT, shadow } from '../theme';
import { Icon } from '../icons';
import { StatusBarRow, Hint } from '../components/ui';
import type { Follower } from '../store';
import { waLink } from './Followers';

/** His words, exactly, for the followers' WhatsApp message. */
export const SOS_TEXT =
  'ضغط على زر الحقوني علشان كده جت لك الرسالة دي على الواتساب. إن شاء الله يكون كويس، بس يا ريت تتواصل معه أو تروح له. هو ما طلبش الإسعاف، هو بيوصل لكم بس. الحقوني خير بإذن الله.';

/** The same message when he pressed «أنا تعبان» instead. */
export const UNWELL_TEXT =
  'ضغط على زر أنا تعبان علشان كده جت لك الرسالة دي على الواتساب. إن شاء الله يكون كويس، بس يا ريت تتواصل معه أو تروح له. هو ما طلبش الإسعاف، هو بيوصل لكم بس. الحقوني خير بإذن الله.';

/**
 * «الحقوني» and «أنا تعبان»: a contact page, not a dead end.
 * The ambulance is one tap; each follower has a call and a WhatsApp button.
 */
export function Sos({
  mode,
  followers,
  contactName,
  onAddContact,
  onCall,
  onStopSiren,
  onStartSiren,
  onDone,
}: {
  mode: 'sos' | 'unwell';
  followers: Follower[];
  contactName?: string;
  onAddContact: () => void;
  onCall: (follower?: Follower) => void;
  onStopSiren: () => void;
  onStartSiren: () => void;
  onDone: () => void;
}) {
  const sos = mode === 'sos';
  const accent = sos ? C.alarm : C.red;
  const text = sos ? SOS_TEXT : UNWELL_TEXT;
  const first = followers[0];

  return (
    <View style={[s.root, { backgroundColor: sos ? '#FFF7F3' : C.bg }]}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <StatusBarRow />
        <View style={[s.circle, { backgroundColor: accent }]}>
          <Icon name="siren" size={sos ? 58 : 50} color="#fff" sw={2.1} />
        </View>

        <Text style={s.title}>{sos ? 'الحقوني' : 'إنت قلت إنك تعبان'}</Text>
        <Text style={s.sub}>
          {followers.length
            ? sos
              ? 'كلّم حد قريب منك، أو الإسعاف.'
              : 'تقدر تكلم حد يطمن عليك.'
            : 'دوس على الإسعاف تحت. ولو حابب، ضيف حد تتابع معاه بعدين.'}
        </Text>

        <Pressable onPress={() => Linking.openURL('tel:123').catch(() => {})} style={[s.ambulance, shadow.green]}>
          <Icon name="phone" size={24} color="#fff" sw={2.3} />
          <Text style={s.ambulanceText}>اتصل بالإسعاف ١٢٣</Text>
        </Pressable>

        {followers.length === 0 ? (
          <Pressable onPress={onAddContact} style={s.addContact}>
            <Icon name="plus" size={20} color={C.green} sw={2.4} />
            <Text style={s.addContactText}>ضيف رقم حد قريب منك</Text>
          </Pressable>
        ) : null}

        {followers.map((f, i) => (
          <View key={f.id} style={s.followerCard}>
            <View style={s.followerHead}>
              <View style={s.avatar}>
                <Text style={s.avatarText}>{(f.name || '؟').slice(0, 1)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.followerName}>{f.name}</Text>
                <Text style={s.followerPhone}>{f.phone}</Text>
              </View>
              {i === 0 ? <Text style={s.firstTag}>الأول</Text> : null}
            </View>
            <View style={s.actions}>
              <Pressable onPress={() => { onCall(f); Linking.openURL(`tel:${f.phone.replace(/[^\d+]/g, '')}`).catch(() => {}); }} style={s.callBtn}>
                <Icon name="phone" size={18} color={C.green} sw={2.3} />
                <Text style={s.callText}>اتصل</Text>
              </Pressable>
              <Pressable onPress={() => Linking.openURL(waLink(f.phone, text)).catch(() => {})} style={s.waBtn}>
                <Icon name="whats" size={18} color="#fff" sw={2.2} />
                <Text style={s.waText}>رسالة واتساب</Text>
              </Pressable>
            </View>
          </View>
        ))}

        {followers.length > 0 ? (
          <Pressable
            onPress={() => followers.forEach((f) => Linking.openURL(waLink(f.phone, text)).catch(() => {}))}
            style={s.allBtn}
          >
            <Icon name="send" size={18} color={C.green} sw={2.2} />
            <Text style={s.allText}>ابعت الرسالة لكل المتابعين</Text>
          </Pressable>
        ) : null}

        {contactName ? (
          <Pressable onPress={() => { onCall(first); if (contactName) Linking.openURL('tel:123').catch(() => {}); }} style={s.legacy}>
            <Text style={s.legacyText}>الطوارئ: {contactName}</Text>
          </Pressable>
        ) : null}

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

        <Hint style={{ marginTop: 10 }}>التطبيق ما بيكلمش حد لوحده: بيفتحلك المكالمة أو الرسالة وإنت اللي بتدوس إرسال.</Hint>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 30 },
  circle: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 6 },
  title: { fontFamily: FONT, fontSize: 30, fontWeight: '800', color: C.text, textAlign: 'center', marginTop: 14 },
  sub: { fontFamily: FONT, fontSize: 15, color: C.sub, textAlign: 'center', marginTop: 6, lineHeight: 24 },
  ambulance: { marginTop: 18, height: 64, borderRadius: 18, backgroundColor: C.green, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 10 },
  ambulanceText: { fontFamily: FONT, fontSize: 20, fontWeight: '800', color: '#fff' },
  addContact: { marginTop: 12, height: 52, borderRadius: 14, borderWidth: 1.5, borderColor: C.green, borderStyle: 'dashed', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  addContactText: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: C.green },
  followerCard: { marginTop: 12, backgroundColor: '#fff', borderRadius: 16, padding: 12, borderWidth: 1.5, borderColor: C.divider },
  followerHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.greenTint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.green },
  followerName: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text, textAlign: 'right' },
  followerPhone: { fontFamily: FONT, fontSize: 12.5, color: C.sub, textAlign: 'right' },
  firstTag: { fontFamily: FONT, fontSize: 11.5, fontWeight: '800', color: C.green, backgroundColor: C.greenTint, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  actions: { flexDirection: 'row-reverse', gap: 8, marginTop: 10 },
  callBtn: { flex: 1, height: 46, borderRadius: 12, borderWidth: 1.5, borderColor: C.green, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6 },
  callText: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: C.green },
  waBtn: { flex: 1.4, height: 46, borderRadius: 12, backgroundColor: '#25D366', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6 },
  waText: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: '#fff' },
  allBtn: { marginTop: 12, height: 50, borderRadius: 14, backgroundColor: '#E9F8EF', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  allText: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: C.green },
  legacy: { marginTop: 12, alignItems: 'center', paddingVertical: 8 },
  legacyText: { fontFamily: FONT, fontSize: 13.5, color: C.sub, fontWeight: '700' },
  stop: { marginTop: 14, height: 56, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.divider, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  stopText: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.onLight },
  siren: { marginTop: 14, height: 54, borderRadius: 14, borderWidth: 1.5, borderColor: C.red, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sirenText: { fontFamily: FONT, fontSize: 15.5, fontWeight: '800' },
  done: { marginTop: 8, height: 48, alignItems: 'center', justifyContent: 'center' },
  doneText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.sub },
});
