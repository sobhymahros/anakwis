import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, FONT } from '../theme';
import { Card, DetailHeader, Hint, Screen } from '../components/ui';
import { SOUNDS, SOUND_ORDER } from '../data/sounds';

/**
 * «عن التطبيق» — what the app is, which build it is, and where every sound in
 * it came from with its licence. Nothing here is a claim to check later: the
 * credits are the ones written next to the files themselves.
 */
export function About({ version, onBack }: { version: string; onBack: () => void }) {
  return (
    <Screen>
      <DetailHeader title="عن التطبيق" sub={`أنا كويس · نسخة ${version}`} onBack={onBack} />

      <Card style={{ marginTop: 10, padding: 16 }}>
        <Text style={s.title}>التطبيق ده لمين</Text>
        <Text style={s.body}>
          تطبيق يطمّن الأهل على الكبير اللي لوحده: «أنا كويس» و«الحقوني» ومواعيد الدوا والأكل والشرب والقراءات، وتقرير
          الدكتور. كل حاجة بتتخزن على الموبايل، والمواقيت كلها بتتحسب جوه التطبيق من غير إنترنت.
        </Text>
      </Card>

      <Card style={{ marginTop: 10, padding: 16 }}>
        <Text style={s.title}>مصادر الأصوات والرخص</Text>
        <Text style={s.body}>
          كل صوت جوه التطبيق مسموح استخدامه تجاريًا. دي مصادرها بالتفصيل:
        </Text>
        {SOUND_ORDER.map((id) => {
          const def = SOUNDS[id];
          return (
            <View key={id} style={s.row}>
              <Text style={s.soundName}>{def.label}</Text>
              <Text style={s.credit}>{def.credit}</Text>
            </View>
          );
        })}
        <Text style={s.body}>
          الأصوات اللي بتختارها من موبايلك بتتحفظ جوه التطبيق على جهازك، ومبنبعتهاش لأي مكان.
        </Text>
      </Card>

      <Card style={{ marginTop: 10, padding: 16 }}>
        <Text style={s.title}>حساب مواقيت الصلاة</Text>
        <Text style={s.body}>
          الخمس صلوات محسوبة على إحداثيات القاهرة بطريقة الهيئة المصرية العامة للمساحة (الفجر ١٩٫٥°، العشاء ١٧٫٥°،
          والعصر على مذهب الجمهور). الحساب بيتم على الموبايل نفسه، فمحتاجش نت، والمواعيد بتتغيّر لوحدها كل يوم.
        </Text>
      </Card>

      <Hint style={{ marginTop: 12 }}>
        البيانات كلها على الموبايل. لو حذفت التطبيق، البيانات اللي مش مرفوعة بتتمسح معاه.
      </Hint>
      <View style={{ height: 20 }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: FONT, fontSize: 16.5, fontWeight: '800', color: C.text, textAlign: 'right' },
  body: { fontFamily: FONT, fontSize: 13.5, fontWeight: '600', color: C.onLight, textAlign: 'right', lineHeight: 22, marginTop: 6 },
  row: { marginTop: 10, borderTopWidth: 1, borderTopColor: C.divider, paddingTop: 8 },
  soundName: { fontFamily: FONT, fontSize: 14, fontWeight: '800', color: C.green, textAlign: 'right' },
  credit: { fontFamily: FONT, fontSize: 12, fontWeight: '600', color: C.sub, textAlign: 'right', lineHeight: 19, marginTop: 2 },
});
