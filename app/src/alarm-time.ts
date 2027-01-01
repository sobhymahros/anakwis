/**
 * The quiet-hours maths, kept apart from the notification library so the
 * check-in screen can show the next question whether or not anything rings.
 */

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

/** "08:30" -> "8:30 الصبح" for the schedule rows. */
export function timeLabel(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h < 12 ? 'الصبح' : h < 17 ? 'الظهر' : h < 20 ? 'العصر' : 'بالليل';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m || 0).padStart(2, '0')} ${suffix}`;
}

/** «9:00 ص» — the narrow form, for a row of four meal tiles where the full
 *  label «9:00 الصبح» would be cut off. */
export function shortTimeLabel(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h < 12 ? 'ص' : h < 17 ? 'ظ' : h < 20 ? 'ع' : 'ل';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m || 0).padStart(2, '0')} ${suffix}`;
}

/** The app's quiet window: vibration only, everywhere the person asked for it. */
export const QUIET_HOURS = { start: '23:00', end: '06:00' };
