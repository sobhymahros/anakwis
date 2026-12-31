import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { C, FONT, shadow } from '../theme';
import { Icon } from '../icons';
import { Card, DetailHeader, Hint, Screen } from '../components/ui';
import { prayerClock, prayerState, prayersFor, type PrayerKind } from '../data/prayers';
import { SECTION_LABEL, SECTION_SOUNDS, SOUNDS, soundOf, type SoundSection } from '../data/sounds';
import type { PrayerSettings } from '../store';

/**
 * مواقيت الصلاة — the optional section: islamic (five prayers, worked out on the
 * phone for Cairo) or christian (the seven hours Sobhy confirmed).
 *
 * Everything on this screen is the person's own: whether the section is on,
 * which of the two, the minutes added to match his mosque, and the sound each
 * part of the app rings with. Nothing here needs a network.
 */
export function Prayers({
  settings,
  quiet,
  onBack,
  onChange,
  onAbout,
  onPreview,
}: {
  settings: PrayerSettings;
  quiet: { start: string; end: string };
  onBack: () => void;
  onChange: (next: PrayerSettings) => void;
  onAbout: () => void;
  /** plays one sound, so «اسمع» can be tried before it is saved */
  onPreview: (source: { soundId?: string; uri?: string }, section: SoundSection) => void;
}) {
  const [now, setNow] = useState(new Date());
  const [openSection, setOpenSection] = useState<SoundSection | null>(null);
  const [fileError, setFileError] = useState('');

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(t);
  }, []);

  const list = useMemo(() => prayersFor(settings.kind, now, settings.offsetMinutes), [settings.kind, settings.offsetMinutes, now]);
  const { currentIndex } = prayerState(list, now);

  const setKind = (kind: PrayerKind) => onChange({ ...settings, kind });
  const bump = (delta: number) =>
    onChange({ ...settings, offsetMinutes: Math.max(-30, Math.min(30, settings.offsetMinutes + delta)) });

  /* The phone's own file picker (Android's document chooser), then a copy of the
     chosen file into the app's own folder, so it keeps working offline and after
     a restart. No extra permission and no new library: the picker is a system
     screen, and the copy is a plain file operation. */
  const pickFile = async (section: SoundSection) => {
    setFileError('');
    if (Platform.OS === 'web') {
      setFileError('اختيار ملف من الموبايل بيشتغل على الموبايل بس.');
      return;
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const IntentLauncher = require('expo-intent-launcher');
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const FS = require('expo-file-system/legacy');
      const res = await IntentLauncher.startActivityForResultAsync({
        action: 'android.intent.action.OPEN_DOCUMENT',
        category: 'android.intent.category.OPENABLE',
        type: 'audio/*',
        flags: 1, // read permission on the file the person picks
      });
      // RESULT_OK is -1; anything else means he backed out
      if (!res || res.resultCode !== -1 || !res.data) return;
      const uri: string = res.data;
      const dir = `${FS.documentDirectory}sounds/`;
      try {
        await FS.makeDirectoryAsync(dir, { intermediates: true });
      } catch {}
      const tail = decodeURIComponent(uri.split('/').pop() || 'sound');
      const name = tail.includes('.') ? tail : `${tail}.mp3`;
      const ext = name.slice(name.lastIndexOf('.'));
      const dest = `${dir}custom-${Date.now()}${ext}`;
      await FS.copyAsync({ from: uri, to: dest });
      onChange({ ...settings, custom: { ...settings.custom, [section]: { uri: dest, name } } });
      onPreview({ uri: dest }, section);
    } catch {
      setFileError('مش قادرين نفتح ملفات الصوت على الموبايل ده. جرّب تاني، أو استخدم صوت من الأصوات الجاهزة.');
    }
  };

  const soundRow = (section: SoundSection) => {
    const chosen = settings.sounds[section];
    const custom = settings.custom[section];
    const name = custom ? custom.name : soundOf(chosen, section).label;
    const open = openSection === section;
    return (
      <View key={section} style={s.soundBlock}>
        <View style={s.soundRow}>
          <Text style={s.soundLabel}>{SECTION_LABEL[section]}</Text>
          <View style={s.soundActions}>
            <Pressable
              onPress={() => onPreview(custom ? { uri: custom.uri } : { soundId: chosen }, section)}
              style={s.playBtn}
            >
              <Icon name="bell" size={13} color={C.green} sw={2.2} />
              <Text style={s.playText}>اسمع</Text>
            </Pressable>
            <Pressable onPress={() => setOpenSection(open ? null : section)} style={s.changeBtn}>
              <Text style={s.changeText}>{open ? 'اقفل' : 'غيّر'}</Text>
            </Pressable>
          </View>
        </View>
        <Text style={s.soundName} numberOfLines={1}>
          {name}
          {custom ? ' · من موبايلك' : ''}
        </Text>

        {open ? (
          <View style={s.choices}>
            {SECTION_SOUNDS[section].map((id) => {
              const def = SOUNDS[id];
              const picked = !custom && chosen === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => {
                    onChange({ ...settings, sounds: { ...settings.sounds, [section]: id }, custom: { ...settings.custom, [section]: undefined } });
                    onPreview({ soundId: id }, section);
                  }}
                  style={[s.choice, picked && s.choiceOn]}
                >
                  <View style={[s.radio, picked && s.radioOn]}>{picked ? <View style={s.radioDot} /> : null}</View>
                  <View style={{ flexShrink: 1 }}>
                    <Text style={[s.choiceLabel, picked && { color: C.green }]}>{def.label}</Text>
                    <Text style={s.choiceNote}>{def.note}</Text>
                  </View>
                </Pressable>
              );
            })}
            <Pressable onPress={() => pickFile(section)} style={[s.choice, custom ? s.choiceOn : null]}>
              <View style={[s.radio, !!custom && s.radioOn]}>{custom ? <View style={s.radioDot} /> : null}</View>
              <View style={{ flexShrink: 1 }}>
                <Text style={[s.choiceLabel, !!custom && { color: C.green }]}>اختار ملف من موبايلك</Text>
                <Text style={s.choiceNote}>بيتشغّل والتطبيق مفتوح · بيتحفظ جوه التطبيق</Text>
              </View>
            </Pressable>
            {fileError ? <Text style={s.error}>{fileError}</Text> : null}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <Screen>
      <DetailHeader title="مواقيت الصلاة" sub={settings.enabled ? (settings.kind === 'christian' ? 'سبع صلوات بمواعيد ثابتة' : 'خمس صلوات لتوقيت القاهرة') : 'قسم اختياري · مقفول'} onBack={onBack} />

      <Card style={{ marginTop: 10, padding: 14 }}>
        <Pressable onPress={() => onChange({ ...settings, enabled: !settings.enabled })} style={s.toggleRow}>
          <View style={[s.track, settings.enabled && s.trackOn]}>
            <View style={[s.knob, settings.enabled && s.knobOn]} />
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text style={s.toggleTitle}>فعّل مواقيت الصلاة</Text>
            <Text style={s.toggleSub}>
              {settings.enabled ? 'شغّالة · بتظهر على الشاشة الرئيسية وبتنبّه في الميعاد' : 'مقفولة · مفيش تنبيه ولا ظهور'}
            </Text>
          </View>
        </Pressable>

        <View style={s.kinds}>
          {(['islamic', 'christian'] as PrayerKind[]).map((k) => {
            const on = settings.kind === k;
            return (
              <Pressable key={k} onPress={() => setKind(k)} style={[s.kindChip, on && s.kindChipOn]}>
                <Text style={[s.kindText, on && { color: '#fff' }]}>{k === 'islamic' ? 'إسلامي' : 'مسيحي'}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card style={{ marginTop: 10, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6 }}>
        <Text style={s.cardTitle}>{settings.kind === 'christian' ? 'الصلوات النهارده' : 'مواقيت النهارده · القاهرة'}</Text>
        {list.map((p, i) => {
          const lit = i === currentIndex;
          const passed = i < currentIndex;
          return (
            <View key={p.id} style={[s.prayerRow, lit && s.prayerRowOn]}>
              <View style={[s.prayerLamp, { backgroundColor: lit ? C.green : passed ? '#E2E6DE' : '#F4F6F2', borderColor: lit ? C.green : C.divider }]}>
                <View style={[s.prayerDot, { backgroundColor: lit ? '#fff' : passed ? '#9AA6A0' : C.checkOff }]} />
              </View>
              <Text style={[s.prayerName, lit && { color: C.green }]} numberOfLines={1}>{p.label}</Text>
              <Text style={[s.prayerTime, lit && { color: C.green }]}>{prayerClock(p.at)}</Text>
              <Text style={s.prayerState} numberOfLines={1}>{lit ? 'دلوقتي' : passed ? 'عدّى' : ''}</Text>
            </View>
          );
        })}
        <Hint style={{ marginVertical: 8 }}>
          {settings.kind === 'christian'
            ? 'المواعيد دي ثابتة كل يوم. تقدر تعدّلها دقيقتين لو حابب.'
            : 'المواعيد بتتحسب جوه التطبيق كل يوم لوحده، من غير إنترنت.'}
        </Hint>
      </Card>

      <Card style={{ marginTop: 10, padding: 14 }}>
        <Text style={s.cardTitle}>تعديل الميعاد</Text>
        <Text style={s.cardSub}>لو ميعاد مسجدك بيفرق دقايق، زوّد أو قلّل هنا.</Text>
        <View style={s.stepRow}>
          <Pressable onPress={() => bump(-2)} style={s.stepBtn}>
            <Text style={s.stepText}>−</Text>
          </Pressable>
          <Text style={s.stepValue}>
            {settings.offsetMinutes === 0 ? 'زي الميعاد بالظبط' : `${settings.offsetMinutes > 0 ? '+' : '−'}${Math.abs(settings.offsetMinutes)} دقيقة`}
          </Text>
          <Pressable onPress={() => bump(2)} style={s.stepBtn}>
            <Text style={s.stepText}>+</Text>
          </Pressable>
        </View>
      </Card>

      <Card style={{ marginTop: 10, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 }}>
        <Text style={s.cardTitle}>الأصوات</Text>
        <Text style={s.cardSub}>كل قسم له صوته. دوس «اسمع» تجربه قبل ما تسيبه.</Text>
        {settings.enabled ? soundRow(settings.kind === 'christian' ? 'christian' : 'islamic') : null}
        {soundRow('meds')}
        {soundRow('food')}
      </Card>

      <Hint style={{ marginTop: 10 }}>
        الوقت الهادي من {quiet.start} لـ{quiet.end}: اهتزاز بس من غير صوت، إلا «الحقوني» بيفضل بصوته الكامل.
      </Hint>
      <Hint style={{ marginTop: 6 }}>
        الصوت اللي تختاره من موبايلك بيشتغل والتطبيق مفتوح. والإشعار والتطبيق مقفول بيرن بالصوت المدمج، لأن أندرويد مش بيسمح لصوت جوه الإشعار إلا لو كان جوه التطبيق نفسه.
      </Hint>

      <Pressable onPress={onAbout} style={s.aboutRow}>
        <Icon name="doc" size={15} color={C.green} sw={2.2} />
        <Text style={s.aboutText}>عن التطبيق · مصادر الأصوات والرخص</Text>
      </Pressable>
      {Platform.OS === 'web' ? <Hint style={{ marginTop: 4 }}>المعاينة على الويب للشكل بس؛ الصوت والإشعارات على الموبايل.</Hint> : null}
      <View style={{ height: 20 }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  toggleRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  track: { width: 52, height: 30, borderRadius: 15, backgroundColor: '#DCE2DA', padding: 3, justifyContent: 'center' },
  trackOn: { backgroundColor: C.green },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', ...shadow.card },
  knobOn: { alignSelf: 'flex-end' },
  toggleTitle: { fontFamily: FONT, fontSize: 16.5, fontWeight: '800', color: C.text, textAlign: 'right' },
  toggleSub: { fontFamily: FONT, fontSize: 12.5, fontWeight: '600', color: C.sub, textAlign: 'right', marginTop: 2 },
  kinds: { flexDirection: 'row-reverse', gap: 8, marginTop: 12 },
  kindChip: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1.5, borderColor: C.divider, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAFBF8' },
  kindChipOn: { backgroundColor: C.green, borderColor: C.green },
  kindText: { fontFamily: FONT, fontSize: 15.5, fontWeight: '800', color: C.onLight },
  cardTitle: { fontFamily: FONT, fontSize: 16.5, fontWeight: '800', color: C.text, textAlign: 'right' },
  cardSub: { fontFamily: FONT, fontSize: 12.5, fontWeight: '600', color: C.sub, textAlign: 'right', marginTop: 3 },
  prayerRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9, paddingVertical: 9, borderTopWidth: 1, borderTopColor: C.divider, marginTop: 6 },
  prayerRowOn: { backgroundColor: C.greenTint, borderRadius: 12, paddingHorizontal: 8, borderTopColor: 'transparent' },
  prayerLamp: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  prayerDot: { width: 9, height: 9, borderRadius: 5 },
  prayerName: { fontFamily: FONT, fontSize: 15.5, fontWeight: '800', color: C.text, flexShrink: 1, minWidth: 62, textAlign: 'right' },
  prayerTime: { fontFamily: FONT, fontSize: 13, fontWeight: '800', color: C.onLight, writingDirection: 'ltr', marginRight: 'auto' },
  prayerState: { fontFamily: FONT, fontSize: 10, fontWeight: '800', color: C.sub, width: 48, textAlign: 'left' },
  stepRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 12 },
  stepBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.greenTint, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: FONT, fontSize: 24, fontWeight: '800', color: C.green, lineHeight: 28 },
  stepValue: { fontFamily: FONT, fontSize: 15.5, fontWeight: '800', color: C.text, minWidth: 130, textAlign: 'center' },
  soundBlock: { marginTop: 10, borderTopWidth: 1, borderTopColor: C.divider, paddingTop: 10 },
  soundRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  soundLabel: { fontFamily: FONT, fontSize: 14.5, fontWeight: '800', color: C.text, flexShrink: 1, textAlign: 'right' },
  soundActions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  playBtn: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 30, borderRadius: 9, backgroundColor: C.greenTint },
  playText: { fontFamily: FONT, fontSize: 12.5, fontWeight: '800', color: C.green },
  changeBtn: { paddingHorizontal: 10, height: 30, borderRadius: 9, borderWidth: 1.2, borderColor: C.divider, alignItems: 'center', justifyContent: 'center' },
  changeText: { fontFamily: FONT, fontSize: 12.5, fontWeight: '800', color: C.onLight },
  soundName: { fontFamily: FONT, fontSize: 12, fontWeight: '700', color: C.sub, textAlign: 'right', marginTop: 4 },
  choices: { marginTop: 8, gap: 6 },
  choice: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9, borderRadius: 12, borderWidth: 1.2, borderColor: C.divider, padding: 9 },
  choiceOn: { borderColor: '#BFE3D2', backgroundColor: C.greenTint },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.6, borderColor: '#C7CFC8', alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: C.green },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.green },
  choiceLabel: { fontFamily: FONT, fontSize: 14.5, fontWeight: '800', color: C.text, textAlign: 'right' },
  choiceNote: { fontFamily: FONT, fontSize: 11.5, fontWeight: '600', color: C.sub, textAlign: 'right', marginTop: 1 },
  error: { fontFamily: FONT, fontSize: 12, fontWeight: '700', color: C.red, textAlign: 'right', marginTop: 4 },
  aboutRow: { marginTop: 14, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  aboutText: { fontFamily: FONT, fontSize: 13.5, fontWeight: '800', color: C.green },
});
