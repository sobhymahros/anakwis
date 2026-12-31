/**
 * Prayer times, computed on the phone. No network, no API, no key.
 *
 * The Islamic side is the five prayers for Cairo, by the Egyptian General
 * Authority of Survey (Fajr 19.5°, Isha 17.5°, the standard Asr shadow factor
 * of 1). The sun's declination and the equation of time are worked out for the
 * day in question, so every day's times are its own and nothing has to be
 * downloaded or refreshed.
 *
 * The Christian side is the seven fixed hours Sobhy confirmed himself:
 * باكر ٦:٠٠ ص، التالتة ٩:٠٠ ص، السادسة ١٢:٠٠ ظ، التاسعة ٣:٠٠ م،
 * الغروب ٥:٠٠ م، النوم ٧:٠٠ م، نصف الليل ٩:٠٠ م.
 *
 * The maths follows the classic PrayTimes formulation (the same one every
 * offline prayer app uses), written out here so the app owns it.
 */

export type PrayerKind = 'islamic' | 'christian';

export type PrayerId =
  | 'fajr'
  | 'dhuhr'
  | 'asr'
  | 'maghrib'
  | 'isha'
  | 'baqr'
  | 'third'
  | 'sixth'
  | 'ninth'
  | 'sunset'
  | 'sleep'
  | 'midnight';

export type Prayer = {
  id: PrayerId;
  label: string;
  /** the moment it starts today */
  at: Date;
  /** "05:21", 24h, for the stored state and for tests */
  hhmm: string;
};

/** Cairo: the city the app's times are for. */
export const CAIRO = { lat: 30.0444, lng: 31.2357 };

const RAD = Math.PI / 180;
const dsin = (d: number) => Math.sin(d * RAD);
const dcos = (d: number) => Math.cos(d * RAD);
const dtan = (d: number) => Math.tan(d * RAD);
const darcsin = (x: number) => Math.asin(x) / RAD;
const darccos = (x: number) => Math.acos(x) / RAD;
const darctan2 = (y: number, x: number) => Math.atan2(y, x) / RAD;
const darccot = (x: number) => Math.atan(1 / x) / RAD;

const fix = (a: number, b: number) => {
  const r = a - b * Math.floor(a / b);
  return r < 0 ? r + b : r;
};
const fixAngle = (a: number) => fix(a, 360);
const fixHour = (a: number) => fix(a, 24);

/** Julian day for a calendar date at 0h UT. */
function julianDay(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
}

/** Declination (degrees) and equation of time (hours) for a Julian day. */
function sunPosition(jd: number): { declination: number; equation: number } {
  const d = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * d);
  const q = fixAngle(280.459 + 0.98564736 * d);
  const L = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * d;
  const ra = darctan2(dcos(e) * dsin(L), dcos(L)) / 15;
  return { declination: darcsin(dsin(e) * dsin(L)), equation: q / 15 - fixHour(ra) };
}

/** Hours after local midnight, as UT hours, for a sun altitude below the horizon. */
function hourAngle(altitude: number, lat: number, declination: number): number | null {
  const cosH = (dsin(altitude) - dsin(lat) * dsin(declination)) / (dcos(lat) * dcos(declination));
  if (cosH > 1 || cosH < -1) return null; // the sun never reaches that altitude here
  return darccos(cosH) / 15;
}

type UtTimes = { fajr: number; sunrise: number; dhuhr: number; asr: number; sunset: number; maghrib: number; isha: number };

/** The day's solar moments as UT hours (fraction of a day), before any offset. */
function solarTimes(jd: number, lat: number, lng: number): UtTimes {
  const first = sunPosition(jd);
  const transit = (decl: number, eq: number) => 12 - lng / 15 - eq;

  // one refinement pass: the sun's position at the approximate time of the event
  const noon = transit(first.declination, first.equation);
  const noonSecond = sunPosition(jd + noon / 24);
  const dhuhr = transit(noonSecond.declination, noonSecond.equation);

  const mid = sunPosition(jd + dhuhr / 24);
  const hRise = hourAngle(-0.833, lat, mid.declination) ?? 6;
  const hFajr = hourAngle(-19.5, lat, mid.declination) ?? 7;
  const hIsha = hourAngle(-17.5, lat, mid.declination) ?? 7;
  const asrAlt = darccot(1 + dtan(Math.abs(lat - mid.declination)));
  const hAsr = hourAngle(asrAlt, lat, mid.declination) ?? 4;

  return {
    fajr: dhuhr - hFajr,
    sunrise: dhuhr - hRise,
    dhuhr,
    asr: dhuhr + hAsr,
    sunset: dhuhr + hRise,
    maghrib: dhuhr + hRise,
    isha: dhuhr + hIsha,
  };
}

/** A UT hour on a calendar date -> the exact moment. */
function momentFor(year: number, month: number, day: number, utHours: number): Date {
  const midnightUtc = Date.UTC(year, month - 1, day, 0, 0, 0);
  const ms = Math.round(utHours * 60) * 60_000; // to the minute, the way the phone shows it
  return new Date(midnightUtc + ms);
}

function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const ISLAMIC_LABELS: { id: PrayerId; label: string; key: keyof UtTimes }[] = [
  { id: 'fajr', label: 'الفجر', key: 'fajr' },
  { id: 'dhuhr', label: 'الظهر', key: 'dhuhr' },
  { id: 'asr', label: 'العصر', key: 'asr' },
  { id: 'maghrib', label: 'المغرب', key: 'maghrib' },
  { id: 'isha', label: 'العشاء', key: 'isha' },
];

const CHRISTIAN_LABELS: { id: PrayerId; label: string; hour: number; minute: number }[] = [
  { id: 'baqr', label: 'باكر', hour: 6, minute: 0 },
  { id: 'third', label: 'التالتة', hour: 9, minute: 0 },
  { id: 'sixth', label: 'السادسة', hour: 12, minute: 0 },
  { id: 'ninth', label: 'التاسعة', hour: 15, minute: 0 },
  { id: 'sunset', label: 'الغروب', hour: 17, minute: 0 },
  { id: 'sleep', label: 'النوم', hour: 19, minute: 0 },
  { id: 'midnight', label: 'نصف الليل', hour: 21, minute: 0 },
];

export const ISLAMIC_COUNT = ISLAMIC_LABELS.length;
export const CHRISTIAN_COUNT = CHRISTIAN_LABELS.length;

/**
 * The five Islamic prayers for one calendar day, in Cairo, shifted by the
 * minutes the person set to match his mosque.
 */
export function islamicPrayers(date: Date, offsetMinutes = 0): Prayer[] {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const jd = julianDay(y, m, d) - CAIRO.lng / 360;
  const t = solarTimes(jd, CAIRO.lat, CAIRO.lng);
  return ISLAMIC_LABELS.map(({ id, label, key }) => {
    const at = momentFor(y, m, d, t[key] + offsetMinutes / 60);
    return { id, label, at, hhmm: hhmm(at) };
  });
}

/** The seven fixed hours, shifted by the same kind of offset. */
export function christianPrayers(date: Date, offsetMinutes = 0): Prayer[] {
  return CHRISTIAN_LABELS.map(({ id, label, hour, minute }) => {
    const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute, 0, 0);
    const shifted = new Date(at.getTime() + offsetMinutes * 60_000);
    return { id, label, at: shifted, hhmm: hhmm(shifted) };
  });
}

export function prayersFor(kind: PrayerKind, date: Date, offsetMinutes = 0): Prayer[] {
  return kind === 'christian' ? christianPrayers(date, offsetMinutes) : islamicPrayers(date, offsetMinutes);
}

export function prayerCount(kind: PrayerKind): number {
  return kind === 'christian' ? CHRISTIAN_COUNT : ISLAMIC_COUNT;
}

/** Where we are in the day: which prayer is the one now, and which is next. */
export function prayerState(list: Prayer[], now: Date = new Date()): { currentIndex: number; nextIndex: number; nextAt: Date | null } {
  let currentIndex = -1;
  for (let i = 0; i < list.length; i++) {
    if (list[i].at.getTime() <= now.getTime()) currentIndex = i;
  }
  const nextIndex = currentIndex + 1;
  return { currentIndex, nextIndex, nextAt: nextIndex < list.length ? list[nextIndex].at : null };
}

/**
 * Every prayer moment from `from` for the next `days` days, in order, so the
 * phone can be given exact alarms instead of one repeating guess.
 */
export function prayerSchedule(kind: PrayerKind, from: Date, days: number, offsetMinutes = 0): Prayer[] {
  const out: Prayer[] = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12, 0, 0, 0);
    for (const p of prayersFor(kind, day, offsetMinutes)) {
      if (p.at.getTime() > from.getTime() + 30_000) out.push(p);
    }
  }
  return out;
}

/** "٥:٢١" style clock text, the same wording the rest of the app uses. */
export function prayerClock(d: Date): string {
  const h24 = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  let h = h24 % 12;
  if (h === 0) h = 12;
  const part = h24 < 12 ? 'الصبح' : h24 < 17 ? 'بعد الظهر' : 'بالليل';
  return `${h}:${m} ${part}`;
}
