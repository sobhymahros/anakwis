import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { C, FONT, shadow } from '../theme';
import { cloud, type Account } from '../sync';

/**
 * Sign in with a name and a phone number. The phone is the identity, and the
 * code sent to it is what proves it. Reachable only when the account flag is
 * on, so the shipped app never asks anyone to sign up.
 */
export function SignIn({ onDone, onBack }: { onDone: (a: Account) => void; onBack: () => void }) {
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+20');
  const [code, setCode] = useState('');
  const [verificationId, setVerificationId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async () => {
    setError('');
    if (name.trim().length < 3) return setError('اكتب اسمك زي ما تحب يظهر');
    const digits = phone.replace(/[^\d+]/g, '');
    if (digits.length < 11) return setError('رقم الموبايل ناقص');
    setBusy(true);
    try {
      const { verificationId } = await cloud().startPhoneVerification(digits);
      setVerificationId(verificationId);
      setStep('code');
    } catch {
      setError('معرفناش نبعت الكود، جرّب تاني');
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setError('');
    if (code.replace(/\D/g, '').length !== 6) return setError('الكود 6 أرقام');
    setBusy(true);
    try {
      const account = await cloud().confirmCode(code, verificationId, name.trim());
      onDone(account);
    } catch {
      setError('الكود مش صح، جرّب تاني');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={s.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.card}>
        <Text style={s.title}>{step === 'phone' ? 'افتح حسابك' : 'الكود اللي وصلك'}</Text>
        <Text style={s.lead}>
          {step === 'phone'
            ? 'اسمك ورقم موبايلك. هنبعت كود على الرقم عشان نتأكد إنه رقمك فعلاً، والبيانات تفضل بتاعتك لوحدك.'
            : `بعتنالك كود على ${phone}. اكتبه تحت.`}
        </Text>

        {step === 'phone' ? (
          <>
            <Text style={s.label}>الاسم</Text>
            <TextInput
              style={s.input}
              value={name}
              onChangeText={setName}
              placeholder="مثال: محمود عبد الرحمن"
              placeholderTextColor={C.sub}
              textAlign="right"
            />
            <Text style={s.label}>رقم الموبايل</Text>
            <TextInput
              style={s.input}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="+20 1xx xxx xxxx"
              placeholderTextColor={C.sub}
              textAlign="right"
            />
          </>
        ) : (
          <>
            <Text style={s.label}>الكود</Text>
            <TextInput
              style={[s.input, s.code]}
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="000000"
              placeholderTextColor={C.sub}
              textAlign="center"
            />
          </>
        )}

        {!!error && <Text style={s.error}>{error}</Text>}

        <Pressable style={[s.btn, busy && s.btnBusy]} onPress={step === 'phone' ? send : confirm} disabled={busy}>
          <Text style={s.btnText}>{busy ? 'لحظة…' : step === 'phone' ? 'ابعت الكود' : 'تأكيد'}</Text>
        </Pressable>

        <Pressable onPress={onBack} style={s.back}>
          <Text style={s.backText}>{step === 'phone' ? 'أكمّل من غير حساب' : 'غيّر الرقم'}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.bg, justifyContent: 'center', padding: 20 },
  card: { backgroundColor: C.card, borderRadius: 24, padding: 22, ...shadow.card },
  title: { fontFamily: FONT, fontSize: 26, fontWeight: '800', color: C.text, textAlign: 'right' },
  lead: { fontFamily: FONT, fontSize: 15, color: C.sub, textAlign: 'right', marginTop: 8, lineHeight: 24 },
  label: { fontFamily: FONT, fontSize: 14, fontWeight: '700', color: C.onLight, textAlign: 'right', marginTop: 18 },
  input: {
    fontFamily: FONT,
    fontSize: 18,
    color: C.text,
    backgroundColor: C.tileBg,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 8,
  },
  code: { fontSize: 26, letterSpacing: 8 },
  error: { fontFamily: FONT, fontSize: 14, color: C.red, textAlign: 'right', marginTop: 12 },
  btn: { backgroundColor: C.green, borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 22 },
  btnBusy: { opacity: 0.7 },
  btnText: { fontFamily: FONT, fontSize: 18, fontWeight: '700', color: '#fff' },
  back: { alignItems: 'center', paddingVertical: 14 },
  backText: { fontFamily: FONT, fontSize: 15, color: C.sub },
});
