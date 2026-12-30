import { Platform, Vibration } from 'react-native';
import type { Med } from './data/sample';
import { inQuietHours, nextCheckinAt } from './alarm-time';

/**
 * Alarms, check-ins and the siren — on expo-notifications.
 *
 * 1.4.6 crashed before it could draw a screen with @notifee/react-native inside
 * the APK, so the notification layer was taken out entirely for 1.5.5. This
 * build puts a first-party library back in: expo-notifications, which ships with
 * the Expo SDK, needs no config plugin of its own and schedules through the
 * Android alarm manager.
 *
 * What actually rings: medicine reminders, the scheduled «إنت كويس؟» check-ins,
 * the food and water reminders, and the test alarm. The siren behind «الحقوني»
 * loops the bundled alarm sound while the screen is open.
 */

let Notifications: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  Notifications = require('expo-notifications');
} catch {
  Notifications = null;
}

export const CHANNEL_ID = 'meds-alarm';
export const CHECKIN_CHANNEL = 'checkin';
export const REMINDER_CHANNEL = 'reminders';
export const ALARMS_AVAILABLE = Platform.OS !== 'web' && !!Notifications;

export type PermState = { notifications: boolean; exactAlarm: boolean; batteryOptimised: boolean };
export type AlarmAction = 'open' | 'taken' | 'skip' | 'snooze';
export type AlarmEvent = { medId: string | null; action: AlarmAction; test: boolean; kind?: 'med' | 'checkin' | 'food' | 'drink' };

/** Foreground behaviour: show it, play it, do not hide it behind a tray icon. */
if (Notifications && Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** ids we scheduled, so a medicine can be cancelled without touching the rest */
const scheduled: Record<string, string[]> = {};

async function ensureChannels() {
  if (!Notifications || Platform.OS === 'web') return;
  const common = { lockscreenVisibility: 1, bypassDnd: true, enableVibrate: true } as any;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'منبّه الدوا',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'alarm.wav',
    vibrationPattern: [0, 600, 300, 600],
    ...common,
  });
  await Notifications.setNotificationChannelAsync(CHECKIN_CHANNEL, {
    name: 'سؤال «إنت كويس؟»',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    ...common,
  });
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
    name: 'تذكير الأكل والشرب',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: 'default',
    ...common,
  });
  await Notifications.setNotificationCategoryAsync('med', [
    { identifier: 'taken', buttonTitle: 'اتاخد' },
    { identifier: 'snooze', buttonTitle: 'فكّرني بعد 10 دقايق' },
  ]);
  await Notifications.setNotificationCategoryAsync('checkin', [
    { identifier: 'ok', buttonTitle: 'أنا كويس' },
    { identifier: 'tired', buttonTitle: 'أنا تعبان' },
  ]);
}

export async function prepare(): Promise<void> {
  try {
    await ensureChannels();
  } catch {
    /* a channel that cannot be created must not stop the app */
  }
}

export async function status(): Promise<PermState> {
  if (!Notifications || Platform.OS === 'web') return { notifications: false, exactAlarm: false, batteryOptimised: true };
  try {
    const perm = await Notifications.getPermissionsAsync();
    const granted = perm.granted || perm.status === 'granted';
    return { notifications: granted, exactAlarm: granted, batteryOptimised: false };
  } catch {
    return { notifications: false, exactAlarm: false, batteryOptimised: true };
  }
}

export async function askNotifications(): Promise<boolean> {
  if (!Notifications || Platform.OS === 'web') return false;
  try {
    const perm = await Notifications.requestPermissionsAsync({
      android: {},
      ios: { allowAlert: true, allowSound: true, allowBadge: true },
    } as any);
    const granted = perm.granted || perm.status === 'granted';
    if (granted) await ensureChannels();
    return granted;
  } catch {
    return false;
  }
}

/** Opens the system screens the alarm actually needs. */
export async function openAlarmSettings(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const IntentLauncher = require('expo-intent-launcher');
    await IntentLauncher.startActivityAsync('android.settings.REQUEST_SCHEDULE_EXACT_ALARM', {
      data: 'package:com.anakois.app',
    });
  } catch {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { Linking } = require('react-native');
      await Linking.openSettings();
    } catch {}
  }
}

export async function openBatterySettings(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const IntentLauncher = require('expo-intent-launcher');
    await IntentLauncher.startActivityAsync('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS');
  } catch {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { Linking } = require('react-native');
      await Linking.openSettings();
    } catch {}
  }
}

async function cancelFor(key: string) {
  if (!Notifications || Platform.OS === 'web') return;
  const ids = scheduled[key] || [];
  for (const id of ids) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {}
  }
  scheduled[key] = [];
}

async function daily(id: string, title: string, body: string, hour: number, minute: number, channelId: string, data: any, category?: string) {
  return Notifications.scheduleNotificationAsync({
    content: { title, body, sound: 'default', data, categoryIdentifier: category },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId,
    },
  });
}

/** Every medicine's own times become real alarms. A medicine with no times gets none. */
export async function scheduleMeds(meds: Med[]): Promise<number> {
  if (!Notifications || Platform.OS === 'web') return 0;
  await prepare();
  let count = 0;
  const keep = new Set(meds.map((m) => m.id));
  for (const key of Object.keys(scheduled)) {
    if (key.startsWith('med:') && !keep.has(key.slice(4))) await cancelFor(key);
  }
  for (const med of meds) {
    const key = `med:${med.id}`;
    await cancelFor(key);
    const list: string[] = [];
    for (const t of med.times || []) {
      const [h, m] = t.split(':').map(Number);
      if (Number.isNaN(h) || Number.isNaN(m)) continue;
      try {
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: 'وقت الدوا',
            body: `${med.name} — ${med.perDose > 1 ? `${med.perDose} أقراص` : 'قرص واحد'}`,
            sound: 'alarm.wav',
            data: { medId: med.id, action: 'open', kind: 'med' },
            categoryIdentifier: 'med',
            priority: 'max',
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: h, minute: m, channelId: CHANNEL_ID },
        });
        list.push(id);
        count++;
      } catch {}
    }
    scheduled[key] = list;
  }
  return count;
}

/** The scheduled «إنت كويس؟» question, skipping the sleep window. */
export async function scheduleCheckins(settings: { enabled: boolean; times: string[]; quietStart: string; quietEnd: string }): Promise<number> {
  if (!Notifications || Platform.OS === 'web') return 0;
  await prepare();
  await cancelFor('checkin');
  if (!settings.enabled) return 0;
  const ids: string[] = [];
  for (const t of settings.times) {
    const [h, m] = t.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) continue;
    if (inQuietHours(h * 60 + m, settings.quietStart, settings.quietEnd)) continue;
    try {
      const id = await daily('إنت كويس؟', 'دوس «أنا كويس» عشان نطمن عليك', h, m, CHECKIN_CHANNEL, { kind: 'checkin', action: 'open' }, 'checkin');
      ids.push(id);
    } catch {}
  }
  scheduled['checkin'] = ids;
  return ids.length;
}

/** Food and water reminders, each on its own times. */
export async function scheduleFood(times: string[]): Promise<number> {
  if (!Notifications || Platform.OS === 'web') return 0;
  await prepare();
  await cancelFor('food');
  const ids: string[] = [];
  for (const t of times) {
    const [h, m] = t.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) continue;
    try {
      ids.push(await daily('وقت الأكل', 'سجّل اللي أكلته في التطبيق', h, m, REMINDER_CHANNEL, { kind: 'food', action: 'open' }));
    } catch {}
  }
  scheduled['food'] = ids;
  return ids.length;
}

export async function scheduleDrink(times: string[]): Promise<number> {
  if (!Notifications || Platform.OS === 'web') return 0;
  await prepare();
  await cancelFor('drink');
  const ids: string[] = [];
  for (const t of times) {
    const [h, m] = t.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) continue;
    try {
      ids.push(await daily('وقت الشرب', 'اشرب مية وسجّلها', h, m, REMINDER_CHANNEL, { kind: 'drink', action: 'open' }));
    } catch {}
  }
  scheduled['drink'] = ids;
  return ids.length;
}

/** The test alarm: ten seconds from now, so the person can lock the screen and watch. */
export async function testAlarm(med: Med): Promise<void> {
  if (!Notifications || Platform.OS === 'web') return;
  await prepare();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'منبّه تجريبي',
      body: `${med.name} — دي تجربة، مش هيخصم من الدوا`,
      sound: 'alarm.wav',
      data: { medId: med.id, action: 'open', test: true, kind: 'med' },
      categoryIdentifier: 'med',
      priority: 'max',
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 10, channelId: CHANNEL_ID },
  });
}

export async function dismissAlarm(_med: Med | null): Promise<void> {
  try {
    await Notifications?.dismissAllNotificationsAsync?.();
  } catch {}
}

export async function cancelMedTriggers(medId: string): Promise<void> {
  await cancelFor(`med:${medId}`);
}

export async function snoozeAlarm(med: Med, minutes = 10): Promise<void> {
  if (!Notifications || Platform.OS === 'web') return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'فكّرنا نطمّنك',
        body: `${med.name} — لسه ما اتاخدش`,
        sound: 'alarm.wav',
        data: { medId: med.id, action: 'open', kind: 'med' },
        categoryIdentifier: 'med',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(60, minutes * 60), channelId: CHANNEL_ID },
    });
  } catch {}
}

export async function pendingCount(): Promise<number> {
  try {
    const all = await Notifications?.getAllScheduledNotificationsAsync?.();
    return Array.isArray(all) ? all.length : 0;
  } catch {
    return 0;
  }
}

/* --------------------------------------------------------------- the siren */

let siren: any = null;
let vibrating = false;

export async function startSiren(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (!vibrating) {
      Vibration.vibrate([0, 700, 400], true);
      vibrating = true;
    }
  } catch {}
  try {
    if (!siren) {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const audio = require('expo-audio');
      siren = audio.createAudioPlayer(require('../assets/alarm.wav'));
      siren.loop = true;
      siren.volume = 1;
    }
    siren.play();
  } catch {}
}

export async function stopSiren(): Promise<void> {
  try {
    if (vibrating) {
      Vibration.cancel();
      vibrating = false;
    }
  } catch {}
  try {
    siren?.pause?.();
    siren?.seekTo?.(0);
  } catch {}
}

/* ------------------------------------------------------------ notification taps */

export function listen(cb: (e: AlarmEvent) => void): () => void {
  if (!Notifications || Platform.OS === 'web') return () => {};
  try {
    const sub = Notifications.addNotificationResponseReceivedListener((response: any) => {
      const data = response?.notification?.request?.content?.data || {};
      const action: AlarmAction =
        response?.actionIdentifier === 'taken' || response?.actionIdentifier === 'ok'
          ? 'taken'
          : response?.actionIdentifier === 'snooze'
            ? 'snooze'
            : 'open';
      cb({ medId: data.medId ?? null, action, test: !!data.test, kind: data.kind });
    });
    return () => {
      try {
        sub.remove();
      } catch {}
    };
  } catch {
    return () => {};
  }
}

export async function initialAlarm(): Promise<AlarmEvent | null> {
  if (!Notifications || Platform.OS === 'web') return null;
  try {
    const response = await Notifications.getLastNotificationResponseAsync();
    if (!response) return null;
    const data = response?.notification?.request?.content?.data || {};
    const action: AlarmAction =
      response?.actionIdentifier === 'taken' || response?.actionIdentifier === 'ok'
        ? 'taken'
        : response?.actionIdentifier === 'snooze'
          ? 'snooze'
          : 'open';
    return { medId: data.medId ?? null, action, test: !!data.test, kind: data.kind };
  } catch {
    return null;
  }
}

export function registerBackgroundHandler(): void {}

export { inQuietHours, nextCheckinAt };
