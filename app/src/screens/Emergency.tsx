import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Linking, Platform } from 'react-native';
import { Screen, DetailHeader, Card, SectionTitle, Hint } from '../components/ui';
import { C, FONT } from '../theme';
import type { EmergencyContact } from '../store';

/**
 * The one number the patient can reach from «الحقوني» and «أنا تعبان».
 * It is typed by the user and stays on this phone: nothing is uploaded and
 * nothing is called automatically.
 */
export function Emergency({
  initial,
  onSave,
  onClear,
  onBack,
  setup = false,
  onSkip,
  ownPhone,
}: {
  initial?: EmergencyContact;
  /** the patient's own number, so it can never be saved as his emergency contact */
  ownPhone?: string;
  onSave: (c: EmergencyContact) => void;
  onClear?: () => void;
  onBack: () => void;
  /** first-run step: the same screen, but it can be passed over */
  setup?: boolean;
  onSkip?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [error, setError] = useState('');

  const save = () => {
    const cleanName = name.trim();
    const cleanPhone = phone.replace(/[^\d+]/g, '');
    if (cleanName.length < 2) return setError('اكتب اسم الشخص');
    if (cleanPhone.replace(/\D/g, '').length < 8) return setError('رقم الموبايل ناقص');
    const digits = cleanPhone.replace(/\D/g, '').replace(/^20/, '0');
    const own = String(ownPhone || '').replace(/\D/g, '').replace(/^20/, '0');
    if (own && digits && (digits === own || digits.slice(-10) === own.slice(-10))) {
      return setError('ده رقمك إنت. اكتب رقم حد تاني تقدر تكلمه وقت الطوارئ.');
    }
    onSave({ name: cleanName, phone: cleanPhone });
  };

  return (
    <Screen>
      <DetailHeader
        title="رقم الطوارئ"
        sub={setup ? 'الرقم اللي هيتكلم منه لو احتاج حاجة' : 'الرقم ده بيفضل على موبايلك'}
        onBack={onBack}
      />

      <Card style={{ marginTop: 14 }}>
        <SectionTitle>اسم الشخص</SectionTitle>
        <TextInput
          style={s.input}
          value={name}
          onChangeText={(v) => {
            setName(v);
            setError('');
          }}
          placeholder="مثال: محمد ابني"
          placeholderTextColor={C.sub}
          textAlign="right"
        />

        <SectionTitle>رقم الموبايل</SectionTitle>
        <TextInput
          style={s.input}
          value={phone}
          onChangeText={(v) => {
            setPhone(v);
            setError('');
          }}
          keyboardType="phone-pad"
          placeholder="01xxxxxxxxx"
          placeholderTextColor={C.sub}
          textAlign="right"
        />

        {!!error && <Text style={s.error}>{error}</Text>}
      </Card>

      <Pressable style={s.save} onPress={save}>
        <Text style={s.saveText}>احفظ الرقم</Text>
      </Pressable>

      {setup && onSkip ? (
        <Pressable style={s.skip} onPress={onSkip}>
          <Text style={s.skipText}>بعدين — مش دلوقتي</Text>
        </Pressable>
      ) : null}

      <Pressable style={s.ambulance} onPress={() => Linking.openURL('tel:123').catch(() => {})}>
        <Text style={s.ambulanceText}>اتصل بالإسعاف ١٢٣</Text>
      </Pressable>
      <Text style={s.ambulanceNote}>
        {Platform.OS === 'web'
          ? 'الرقم 123 بتاع الإسعاف في مصر. المتصفح بيفتح الاتصال على الموبايل.'
          : 'الرقم 123 بتاع الإسعاف في مصر، بيفتحلك الاتصال وإنت اللي بتدوس اتصال.'}
      </Text>

      {initial && onClear ? (
        <Pressable style={s.clear} onPress={onClear}>
          <Text style={s.clearText}>امسح الرقم</Text>
        </Pressable>
      ) : null}

      <Hint>
        الرقم بيتخزن على الموبايل بس. التطبيق ما بيكلمش حد لوحده: بيفتحلك المكالمة وإنت اللي بتدوس اتصال.
      </Hint>
    </Screen>
  );
}

const s = StyleSheet.create({
  input: {
    fontFamily: FONT,
    fontSize: 18,
    color: C.text,
    backgroundColor: C.tileBg,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 10,
  },
  error: { fontFamily: FONT, fontSize: 14, color: C.red, textAlign: 'right', marginTop: 12 },
  save: { backgroundColor: C.green, borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 18 },
  saveText: { fontFamily: FONT, fontSize: 18, fontWeight: '700', color: '#fff' },
  ambulance: { marginTop: 12, borderRadius: 16, paddingVertical: 16, alignItems: 'center', backgroundColor: '#FDECEA', borderWidth: 1.5, borderColor: '#F3C9C2' },
  ambulanceText: { fontFamily: FONT, fontSize: 18, fontWeight: '800', color: C.red },
  ambulanceNote: { fontFamily: FONT, fontSize: 12.5, color: C.sub, textAlign: 'right', marginTop: 8, lineHeight: 19 },
  clear: { marginTop: 12, borderRadius: 16, paddingVertical: 14, alignItems: 'center', borderWidth: 1.5, borderColor: '#F3C9C2', backgroundColor: '#fff' },
  clearText: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.red },
  skip: { marginTop: 10, paddingVertical: 14, alignItems: 'center' },
  skipText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.sub },
});
