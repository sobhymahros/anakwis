import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView } from 'react-native';
import { Icon } from '../icons';
import { C, FONT, shadow } from '../theme';
import { StatusBarRow, Hint } from '../components/ui';

const RELATIONS = ['ابويا', 'أمي', 'جوزي', 'مراتي', 'ابني', 'بنتي', 'أخويا', 'أختي'];

/**
 * The one name the app needs before it can show anything: the patient's own name
 * when they set it up themselves, or the name of the person a family member follows.
 * Nothing is pre-filled and nothing is invented.
 */
export function NameScreen({
  role,
  mode = 'setup',
  initialName,
  initialRelation,
  initialPhone,
  onSave,
  onBack,
}: {
  role: 'patient' | 'follower';
  /** setup = first run; change = the name on the home screen was tapped */
  mode?: 'setup' | 'change';
  initialName?: string;
  initialRelation?: string;
  initialPhone?: string;
  onSave: (name: string, relation?: string, phone?: string) => void;
  onBack: () => void;
}) {
  const [name, setName] = useState(initialName ?? '');
  const [relation, setRelation] = useState(initialRelation ?? '');
  const [phone, setPhone] = useState(initialPhone ?? '');
  const [error, setError] = useState('');

  const save = () => {
    const clean = name.trim();
    if (clean.length < 2) return setError(role === 'patient' ? 'اكتب اسمك' : 'اكتب اسم اللي بتتابعه');
    if (role === 'patient' && phone.replace(/\D/g, '').length < 10) return setError('اكتب رقم موبايلك، هو اللي بيوصّل المتابعين بيك');
    onSave(clean, relation || undefined, phone.replace(/[^\d+]/g, '') || undefined);
  };

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.inner}>
          <StatusBarRow />
          <Pressable onPress={onBack} style={s.back}>
            <Icon name="back" size={20} sw={2.6} />
          </Pressable>

          <View style={s.hero}>
            <View style={s.logo}>
              <Icon name={role === 'patient' ? 'check' : 'users'} size={38} color="#fff" sw={3} />
            </View>
            <Text style={s.title}>
              {mode === 'change' ? 'تغيير الشخص' : role === 'patient' ? 'اسمك إيه؟' : 'اسم مين اللي بتتابعه؟'}
            </Text>
            <Text style={s.sub}>
              {mode === 'change'
                ? 'غيّر الاسم أو الرقم، والباقي بيفضل زي ما هو.'
                : role === 'patient'
                  ? 'الاسم ده هو اللي هيظهر في التقرير اللي بياخده الدكتور.'
                  : 'الاسم ده هو اللي هيظهر في شاشة المتابعة.'}
            </Text>
          </View>

          <Text style={s.label}>{role === 'patient' ? 'اسمك' : 'اسم المريض'}</Text>
          <TextInput
            style={s.input}
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError('');
            }}
            placeholder={role === 'patient' ? 'اكتب اسمك' : 'اكتب اسمه'}
            placeholderTextColor={C.sub}
            textAlign="right"
          />

          {role === 'patient' ? (
            <>
              <Text style={s.label}>رقم موبايلك</Text>
              <TextInput
                style={s.input}
                value={phone}
                onChangeText={(v) => {
                  setPhone(v);
                  setError('');
                }}
                placeholder="01xxxxxxxxx"
                placeholderTextColor={C.sub}
                keyboardType="phone-pad"
                textAlign="right"
              />
              <Text style={s.note}>الرقم ده هو اللي بيوصل المتابعين بيك. مش بيتبعت لحد لوحده.</Text>
            </>
          ) : null}

          {role === 'follower' ? (
            <>
              <Text style={s.label}>قرابتك منه (اختياري)</Text>
              <View style={s.chips}>
                {RELATIONS.map((r) => (
                  <Pressable
                    key={r}
                    onPress={() => setRelation(relation === r ? '' : r)}
                    style={[s.chip, relation === r && s.chipOn]}
                  >
                    <Text style={[s.chipText, relation === r && s.chipTextOn]}>{r}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}

          {!!error && <Text style={s.error}>{error}</Text>}

          <Pressable style={[s.cta, shadow.green]} onPress={save}>
            <Text style={s.ctaText}>{mode === 'change' ? 'احفظ التغيير' : 'كمّل'}</Text>
          </Pressable>

          <Hint>الاسم بيتخزن على الموبايل بس، ومفيش أي اسم جاهز في التطبيق.</Hint>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, alignItems: 'center' },
  scroll: { flexGrow: 1 },
  inner: { width: '100%', maxWidth: 430, paddingHorizontal: 18, paddingBottom: 24, flexGrow: 1 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  hero: { alignItems: 'center', marginTop: 10 },
  logo: { width: 74, height: 74, borderRadius: 23, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', ...shadow.green },
  title: { fontFamily: FONT, fontSize: 26, fontWeight: '800', color: C.text, marginTop: 16, textAlign: 'center' },
  sub: { fontFamily: FONT, fontSize: 14.5, fontWeight: '700', color: C.sub, marginTop: 8, textAlign: 'center', lineHeight: 22, paddingHorizontal: 10 },
  label: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: C.onLight, textAlign: 'right', marginTop: 22 },
  input: {
    fontFamily: FONT,
    fontSize: 19,
    color: C.text,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginTop: 9,
    borderWidth: 1,
    borderColor: '#E2E6DE',
  },
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: C.divider },
  chipOn: { backgroundColor: C.greenTint, borderColor: C.green },
  chipText: { fontFamily: FONT, fontSize: 14.5, color: C.onLight },
  chipTextOn: { color: C.green, fontWeight: '800' },
  error: { fontFamily: FONT, fontSize: 14, color: C.red, textAlign: 'right', marginTop: 14 },
  note: { fontFamily: FONT, fontSize: 12.5, color: C.sub, textAlign: 'right', marginTop: 6 },
  cta: { marginTop: 24, height: 64, borderRadius: 18, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: FONT, fontSize: 22, fontWeight: '800', color: '#fff' },
});
