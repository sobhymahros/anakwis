import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { C, FONT } from '../theme';
import { Icon } from '../icons';
import { Screen, DetailHeader, Card, PrimaryButton, Hint } from '../components/ui';
import { parseInvite } from '../crypto';

/** The follower's side of pairing: paste the message the patient sent, or type the code. */
export function Join({
  onBack,
  onJoin,
}: {
  onBack: () => void;
  onJoin: (code: string, key: string) => Promise<string | null>;
}) {
  const [text, setText] = useState('');
  const [code, setCode] = useState('');
  const [key, setKey] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (c: string, k: string) => {
    setBusy(true);
    setError('');
    const err = await onJoin(c, k);
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <Screen>
      <DetailHeader title="اربط حسابك بمريض" sub="من الرسالة اللي جاتلك على واتساب" onBack={onBack} />

      <Card style={{ marginTop: 10, padding: 16 }}>
        <Text style={s.lead}>
          المريض بعتلك رسالة واتساب فيها دعوة. انسخ الرسالة كلها والصقها هنا، والتطبيق هيعرف المريض لوحده.
        </Text>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="الصق رسالة الواتساب هنا"
          placeholderTextColor={C.sub}
          style={s.input}
          multiline
          textAlign="right"
        />
        <PrimaryButton
          label={busy ? '...' : 'كمّل'}
          onPress={() => {
            const parsed = parseInvite(text);
            if (!parsed) {
              setError('مش لاقيين كود في الرسالة. انسخ الرسالة كاملة وجرّب تاني.');
              return;
            }
            submit(parsed.code, parsed.key);
          }}
        />
        {!!error && <Text style={s.error}>{error}</Text>}
      </Card>

      <Pressable onPress={() => setAdvanced(!advanced)} style={s.adv}>
        <Text style={s.advText}>{advanced ? 'إخفاء' : 'اكتب الكود بنفسك'}</Text>
      </Pressable>

      {advanced ? (
        <Card style={{ marginTop: 8, padding: 16 }}>
          <TextInput
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            placeholder="الكود (6 حروف وأرقام)"
            placeholderTextColor={C.sub}
            autoCapitalize="characters"
            style={s.input}
            textAlign="right"
          />
          <TextInput
            value={key}
            onChangeText={setKey}
            placeholder="المفتاح (الحروف الطويلة اللي بعد الكود)"
            placeholderTextColor={C.sub}
            style={s.input}
            textAlign="right"
          />
          <PrimaryButton label="اربط" onPress={() => submit(code.trim(), key.trim())} />
        </Card>
      ) : null}

      <Hint style={{ marginTop: 14 }}>
        لو المريض شالك، اللينك بتاعك بيتوقف. لو بعتلك لينك جديد، الصقه هنا تاني.
      </Hint>
      <View style={{ height: 8 }} />
      <View style={s.note}>
        <Icon name="whats" size={16} color={C.sub} sw={2.2} />
        <Text style={s.noteText}>الرسالة فيها مفتاح التشفير، فخليها بينك وبين المريض.</Text>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  lead: { fontFamily: FONT, fontSize: 14.5, color: C.sub, textAlign: 'right', lineHeight: 24, marginBottom: 12 },
  input: { minHeight: 96, borderRadius: 14, borderWidth: 1.5, borderColor: C.divider, padding: 12, fontFamily: FONT, fontSize: 15, color: C.text, marginBottom: 10 },
  error: { fontFamily: FONT, fontSize: 13.5, color: '#B3261E', textAlign: 'right', marginTop: 8, fontWeight: '700' },
  adv: { marginTop: 12, alignItems: 'center', paddingVertical: 8 },
  advText: { fontFamily: FONT, fontSize: 14, fontWeight: '700', color: C.sub, textDecorationLine: 'underline' },
  note: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingHorizontal: 6 },
  noteText: { fontFamily: FONT, fontSize: 12.5, color: C.sub, textAlign: 'right', flex: 1 },
});
