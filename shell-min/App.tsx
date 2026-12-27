import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

/**
 * The smallest possible build of the same app: one screen, one string.
 * It exists only to prove the toolchain can start on the phone before we put
 * the real app back inside it.
 */
export default function App() {
  return (
    <View style={s.root}>
      <Text style={s.t}>أنا كويس</Text>
      <Text style={s.sub}>نسخة اختبار للهيكل فقط</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F5F0' },
  t: { fontSize: 46, fontWeight: '800', color: '#0F7A55', writingDirection: 'rtl' },
  sub: { fontSize: 16, color: '#5A686F', marginTop: 12, writingDirection: 'rtl' },
});
