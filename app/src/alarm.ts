import { Platform } from 'react-native';
import { doseLabel, type Med } from './data/sample';
import { pushPendingAlarmAction } from './store';

/**
 * Reliable Android medication alarm via Notifee:
 * - Unique trigger IDs with separators (no hour/minute collisions)
 * - dismissAlarm cancels ALL delivered/matching notifications for a medicine
 * - snoozeAlarm schedules a real 10-minute reminder without wiping daily alarms
 * - scheduleMeds preserves test and snooze triggers when rescheduling daily doses
 * - onBackgroundEvent persists notification button actions so they are never dropped
 */
type NotifeeModule = typeof import('@notifee/react-native');
let cached: { n: NotifeeModule['default']; m: NotifeeModule } | null | undefined;

/**
 * Bisect switch for build 1.4.4: when false the JS never loads Notifee at all.
 * The native module is still inside the APK (its init provider runs on its own),
 * so if the app still dies at launch with this off, the crash is native, not JS.
 */
const NATIVE_ALARMS_ENABLED = false;

function lib() {
  if (!NATIVE_ALARMS_ENABLED) return null;
  if (cached !== undefined) return cached;
  if (Platform.OS === 'web') {
    cached = null;
    return cached;
  }
  try {
    const m = require('@notifee/react-native') as NotifeeModule;
    cached = { n: m.default, m };
  } catch {
    cached = null;
  }
  return cached;
}

export const CHANNEL_ID = 'meds-alarm';
const SOS_CHANNEL_ID = 'sos-siren';
const SOS_ID = 'sos-siren';
const SOUND = 'alarm';
const DAILY_PREFIX = 'daily-med-';
const TEST_ID = 'med-test';
const SNOOZE_PREFIX = 'med-snooze-';

export type PermState = { notifications: boolean; exactAlarm: boolean; batteryOptimised: boolean };
export type AlarmAction = 'open' | 'taken' | 'skip' | 'snooze';
export type AlarmEvent = { medId: string | null; action: AlarmAction; test: boolean };

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function dailyId(medId: string, hour: number, minute: number): string {
  return `${DAILY_PREFIX}${medId}-${pad2(hour)}-${pad2(minute)}`;
}

export async function prepare(): Promise<void> {
  const l = lib();
  if (!l) return;
  const { n, m } = l;
  await n.createChannel({
    id: CHANNEL_ID,
    name: 'منبّه الدوا',
    description: 'منبّه كامل الشاشة لمواعيد الدوا',
    importance: m.AndroidImportance.HIGH,
    sound: SOUND,
    vibration: true,
    vibrationPattern: [300, 700, 300, 700],
    bypassDnd: true,
    visibility: m.AndroidVisibility.PUBLIC,
    lights: true,
    lightColor: '#0F7A55',
  });
}

export async function status(): Promise<PermState> {
  const l = lib();
  if (!l) return { notifications: false, exactAlarm: false, batteryOptimised: true };
  const { n, m } = l;
  try {
    const s = await n.getNotificationSettings();
    const battery = await n.isBatteryOptimizationEnabled();
    return {
      notifications: s.authorizationStatus === m.AuthorizationStatus.AUTHORIZED,
      exactAlarm: s.android.alarm === m.AndroidNotificationSetting.ENABLED,
      batteryOptimised: !!battery,
    };
  } catch {
    return { notifications: false, exactAlarm: false, batteryOptimised: true };
  }
}

export async function askNotifications(): Promise<boolean> {
  const l = lib();
  if (!l) return false;
  const { n, m } = l;
  const s = await n.requestPermission();
  return s.authorizationStatus === m.AuthorizationStatus.AUTHORIZED;
}

export async function openAlarmSettings(): Promise<void> {
  const l = lib();
  if (!l) return;
  await l.n.openAlarmPermissionSettings();
}

export async function openBatterySettings(): Promise<void> {
  const l = lib();
  if (!l) return;
  await l.n.openBatteryOptimizationSettings();
}

function nextAt(hour: number, minute: number): number {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
  return d.getTime();
}

function timesOf(m: Med): { hour: number; minute: number }[] {
  const seen = new Set<string>();
  const out: { hour: number; minute: number }[] = [];
  for (const raw of m.times ?? []) {
    const [h, mi] = String(raw).split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(mi) || h < 0 || h >= 24 || mi < 0 || mi >= 60) continue;
    const key = `${pad2(h)}:${pad2(mi)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ hour: h, minute: mi });
  }
  return out;
}

function buildNotification(mod: NotifeeModule, id: string, title: string, med: Med, data: Record<string, string>) {
  return {
    id,
    title,
    body: `${med.name} — ${doseLabel(med.perDose)}`,
    data,
    android: {
      channelId: CHANNEL_ID,
      category: mod.AndroidCategory.ALARM,
      importance: mod.AndroidImportance.HIGH,
      visibility: mod.AndroidVisibility.PUBLIC,
      sound: SOUND,
      loopSound: true,
      ongoing: true,
      autoCancel: false,
      onlyAlertOnce: false,
      showTimestamp: true,
      color: '#0F7A55',
      pressAction: { id: 'default', launchActivity: 'default' },
      fullScreenAction: { id: 'full-screen', launchActivity: 'default' },
      actions: [
        { title: 'أخدته', pressAction: { id: 'taken', launchActivity: 'default' } },
        { title: 'فكّرني بعد 10 دقايق', pressAction: { id: 'snooze', launchActivity: 'default' } },
        { title: 'مش هاخده دلوقتي', pressAction: { id: 'skip', launchActivity: 'default' } },
      ],
    },
  };
}

/** The loud siren behind «الحقوني»: its own channel, alarm volume, loops until stopped. */
export async function startSiren(): Promise<void> {
  const l = lib();
  if (!l) return;
  const { n, m: mod } = l;
  try {
    await n.createChannel({
      id: SOS_CHANNEL_ID,
      name: 'جرس الحقوني',
      description: 'جرس بصوت عالي بيفضل يرن لحد ما يتوقف',
      importance: mod.AndroidImportance.HIGH,
      sound: SOUND,
      vibration: true,
      vibrationPattern: [500, 400, 500, 400],
      bypassDnd: true,
      visibility: mod.AndroidVisibility.PUBLIC,
    } as any);
  } catch {}
  try {
    await n.displayNotification({
      id: SOS_ID,
      title: 'الحقوني',
      body: 'الجرس شغال. افتح التطبيق ووقفه أو اتصل بحد.',
      data: { sos: '1' },
      android: {
        channelId: SOS_CHANNEL_ID,
        category: mod.AndroidCategory.ALARM,
        importance: mod.AndroidImportance.HIGH,
        visibility: mod.AndroidVisibility.PUBLIC,
        sound: SOUND,
        loopSound: true,
        ongoing: true,
        autoCancel: false,
        onlyAlertOnce: false,
        color: '#C2410C',
        pressAction: { id: 'default', launchActivity: 'default' },
        fullScreenAction: { id: 'full-screen', launchActivity: 'default' },
        actions: [{ title: 'وقف الجرس', pressAction: { id: 'stop-siren', launchActivity: 'default' } }],
      },
    });
  } catch {}
}

export async function stopSiren(): Promise<void> {
  const l = lib();
  if (!l) return;
  try {
    await l.n.cancelNotification(SOS_ID);
  } catch {}
}

/** Immediate alarm notification */
export async function showAlarm(m: Med, extra?: { test?: boolean }): Promise<string | null> {
  const l = lib();
  if (!l) return null;
  const { n, m: mod } = l;
  await prepare();
  const id = extra?.test ? TEST_ID : `med-${m.id}`;
  await n.displayNotification(
    buildNotification(mod, id, extra?.test ? 'منبّه تجريبي' : 'وقت الدوا', m, {
      medId: m.id,
      test: extra?.test ? '1' : '0',
    }),
  );
  return id;
}

/** Cancels ALL delivered notifications belonging to this medicine (including daily trigger IDs & snooze). */
export async function dismissAlarm(m: Med | null): Promise<void> {
  const l = lib();
  if (!l) return;
  try {
    await l.n.cancelNotification(TEST_ID);
    if (m) {
      await l.n.cancelNotification(`med-${m.id}`);
      await l.n.cancelNotification(`${SNOOZE_PREFIX}${m.id}`);
    }
    const displayed = await l.n.getDisplayedNotifications?.();
    if (Array.isArray(displayed)) {
      for (const item of displayed) {
        const nid = item?.id ?? item?.notification?.id;
        const nMedId = item?.notification?.data?.medId;
        if (nid && (!m || nMedId === m.id || String(nid).startsWith(`${DAILY_PREFIX}${m.id}-`) || nid === TEST_ID)) {
          await l.n.cancelNotification(nid);
        }
      }
    }
  } catch {}
}

/** Stops every scheduled reminder for one medicine (used when it is deleted). */
export async function cancelMedTriggers(medId: string): Promise<void> {
  const l = lib();
  if (!l) return;
  try {
    const existing = await l.n.getTriggerNotifications();
    for (const trig of existing) {
      const id = trig?.notification?.id;
      if (typeof id === 'string' && (id.startsWith(`${DAILY_PREFIX}${medId}-`) || id === `${SNOOZE_PREFIX}${medId}`)) {
        await l.n.cancelTriggerNotification(id);
      }
    }
  } catch {}
}

/** Schedules a real one-shot snooze alarm (default: 10 minutes from now). */
export async function snoozeAlarm(m: Med, minutes = 10): Promise<void> {
  const l = lib();
  if (!l) return;
  const { n, m: mod } = l;
  await dismissAlarm(m);
  await prepare();
  await n.createTriggerNotification(
    buildNotification(mod, `${SNOOZE_PREFIX}${m.id}`, 'تذكير بالدوا', m, {
      medId: m.id,
      snooze: '1',
    }),
    {
      type: mod.TriggerType.TIMESTAMP,
      timestamp: Date.now() + minutes * 60000,
      alarmManager: { allowWhileIdle: true },
    },
  );
}

/** Cancels ONLY previous daily schedules (keeps med-test and active snoozes intact!) and reschedules meds. */
export async function scheduleMeds(meds: Med[]): Promise<number> {
  const l = lib();
  if (!l) return 0;
  const { n, m: mod } = l;
  await prepare();
  try {
    const existing = await n.getTriggerNotifications();
    for (const trig of existing) {
      const id = trig?.notification?.id;
      if (typeof id === 'string' && id.startsWith(DAILY_PREFIX)) {
        await n.cancelTriggerNotification(id);
      }
    }
  } catch {}

  let count = 0;
  for (const med of meds) {
    for (const t of timesOf(med)) {
      try {
        const id = dailyId(med.id, t.hour, t.minute);
        await n.createTriggerNotification(
          buildNotification(mod, id, 'وقت الدوا', med, { medId: med.id }),
          {
            type: mod.TriggerType.TIMESTAMP,
            timestamp: nextAt(t.hour, t.minute),
            repeatFrequency: mod.RepeatFrequency.DAILY,
            alarmManager: { allowWhileIdle: true },
          },
        );
        count += 1;
      } catch {}
    }
  }
  return count;
}

/** Fires the same alarm path 10 seconds from now; marked test='1' so it never deducts real pills. */
export async function testAlarm(med: Med): Promise<void> {
  const l = lib();
  if (!l) return;
  const { n, m: mod } = l;
  await prepare();
  await n.createTriggerNotification(
    buildNotification(mod, TEST_ID, 'منبّه تجريبي', med, { medId: med.id, test: '1' }),
    { type: mod.TriggerType.TIMESTAMP, timestamp: Date.now() + 10000, alarmManager: { allowWhileIdle: true } },
  );
}

export async function pendingCount(): Promise<number> {
  const l = lib();
  if (!l) return 0;
  try {
    const list = await l.n.getTriggerNotifications();
    return list.length;
  } catch {
    return 0;
  }
}

function readEvent(event: any): AlarmEvent | null {
  const press = event?.detail?.pressAction?.id;
  const data = event?.detail?.notification?.data ?? {};
  const medId = typeof data.medId === 'string' ? data.medId : null;
  if (!medId) return null;
  const test = data.test === '1';
  if (press === 'taken') return { medId, action: 'taken', test };
  if (press === 'skip') return { medId, action: 'skip', test };
  if (press === 'snooze') return { medId, action: 'snooze', test };
  return { medId, action: 'open', test };
}

/** Registers the foreground notification listeners; returns an unsubscribe function. */
export function listen(cb: (e: AlarmEvent) => void): () => void {
  const l = lib();
  if (!l) return () => {};
  const { n, m: mod } = l;
  const unsub = n.onForegroundEvent((event: any) => {
    if (event.type === mod.EventType.PRESS || event.type === mod.EventType.ACTION_PRESS) {
      const data = event?.detail?.notification?.data ?? {};
      if (data.sos === '1' && event?.detail?.pressAction?.id === 'stop-siren') {
        stopSiren();
        return;
      }
      const e = readEvent(event);
      if (e) cb(e);
    }
  });
  return () => {
    try {
      unsub();
    } catch {}
  };
}

/** The alarm that launched the app from a cold start, if any. */
export async function initialAlarm(): Promise<AlarmEvent | null> {
  const l = lib();
  if (!l) return null;
  try {
    const init = await l.n.getInitialNotification();
    if (!init) return null;
    return readEvent({ detail: { notification: init.notification, pressAction: init.pressAction } });
  } catch {
    return null;
  }
}

/** Handles notification action presses when the app is killed or in background. */
export function registerBackgroundHandler(): void {
  const l = lib();
  if (!l) return;
  try {
    l.n.onBackgroundEvent(async (event: any) => {
      if (event?.type !== l.m.EventType.ACTION_PRESS) return;
      const sosData = event?.detail?.notification?.data ?? {};
      if (sosData.sos === '1') {
        await stopSiren();
        return;
      }
      const e = readEvent(event);
      if (!e || !e.medId) return;
      const nid = event?.detail?.notification?.id;
      if (nid) {
        try {
          await l.n.cancelNotification(nid);
        } catch {}
      }
      if (e.action === 'taken' || e.action === 'skip' || e.action === 'snooze') {
        await pushPendingAlarmAction({
          medId: e.medId,
          action: e.action,
          test: e.test,
          at: new Date().toISOString(),
        });
      }
    });
  } catch {}
}

/* ------------------------------------------------------------------ *
 * Scheduled check-ins: «إنت كويس؟» at the times the user picked, and
 * never inside the sleep window. Everything here is local: the phone
 * schedules its own notifications, no server is involved.
 * ------------------------------------------------------------------ */

const CHECKIN_PREFIX = 'checkin-';

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** True when `min` falls inside the quiet window, including a window that crosses midnight. */
export function inQuietHours(min: number, quietStart: string, quietEnd: string): boolean {
  const a = minutesOf(quietStart);
  const b = minutesOf(quietEnd);
  if (a === b) return false;
  return a < b ? min >= a && min < b : min >= a || min < b;
}

/** The next moment a check-in should fire, skipping anything inside the sleep window. */
export function nextCheckinAt(times: string[], quietStart: string, quietEnd: string, from: Date = new Date()): Date | null {
  const sorted = [...times].filter(Boolean).sort();
  if (!sorted.length) return null;
  for (let day = 0; day < 3; day++) {
    for (const t of sorted) {
      const at = minutesOf(t);
      if (inQuietHours(at, quietStart, quietEnd)) continue;
      const when = new Date(from);
      when.setDate(when.getDate() + day);
      when.setHours(Math.floor(at / 60), at % 60, 0, 0);
      if (when.getTime() > from.getTime() + 30_000) return when;
    }
  }
  return null;
}

/** Cancel every pending check-in and schedule the current set. */
export async function scheduleCheckins(settings: {
  enabled: boolean;
  times: string[];
  quietStart: string;
  quietEnd: string;
}): Promise<void> {
  const l = lib();
  if (!l) return;
  const { n, m } = l;
  const pending = await n.getTriggerNotifications();
  await Promise.all(
    pending
      .filter((p) => typeof p.notification.id === 'string' && p.notification.id.startsWith(CHECKIN_PREFIX))
      .map((p) => n.cancelTriggerNotification(p.notification.id as string).catch(() => {})),
  );
  if (!settings.enabled) return;

  const channelId = await n.createChannel({
    id: 'checkins',
    name: 'سؤال الاطمئنان',
    importance: m.AndroidImportance.HIGH,
    sound: 'default',
    bypassDnd: false,
  });

  const now = new Date();
  for (let day = 0; day < 2; day++) {
    for (const t of settings.times) {
      const at = minutesOf(t);
      if (inQuietHours(at, settings.quietStart, settings.quietEnd)) continue;
      const when = new Date(now);
      when.setDate(when.getDate() + day);
      when.setHours(Math.floor(at / 60), at % 60, 0, 0);
      if (when.getTime() <= now.getTime() + 30_000) continue;
      const id = `${CHECKIN_PREFIX}${day}-${t.replace(':', '')}`;
      await n.createTriggerNotification(
        {
          id,
          title: 'إنت كويس؟',
          body: 'دوس عشان تطمنّا عليك',
          android: {
            channelId,
            importance: m.AndroidImportance.HIGH,
            pressAction: { id: 'default' },
            smallIcon: 'ic_launcher',
          },
        },
        { type: m.TriggerType.TIMESTAMP, timestamp: when.getTime(), alarmManager: { allowWhileIdle: true } },
      );
    }
  }
}
