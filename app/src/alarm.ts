import type { Med } from './data/sample';

/**
 * Alarm and check-in module — BUILD WITHOUT A NOTIFICATION LIBRARY.
 *
 * 1.4.6 crashed before it could draw a screen with @notifee/react-native 9.1.8
 * inside the APK. A bare build with no notification library opened fine on the
 * phone on 27 Dec. This stub keeps every function the screens call, so the app
 * itself can be tested with no notification library in the build at all.
 *
 * Nothing here schedules, rings or asks for a permission. The full Notifee
 * implementation is kept in src/alarm.notifee-reference.ts.disabled; the header
 * of that file says how to put it back.
 *
 * What this means for whoever tests the build: medication alarms, the siren
 * behind «الحقوني» and the scheduled «إنت كويس؟» check-ins do not fire. The
 * screens, the data, the fonts, the back button and the check-in sheet all work.
 * The notification library goes back in as its own build, once we know the app
 * starts without one.
 */

export const CHANNEL_ID = 'meds-alarm';

export type PermState = { notifications: boolean; exactAlarm: boolean; batteryOptimised: boolean };
export type AlarmAction = 'open' | 'taken' | 'skip' | 'snooze';
export type AlarmEvent = { medId: string | null; action: AlarmAction; test: boolean };

/** True in this build: there is no notification library, so nothing can ring. */
export const ALARMS_AVAILABLE = false;

export async function prepare(): Promise<void> {}

/** Reported honestly as "not granted": no library is present to grant it. */
export async function status(): Promise<PermState> {
  return { notifications: false, exactAlarm: false, batteryOptimised: true };
}

export async function askNotifications(): Promise<boolean> {
  return false;
}

export async function openAlarmSettings(): Promise<void> {}
export async function openBatterySettings(): Promise<void> {}

export async function startSiren(): Promise<void> {}
export async function stopSiren(): Promise<void> {}

export async function showAlarm(_m: Med, _extra?: { test?: boolean }): Promise<string | null> {
  return null;
}

export async function dismissAlarm(_m: Med | null): Promise<void> {}
export async function cancelMedTriggers(_medId: string): Promise<void> {}
export async function snoozeAlarm(_m: Med, _minutes = 10): Promise<void> {}

/** Returns how many alarms were scheduled: always none in this build. */
export async function scheduleMeds(_meds: Med[]): Promise<number> {
  return 0;
}

export async function testAlarm(_med: Med): Promise<void> {}

export async function pendingCount(): Promise<number> {
  return 0;
}

export function listen(_cb: (e: AlarmEvent) => void): () => void {
  return () => {};
}

export async function initialAlarm(): Promise<AlarmEvent | null> {
  return null;
}

export function registerBackgroundHandler(): void {}

/* ------------------------------------------------------------------ *
 * The quiet-hours maths is plain JavaScript and stays exactly as it
 * was: the check-in screen uses it to show when the next check-in would
 * be, whether or not a notification library is in the build.
 * ------------------------------------------------------------------ */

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

export async function scheduleCheckins(_settings: {
  enabled: boolean;
  times: string[];
  quietStart: string;
  quietEnd: string;
}): Promise<void> {}
