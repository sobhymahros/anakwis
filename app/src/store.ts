import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Choice, Med, Reading } from './data/sample';
import { DEFAULT_SOUNDS, type SoundSection } from './data/sounds';

/** One saved blob holds everything that must survive closing the app. */
const KEY = 'anakois:state:v2';
const LEGACY_KEY = 'anakois:state:v1';
const PENDING_ACTION_KEY = 'anakois:pending-alarm-action:v1';

export type Role = 'patient' | 'follower';

/** Who the patient calls when they press «الحقوني» or say they feel unwell. */
export type EmergencyContact = { name: string; phone: string };

/** One person the patient invited to follow him. */
export type Follower = {
  id: string;
  name: string;
  phone: string;
  /** the single-use code this person was given */
  code?: string;
  /** the read token the server issued for them, so it can be revoked */
  token?: string;
  invitedAt?: string;
  /** the key their link carries; after a key rotation it is stale and needs resending */
  keyAtInvite?: string;
  needsNewLink?: boolean;
};

/** One thing that happened, so the report can show it. */
export type EmergencyEvent = { id: string; kind: 'sos' | 'unwell'; at: string; calledAt?: string };

/** Scheduled check-ins and the hours the app must stay silent. */
export type Checkins = { enabled: boolean; times: string[]; quietStart: string; quietEnd: string };

/** One food or drink entry the patient typed. Nothing is inferred from it.
 *  `slot` is the scheduled time it answers ("08:00"), so the home tiles can show
 *  which of the day's meals and drinks are recorded. */
export type FoodEntry = { id: string; kind: 'food' | 'drink'; text: string; at: string; slot?: string };

/** One dose the patient recorded, kept so the report can show day by day
 *  which scheduled doses were taken and which were not. */
export type DoseEntry = {
  id: string;
  medId: string;
  name: string;
  /** the scheduled time it belongs to, "HH:MM" */
  slot: string;
  at: string;
  status: 'taken' | 'skipped';
};

/** A scan or a lab test: a photo, the type, and what the paper says. */
export type ScanEntry = {
  id: string;
  kind: 'scan' | 'test';
  type: string;
  text: string;
  photo?: string;
  at: string;
};

/** The patient's own details, all optional, all typed by him. */
export type Profile = {
  phone?: string;
  age?: string;
  diseases?: string;
  operations?: string;
  notes?: string;
};

/** The patient's pairing identity, created once and kept on this phone. */
export type CloudIdentity = { patientId: string; secret: string; salt: string; snapshotKey: string };

/** The follower's link to one patient. */
export type Link = { patientId: string; token: string; key: string; patientName?: string };

export type PendingAlarmAction = { medId: string; action: 'taken' | 'skip' | 'snooze'; test: boolean; at: string };

/** The prayer section: off until the person turns it on, and its own sounds. */
export type PrayerSettings = {
  enabled: boolean;
  kind: 'islamic' | 'christian';
  /** minutes added to every time, so it can be matched to the local mosque */
  offsetMinutes: number;
  /** the built-in sound each section rings with */
  sounds: Record<SoundSection, string>;
  /** a file the person picked from his own phone, played inside the app */
  custom: Partial<Record<SoundSection, { uri: string; name: string }>>;
};

export type SavedState = {
  role?: Role;
  patientName?: string;
  relation?: string;
  emergency?: EmergencyContact;
  profile: Profile;
  /** people the patient invited, up to seven */
  followers: Follower[];
  /** this phone's patient identity, once registered */
  cloud?: CloudIdentity;
  /** the follower side: the patient this phone follows */
  link?: Link;
  events: EmergencyEvent[];
  meds: Med[];
  choices: Record<string, Choice>;
  readings: Reading[];
  food: FoodEntry[];
  /** every dose recorded, taken or skipped, so past days stay in the report */
  doses: DoseEntry[];
  scans: ScanEntry[];
  checkins: Checkins;
  /** reminder times for food and for water, kept apart from the medicine times */
  foodTimes: string[];
  drinkTimes: string[];
  gapMinutes: number;
  /** prayer times: islamic or christian, its sounds, and whether it is on */
  prayers: PrayerSettings;
  checkState?: 'ok' | 'tired';
  lastCheckAt?: string;
  /** a scheduled check-in is waiting for «أنا كويس» / «أنا تعبان» */
  checkinDueAt?: string;
  /** reading kinds whose blink the user has silenced */
  alertsMuted: string[];
  lastTakenDay?: string;
  savedAt: string;
};

/** Prayer times start switched off: the person turns the section on himself. */
export function defaultPrayers(): PrayerSettings {
  return {
    enabled: false,
    kind: 'islamic',
    offsetMinutes: 0,
    sounds: { ...DEFAULT_SOUNDS },
    custom: {},
  };
}

/** A brand new install: nothing entered, nothing invented. */
export function defaultState(): SavedState {
  return {
    profile: {},
    followers: [],
    meds: [],
    choices: {},
    readings: [],
    food: [],
    doses: [],
    scans: [],
    checkins: { enabled: true, times: ['10:00', '18:00'], quietStart: '22:00', quietEnd: '07:00' },
    foodTimes: ['08:00', '13:00', '19:00'],
    drinkTimes: ['09:00', '13:00', '17:00', '21:00'],
    gapMinutes: 30,
    prayers: defaultPrayers(),
    events: [],
    alertsMuted: [],
    lastTakenDay: new Date().toDateString(),
    savedAt: new Date().toISOString(),
  };
}

function isMed(v: any): v is Med {
  return v && typeof v.id === 'string' && typeof v.name === 'string' && typeof v.remaining === 'number';
}

function isReading(v: any): v is Reading {
  return v && typeof v.label === 'string' && typeof v.value === 'string';
}

function str(v: any, fallback?: string): string | undefined {
  return typeof v === 'string' ? v : fallback;
}

function times(v: any, fallback: string[], max = 12): string[] {
  if (!Array.isArray(v)) return fallback;
  const out = v.filter((t) => typeof t === 'string' && /^\d{2}:\d{2}$/.test(t)).slice(0, max);
  return out.length ? out : fallback;
}


/** Anything missing falls back to the defaults; a bad value never throws the section away. */
function normalisePrayers(v: any, base: PrayerSettings): PrayerSettings {
  const p = v && typeof v === 'object' ? v : {};
  const sounds = { ...base.sounds };
  const custom: PrayerSettings['custom'] = {};
  for (const key of Object.keys(base.sounds) as SoundSection[]) {
    const chosen = p.sounds && typeof p.sounds[key] === 'string' ? p.sounds[key] : base.sounds[key];
    sounds[key] = chosen;
    const c = p.custom && p.custom[key];
    if (c && typeof c.uri === 'string' && typeof c.name === 'string') custom[key] = { uri: c.uri, name: c.name };
  }
  return {
    enabled: p.enabled === true,
    kind: p.kind === 'christian' ? 'christian' : 'islamic',
    offsetMinutes:
      typeof p.offsetMinutes === 'number' && Number.isFinite(p.offsetMinutes)
        ? Math.max(-30, Math.min(30, Math.round(p.offsetMinutes)))
        : base.offsetMinutes,
    sounds,
    custom,
  };
}

function normalise(parsed: Partial<SavedState>, base: SavedState): SavedState {
  const profile = (parsed.profile || {}) as Profile;
  const cloud = parsed.cloud as CloudIdentity | undefined;
  const link = parsed.link as Link | undefined;
  return {
    role: parsed.role === 'patient' || parsed.role === 'follower' ? parsed.role : undefined,
    patientName: str(parsed.patientName),
    relation: str(parsed.relation),
    emergency:
      parsed.emergency && typeof parsed.emergency.name === 'string' && typeof parsed.emergency.phone === 'string'
        ? { name: parsed.emergency.name, phone: parsed.emergency.phone }
        : undefined,
    profile: {
      phone: str(profile.phone),
      age: str(profile.age),
      diseases: str(profile.diseases),
      operations: str(profile.operations),
      notes: str(profile.notes),
    },
    followers: Array.isArray(parsed.followers)
      ? (parsed.followers as Follower[])
          .filter((f) => f && typeof f.name === 'string' && typeof f.phone === 'string')
          .slice(0, 7)
          .map((f) => ({
            id: str(f.id) || `f-${Math.random().toString(36).slice(2, 8)}`,
            name: f.name,
            phone: f.phone,
            code: str(f.code),
            token: str(f.token),
            invitedAt: str(f.invitedAt),
            keyAtInvite: str(f.keyAtInvite),
            needsNewLink: f.needsNewLink === true,
          }))
      : [],
    cloud:
      cloud && typeof cloud.patientId === 'string' && typeof cloud.secret === 'string' && typeof cloud.snapshotKey === 'string'
        ? { patientId: cloud.patientId, secret: cloud.secret, salt: str(cloud.salt) || '', snapshotKey: cloud.snapshotKey }
        : undefined,
    link:
      link && typeof link.patientId === 'string' && typeof link.token === 'string' && typeof link.key === 'string'
        ? { patientId: link.patientId, token: link.token, key: link.key, patientName: str(link.patientName) }
        : undefined,
    events: Array.isArray(parsed.events) ? (parsed.events as EmergencyEvent[]).slice(-100) : [],
    meds: Array.isArray(parsed.meds) && parsed.meds.every(isMed) ? (parsed.meds as Med[]) : [],
    choices: parsed.choices && typeof parsed.choices === 'object' ? (parsed.choices as Record<string, Choice>) : {},
    readings: Array.isArray(parsed.readings) ? (parsed.readings as Reading[]).filter(isReading).slice(-200) : [],
    food: Array.isArray(parsed.food)
      ? (parsed.food as FoodEntry[]).filter((f) => f && typeof f.at === 'string').slice(-100)
      : [],
    doses: Array.isArray(parsed.doses)
      ? (parsed.doses as DoseEntry[])
          .filter((d) => d && typeof d.id === 'string' && typeof d.at === 'string' && typeof d.medId === 'string')
          .slice(-2000)
      : [],
    scans: Array.isArray(parsed.scans)
      ? (parsed.scans as ScanEntry[]).filter((s) => s && typeof s.id === 'string').slice(-50)
      : [],
    checkins:
      parsed.checkins && Array.isArray((parsed.checkins as Checkins).times)
        ? {
            enabled: (parsed.checkins as Checkins).enabled !== false,
            times: times((parsed.checkins as Checkins).times, base.checkins.times, 6),
            quietStart: str((parsed.checkins as Checkins).quietStart, '22:00')!,
            quietEnd: str((parsed.checkins as Checkins).quietEnd, '07:00')!,
          }
        : base.checkins,
    foodTimes: times(parsed.foodTimes, base.foodTimes, 6),
    drinkTimes: times(parsed.drinkTimes, base.drinkTimes, 8),
    gapMinutes: typeof parsed.gapMinutes === 'number' ? Math.max(0, Math.min(180, parsed.gapMinutes)) : base.gapMinutes,
    prayers: normalisePrayers(parsed.prayers, base.prayers),
    checkState: parsed.checkState === 'ok' || parsed.checkState === 'tired' ? parsed.checkState : undefined,
    lastCheckAt: str(parsed.lastCheckAt),
    checkinDueAt: str(parsed.checkinDueAt),
    alertsMuted: Array.isArray(parsed.alertsMuted) ? parsed.alertsMuted.filter((k) => typeof k === 'string') : [],
    lastTakenDay: str(parsed.lastTakenDay),
    savedAt: str(parsed.savedAt, base.savedAt)!,
  };
}

/** Never returns half a state: anything missing falls back to an empty list, never to demo data. */
export async function loadState(): Promise<SavedState> {
  const base = defaultState();
  try {
    let raw = await AsyncStorage.getItem(KEY);
    if (!raw) raw = await AsyncStorage.getItem(LEGACY_KEY); // one-time carry over from the older shape
    if (!raw) return base;
    return normalise(JSON.parse(raw) as Partial<SavedState>, base);
  } catch {
    return base;
  }
}

export async function saveState(state: SavedState): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...state, savedAt: new Date().toISOString() }));
  } catch {
    /* a failed write must never break the screen */
  }
}

export async function clearState(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {}
}

/** Button presses on the alarm notification while the app is closed wait here. */
export async function pushPendingAlarmAction(action: PendingAlarmAction): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_ACTION_KEY);
    const list: PendingAlarmAction[] = raw ? JSON.parse(raw) : [];
    list.push(action);
    await AsyncStorage.setItem(PENDING_ACTION_KEY, JSON.stringify(list.slice(-20)));
  } catch {}
}

export async function consumePendingAlarmActions(): Promise<PendingAlarmAction[]> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_ACTION_KEY);
    if (!raw) return [];
    await AsyncStorage.removeItem(PENDING_ACTION_KEY);
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
