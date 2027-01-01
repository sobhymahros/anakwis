import { Platform, Vibration } from 'react-native';
import type { Med } from './data/sample';
import { inQuietHours, nextCheckinAt } from './alarm-time';
import { prayerSchedule, type PrayerKind } from './data/prayers';
import { alertRaw, channelFor, soundOf, type SoundId, type SoundSection } from './data/sounds';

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

/** Every alert rings three times and stays on the screen until it is answered,
 *  so each channel id ends in -r3 and the content is sticky. */
export const CHANNEL_ID = 'meds-alarm-r3';
export const CHECKIN_CHANNEL = 'checkin-r3';
export const REMINDER_CHANNEL = 'reminders-r3';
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
    sound: 'alarm3.mp3',
    vibrationPattern: [0, 600, 300, 600],
    ...common,
  });
  await Notifications.setNotificationChannelAsync(CHECKIN_CHANNEL, {
    name: 'سؤال «إنت كويس؟»',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'alarm3.mp3',
    vibrationPattern: [0, 600, 300, 600],
    ...common,
  });
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
    name: 'تذكير الأكل والشرب',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'alarm3.mp3',
    vibrationPattern: [0, 600, 300, 600],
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

/** One channel per sound: Android keeps the sound a channel was created with. */
async function ensureSoundChannel(id: string, name: string, raw: string | null, vibrate: boolean) {
  if (!Notifications || Platform.OS === 'web') return;
  await Notifications.setNotificationChannelAsync(id, {
    name,
    importance: Notifications.AndroidImportance.MAX,
    sound: raw,
    vibrationPattern: vibrate ? [0, 600, 300, 600] : undefined,
    enableVibrate: vibrate,
    lockscreenVisibility: 1,
    bypassDnd: true,
  });
}

/** Makes sure both channels a section needs exist: one with its sound, one that only vibrates. */
async function ensureSectionChannels(section: SoundSection, soundId: string | undefined, label: string) {
  const sound = soundOf(soundId, section);
  await ensureSoundChannel(channelFor(section, soundId, false), label, alertRaw(soundId, section), true);
  await ensureSoundChannel(channelFor(section, soundId, true), `${label} (وقت هادي)`, null, true);
  return sound;
}

/** True when this clock time falls in the app's quiet window (vibrate only). */
export function inQuietWindow(minutesOfDay: number, quietStart: string, quietEnd: string): boolean {
  return inQuietHours(minutesOfDay, quietStart, quietEnd);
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
    content: { title, body, sound: 'alarm3.mp3', sticky: true, priority: 'max', data, categoryIdentifier: category },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId,
    },
  });
}

/** Every medicine's own times become real alarms. A medicine with no times gets none.
 *  The sound is the one chosen for the medicine section; its default is the same
 *  loud alarm every earlier build rang with. */
export async function scheduleMeds(meds: Med[], soundId: string = 'alarm'): Promise<number> {
  if (!Notifications || Platform.OS === 'web') return 0;
  await prepare();
  await ensureSectionChannels('meds', soundId, 'منبّه الدوا');
  const channel = channelFor('meds', soundId, false);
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
            sound: alertRaw(soundId, 'meds'),
            sticky: true,
            data: { medId: med.id, action: 'open', kind: 'med' },
            categoryIdentifier: 'med',
            priority: 'max',
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: h, minute: m, channelId: channel },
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

/** Food and water reminders, each on its own times, with the section's own sound.
 *  Inside the quiet window they only vibrate. */
export async function scheduleFood(
  times: string[],
  soundId: string = 'soft',
  quiet: { start: string; end: string } = { start: '23:00', end: '06:00' },
): Promise<number> {
  if (!Notifications || Platform.OS === 'web') return 0;
  await prepare();
  await ensureSectionChannels('food', soundId, 'تذكير الأكل والشرب');
  await cancelFor('food');
  const ids: string[] = [];
  for (const t of times) {
    const [h, m] = t.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) continue;
    const hush = inQuietWindow(h * 60 + m, quiet.start, quiet.end);
    try {
      ids.push(
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'وقت الأكل',
            body: 'سجّل اللي أكلته في التطبيق',
            sound: hush ? null : alertRaw(soundId, 'food'),
            sticky: true,
            priority: 'max',
            data: { kind: 'food', action: 'open', quiet: hush },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: h,
            minute: m,
            channelId: channelFor('food', soundId, hush),
          },
        }),
      );
    } catch {}
  }
  scheduled['food'] = ids;
  return ids.length;
}

export async function scheduleDrink(
  times: string[],
  soundId: string = 'soft',
  quiet: { start: string; end: string } = { start: '23:00', end: '06:00' },
): Promise<number> {
  if (!Notifications || Platform.OS === 'web') return 0;
  await prepare();
  await ensureSectionChannels('food', soundId, 'تذكير الأكل والشرب');
  await cancelFor('drink');
  const ids: string[] = [];
  for (const t of times) {
    const [h, m] = t.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) continue;
    const hush = inQuietWindow(h * 60 + m, quiet.start, quiet.end);
    try {
      ids.push(
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'وقت الشرب',
            body: 'اشرب مية وسجّلها',
            sound: hush ? null : alertRaw(soundId, 'food'),
            sticky: true,
            priority: 'max',
            data: { kind: 'drink', action: 'open', quiet: hush },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: h,
            minute: m,
            channelId: channelFor('food', soundId, hush),
          },
        }),
      );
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
      sound: 'alarm3.mp3',
      sticky: true,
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
        sound: 'alarm3.mp3',
        sticky: true,
        priority: 'max',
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

/* ----------------------------------------------------------- prayer times */

export type PrayerAlarmSettings = {
  enabled: boolean;
  kind: PrayerKind;
  offsetMinutes: number;
  sounds: Record<SoundSection, string>;
  custom: Partial<Record<SoundSection, { uri: string; name: string }>>;
};

/** How many days of exact prayer alarms are kept on the phone at a time.
 *  The Islamic times move a little every day, so each one is scheduled for the
 *  minute it actually falls on, and the list is refilled every time the app is
 *  opened. Two weeks is well inside what Android allows an app to keep. */
export const PRAYER_DAYS = 14;

/**
 * The prayer alarms. Nothing is downloaded: the times are worked out on the
 * phone for each of the coming days and given to Android one by one.
 * A prayer that falls inside the quiet window is scheduled on the channel that
 * only vibrates.
 */
export async function schedulePrayers(
  settings: PrayerAlarmSettings,
  quiet: { start: string; end: string } = { start: '23:00', end: '06:00' },
): Promise<number> {
  if (!Notifications || Platform.OS === 'web') return 0;
  await prepare();
  await cancelFor('prayers');
  if (!settings.enabled) return 0;
  const section: SoundSection = settings.kind === 'christian' ? 'christian' : 'islamic';
  const soundId = settings.sounds[section];
  const sound = await ensureSectionChannels(section, soundId, 'مواقيت الصلاة');
  const list = prayerSchedule(settings.kind, new Date(), PRAYER_DAYS, settings.offsetMinutes);
  const ids: string[] = [];
  for (const p of list) {
    const hush = inQuietWindow(p.at.getHours() * 60 + p.at.getMinutes(), quiet.start, quiet.end);
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: p.label,
          body: settings.kind === 'christian' ? 'حان وقت الصلاة' : 'حان وقت الصلاة · الله أكبر',
          sound: hush ? null : sound.raw,
          sticky: true,
          data: { kind: 'prayer', prayerId: p.id, action: 'open', quiet: hush },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: p.at,
          channelId: channelFor(section, soundId, hush),
        },
      });
      ids.push(id);
    } catch {}
  }
  scheduled['prayers'] = ids;
  return ids.length;
}

export async function prayerAlarmCount(): Promise<number> {
  return (scheduled['prayers'] || []).length;
}

/* --------------------------------------------------------- sound preview */

let previewPlayer: any = null;

/** Plays a section's sound once, for the «اسمع» button and for a prayer that
 *  arrives while the app is open. A file the person picked from his phone plays
 *  from its own path; a built-in sound plays from the app's assets. */
export async function playSoundPreview(source: { soundId?: string; uri?: string }, section: SoundSection = 'islamic'): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const audio = require('expo-audio');
    await stopSoundPreview();
    const file = source.uri ? { uri: source.uri } : soundOf(source.soundId, section).asset;
    previewPlayer = audio.createAudioPlayer(file);
    if (previewPlayer) {
      previewPlayer.volume = 1;
      previewPlayer.play();
    }
  } catch {}
}

export async function stopSoundPreview(): Promise<void> {
  try {
    previewPlayer?.pause?.();
    previewPlayer?.seekTo?.(0);
  } catch {}
  try {
    previewPlayer?.remove?.();
  } catch {}
  previewPlayer = null;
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
      siren = audio.createAudioPlayer(require('../assets/alarm.mp3'));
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
