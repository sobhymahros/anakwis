import React from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, Platform } from 'react-native';
import { C, FONT } from '../theme';

/**
 * Keeps a launch failure on screen instead of a white page.
 *
 * A crash before the first screen used to leave the phone with nothing to show,
 * so the person could only say «مش بيفتح». This boundary catches the error, shows
 * the message, and writes it to storage so the next launch can report it too.
 */
export const LAST_ERROR_KEY = 'anakois:last-error';
export const BOOT_LOG_KEY = 'anakois:boot-log';

function storage() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('@react-native-async-storage/async-storage').default as {
      setItem: (k: string, v: string) => Promise<void>;
      getItem: (k: string) => Promise<string | null>;
    };
  } catch {
    return null;
  }
}

export async function noteBoot(line: string): Promise<void> {
  const s = storage();
  if (!s) return;
  try {
    const prev = (await s.getItem(BOOT_LOG_KEY)) ?? '';
    const next = `${prev}${new Date().toISOString()} ${line}\n`.slice(-4000);
    await s.setItem(BOOT_LOG_KEY, next);
  } catch {}
}

export async function readBootLog(): Promise<string> {
  const s = storage();
  if (!s) return '';
  try {
    return (await s.getItem(BOOT_LOG_KEY)) ?? '';
  } catch {
    return '';
  }
}

export async function readLastError(): Promise<string> {
  const s = storage();
  if (!s) return '';
  try {
    return (await s.getItem(LAST_ERROR_KEY)) ?? '';
  } catch {
    return '';
  }
}

type State = { error: string | null };

export class Guard extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(e: unknown): State {
    return { error: describe(e) };
  }

  componentDidCatch(e: unknown) {
    const s = storage();
    s?.setItem(LAST_ERROR_KEY, describe(e)).catch(() => {});
    noteBoot(`ERROR ${describe(e)}`).catch(() => {});
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View style={s.root}>
        <ScrollView contentContainerStyle={s.inner}>
          <Text style={s.title}>التطبيق وقف</Text>
          <Text style={s.body}>
            حصل خطأ قبل ما الشاشة تفتح. ابعت الصورة دي لصبحي وخلاص، مش محتاج تعمل حاجة تانية.
          </Text>
          <Text style={s.label}>نوع الموبايل</Text>
          <Text style={s.value}>{`${Platform.OS} ${String(Platform.Version)}`}</Text>
          <Text style={s.label}>الخطأ</Text>
          <Text style={s.err}>{this.state.error}</Text>
          <Pressable style={s.btn} onPress={() => this.setState({ error: null })}>
            <Text style={s.btnText}>حاول تاني</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }
}

function describe(e: unknown): string {
  if (!e) return 'خطأ غير معروف';
  if (e instanceof Error) return `${e.name}: ${e.message}\n${(e.stack ?? '').split('\n').slice(0, 6).join('\n')}`;
  try {
    return typeof e === 'string' ? e : JSON.stringify(e).slice(0, 800);
  } catch {
    return String(e);
  }
}

/** Catch errors thrown outside React's tree (timers, promises) and keep them. */
export function installGlobalErrorLog(): void {
  const g: any = globalThis as any;
  const utils = g?.ErrorUtils;
  if (utils && typeof utils.setGlobalHandler === 'function') {
    const prev = typeof utils.getGlobalHandler === 'function' ? utils.getGlobalHandler() : null;
    utils.setGlobalHandler((e: unknown, isFatal?: boolean) => {
      const s = storage();
      s?.setItem(LAST_ERROR_KEY, `GLOBAL(${isFatal ? 'fatal' : 'soft'}) ${describe(e)}`).catch(() => {});
      noteBoot(`GLOBAL ${describe(e)}`).catch(() => {});
      if (prev) prev(e, isFatal);
    });
  }
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFF7F3' },
  inner: { padding: 20, paddingTop: 60 },
  title: { fontSize: 26, fontWeight: '800', color: C.red, fontFamily: FONT, textAlign: 'right' },
  body: { fontSize: 15, color: C.onLight, fontFamily: FONT, textAlign: 'right', marginTop: 10, lineHeight: 24 },
  label: { fontSize: 13, fontWeight: '800', color: C.sub, fontFamily: FONT, textAlign: 'right', marginTop: 16 },
  value: { fontSize: 14, color: C.text, fontFamily: FONT, textAlign: 'right', marginTop: 4 },
  err: { fontSize: 12.5, color: C.text, fontFamily: FONT, textAlign: 'left', marginTop: 6, backgroundColor: '#fff', borderRadius: 10, padding: 10, lineHeight: 19 },
  btn: { marginTop: 20, height: 52, borderRadius: 14, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 17, fontWeight: '800', color: '#fff', fontFamily: FONT },
});
