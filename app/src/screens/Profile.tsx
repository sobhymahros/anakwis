import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { C, FONT } from '../theme';
import { Screen, DetailHeader, Card, PrimaryButton, Hint } from '../components/ui';
import type { Profile as ProfileType } from '../store';

/** The patient's own details. All optional, all typed by him, all shown in the report. */
export function Profile({
  profile,
  patientName,
  onBack,
  onSave,
}: {
  profile: ProfileType;
  patientName?: string;
  onBack: () => void;
  onSave: (p: ProfileType) => void;
}) {
  const [phone, setPhone] = useState(profile.phone || '');
  const [age, setAge] = useState(profile.age || '');
  const [diseases, setDiseases] = useState(profile.diseases || '');
  const [operations, setOperations] = useState(profile.operations || '');
  const [notes, setNotes] = useState(profile.notes || '');

  const field = (label: string, value: string, set: (v: string) => void, placeholder: string, extra?: any) => (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={set}
        placeholder={placeholder}
        placeholderTextColor={C.sub}
        style={[s.input, extra?.multiline ? { height: 96, paddingTop: 12 } : null]}
        multiline={!!extra?.multiline}
        textAlign="right"
        {...(extra?.keyboardType ? { keyboardType: extra.keyboardType } : {})}
      />
    </View>
  );

  return (
    <Screen>
      <DetailHeader title="بيانات المريض" sub={patientName || ''} onBack={onBack} />
      <Card style={{ marginTop: 10, padding: 16 }}>
        {field('رقم موبايل المريض', phone, setPhone, '01xxxxxxxxx', { keyboardType: 'phone-pad' })}
        {field('السن', age, setAge, 'مثال: 68', { keyboardType: 'number-pad' })}
        {field('الأمراض', diseases, setDiseases, 'مثال: ضغط وسكر', { multiline: true })}
        {field('العمليات', operations, setOperations, 'اكتب العمليات اللي عملها، ولو أكتر من واحدة اكتبهم كلهم', { multiline: true })}
        {field('معلومات إضافية', notes, setNotes, 'أي حاجة تحب الدكتور يعرفها', { multiline: true })}
        <PrimaryButton label="احفظ" onPress={() => onSave({ phone: phone.trim(), age: age.trim(), diseases: diseases.trim(), operations: operations.trim(), notes: notes.trim() })} />
      </Card>
      <Hint style={{ marginTop: 10 }}>البيانات دي بتتخزن على الموبايل، وبتظهر في التقرير اللي بياخده الدكتور.</Hint>
    </Screen>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: FONT, fontSize: 13.5, fontWeight: '700', color: C.sub, textAlign: 'right', marginBottom: 6 },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1.5, borderColor: C.divider, paddingHorizontal: 14, fontFamily: FONT, fontSize: 16, color: C.text, backgroundColor: '#fff' },
});
