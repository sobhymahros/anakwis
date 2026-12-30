import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C, FONT, shadow } from '../theme';
import { Icon } from '../icons';
import { Screen, DetailHeader, Card, Chip, Hint } from '../components/ui';
import { ReadingTiles } from '../components/ReadingTiles';
import { pullSnapshot, type SharedSnapshot } from '../cloud';
import { decryptSnapshot } from '../crypto';
import { clockLabel, dateLabel } from '../dates';
import { timeLabel } from '../alarm-time';
import { daysLeft, isRunningOut, pillsLabel, type Reading } from '../data/sample';
import type { Link } from '../store';

/**
 * The follower's phone: what the patient's phone pushed, decrypted here with the
 * key from the invite. Nothing is inferred, and if the pull fails the screen
 * says so instead of showing stale data as if it were current.
 */
export function FollowerView({
  link,
  onBack,
  onUnlink,
}: {
  link: Link;
  onBack: () => void;
  onUnlink: () => void;
}) {
  const [state, setState] = useState<SharedSnapshot | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [muted, setMuted] = useState<string[]>([]);

  const pull = useCallback(async () => {
    setError('');
    try {
      const res = await pullSnapshot(link.patientId, link.token);
      const clear = decryptSnapshot<SharedSnapshot>(link.key, link.patientId, res.blob);
      if (!clear) {
        setError('الرسالة وصلت بس مش قادرين نقراها. المفتاح مش مطابق، اطلب لينك جديد من المريض.');
      } else {
        setState(clear);
        setUpdatedAt(res.updatedAt);
      }
    } catch (e: any) {
      const msg = String(e?.message || '');
      setError(
        msg.includes('unauthorized')
          ? 'المريض شالك أو اللينك اتغير. مش هتشوف بياناته تاني لحد ما يبعتلك دعوة جديدة.'
          : 'مش قادرين نوصل للسيرفر دلوقتي. جرّب تاني.',
      );
    } finally {
      setLoading(false);
    }
  }, [link.patientId, link.token, link.key]);

  useEffect(() => {
    pull();
    const timer = setInterval(pull, 60_000);
    return () => clearInterval(timer);
  }, [pull]);

  const readings: Reading[] = (state?.readings as Reading[]) || [];

  return (
    <Screen scroll={false}>
      <DetailHeader title={state?.patientName || link.patientName || 'المريض'} sub="متابعة" onBack={onBack} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={pull} tintColor={C.green} />}
      >
        {!!error ? (
          <Card style={{ marginTop: 10, padding: 16, backgroundColor: '#FDECE9', borderColor: '#F3C9C1' }}>
            <Text style={s.errTitle}>مش بنشوف بيانات دلوقتي</Text>
            <Text style={s.errBody}>{error}</Text>
            <Pressable onPress={pull} style={s.retry}>
              <Text style={s.retryText}>جرّب تاني</Text>
            </Pressable>
          </Card>
        ) : null}

        {!state && !error ? (
          <Card style={{ marginTop: 10, padding: 18 }}>
            <Text style={s.loading}>بنجيب آخر حاجة…</Text>
          </Card>
        ) : null}

        {state ? (
          <>
            <Card style={{ marginTop: 10, padding: 16 }}>
              <View style={s.headRow}>
                <View>
                  <Text style={s.k}>آخر حاجة</Text>
                  <Text style={s.v}>
                    {state.lastCheckAt
                      ? `${state.checkState === 'tired' ? 'قال إنه تعبان' : 'قال «أنا كويس»'} · ${clockLabel(new Date(state.lastCheckAt))}`
                      : 'لسه مفيش'}
                  </Text>
                </View>
                <Chip label={updatedAt ? `اتحدّث ${clockLabel(new Date(updatedAt))}` : '—'} kind="g" />
              </View>
            </Card>

            <View style={{ marginTop: 10 }}>
              <ReadingTiles
                readings={readings}
                muted={muted}
                onOpen={() => {}}
                onStop={(kind) => setMuted((m) => (m.includes(kind) ? m : [...m, kind]))}
              />
            </View>

            <Card style={{ marginTop: 10, padding: 16 }}>
              <Text style={s.cardTitle}>الأدوية</Text>
              {(state.meds || []).length === 0 ? (
                <Text style={s.none}>مفيش أدوية مسجلة.</Text>
              ) : (
                state.meds.map((m) => (
                  <View key={m.id} style={s.row}>
                    <View style={{ flexShrink: 1, flex: 1 }}>
                      <Text style={s.rowTitle}>{m.name}</Text>
                      <Text style={s.rowSub}>
                        {(m.times || []).map(timeLabel).join(' · ') || m.when} · فاضل {pillsLabel(m.remaining)} · {daysLeft(m)} يوم
                      </Text>
                    </View>
                    <Chip label={m.taken ? 'اتاخد' : 'مستني'} kind={m.taken ? 'g' : 'r'} />
                  </View>
                ))
              )}
            </Card>

            <Card style={{ marginTop: 10, padding: 16 }}>
              <Text style={s.cardTitle}>الأشعة والتحاليل</Text>
              {(state.scans || []).length === 0 ? (
                <Text style={s.none}>مفيش حاجة مرفوعة.</Text>
              ) : (
                state.scans!.slice(-5).reverse().map((sc) => (
                  <View key={sc.id} style={s.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.rowTitle}>{sc.type || (sc.kind === 'scan' ? 'أشعة' : 'تحليل')}</Text>
                      <Text style={s.rowSub}>{sc.text || '—'}</Text>
                    </View>
                    <Text style={s.time}>{dateLabel(new Date(sc.at))}</Text>
                  </View>
                ))
              )}
            </Card>

            <Card style={{ marginTop: 10, padding: 16 }}>
              <Text style={s.cardTitle}>أحداث الطوارئ</Text>
              {(state.events || []).length === 0 ? (
                <Text style={s.none}>مفيش أحداث.</Text>
              ) : (
                state.events!.slice(-5).reverse().map((e) => (
                  <View key={e.id} style={s.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.rowTitle, e.kind === 'sos' && { color: '#B3261E' }]}>
                        {e.kind === 'sos' ? 'ضغط «الحقوني»' : 'قال إنه تعبان'}
                      </Text>
                      <Text style={s.rowSub}>
                        {dateLabel(new Date(e.at))} · {clockLabel(new Date(e.at))}
                      </Text>
                    </View>
                    <Chip label={e.calledAt ? 'اتصل بحد' : 'ما اتصلش'} kind={e.calledAt ? 'g' : 'n'} />
                  </View>
                ))
              )}
            </Card>
          </>
        ) : null}

        <Pressable onPress={onUnlink} style={s.unlink}>
          <Text style={s.unlinkText}>افصل الربط عن المريض</Text>
        </Pressable>
        <Hint style={{ marginTop: 8, paddingHorizontal: 16 }}>
          الشاشة دي بتتحدّث كل دقيقة وهي مفتوحة. لو قفلتها مش هيوصلك تنبيه غير لما تفتحها تاني.
        </Hint>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  headRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  k: { fontFamily: FONT, fontSize: 13, color: C.sub, textAlign: 'right', fontWeight: '700' },
  v: { fontFamily: FONT, fontSize: 16, color: C.text, textAlign: 'right', fontWeight: '800', marginTop: 2 },
  cardTitle: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: C.text, textAlign: 'right', marginBottom: 8 },
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.divider },
  rowTitle: { fontFamily: FONT, fontSize: 15, fontWeight: '800', color: C.text, textAlign: 'right' },
  rowSub: { fontFamily: FONT, fontSize: 12.5, color: C.sub, textAlign: 'right', marginTop: 2 },
  time: { fontFamily: FONT, fontSize: 12, color: C.sub },
  none: { fontFamily: FONT, fontSize: 13.5, color: C.sub, textAlign: 'right' },
  loading: { fontFamily: FONT, fontSize: 15, color: C.sub, textAlign: 'center' },
  errTitle: { fontFamily: FONT, fontSize: 16, fontWeight: '800', color: '#B3261E', textAlign: 'right' },
  errBody: { fontFamily: FONT, fontSize: 14, color: '#B3261E', textAlign: 'right', marginTop: 6, lineHeight: 22 },
  retry: { marginTop: 10, height: 44, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  retryText: { fontFamily: FONT, fontSize: 14.5, fontWeight: '800', color: '#B3261E' },
  unlink: { marginTop: 18, alignItems: 'center', paddingVertical: 10 },
  unlinkText: { fontFamily: FONT, fontSize: 14, fontWeight: '700', color: C.sub, textDecorationLine: 'underline' },
});
