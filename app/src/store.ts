import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Choice, Med, Reading } from './data/sample';

/** One saved blob holds everything that must survive closing the app. */
const KEY = 'anakois:state:v1';
const PENDING_ACTION_KEY = 'anakois:pending-alarm-action:v1';

export type Role = 'patient' | 'follower';

/** Who the patient calls when they press «الحقوني» or say they feel unwell. */
export type EmergencyContact = { name: string; phone: string };

/** One thing that happened, so the report can show it. */
export type EmergencyEvent = { id: string; kind: 'sos' | 'unwell'; at: string; calledAt?: string };

/** Scheduled check-ins and the hours the app must stay silent. */
export type Checkins = { enabled: boolean; times: string[]; quietStart: string; quietEnd: string };

/** One food or drink entry the patient typed. Nothing is inferred from it. */
export type FoodEntry = { id: string; kind: 'food' | 'drink'; text: string; at: string };

export type PendingAlarmAction = { medId: string; action: 'taken' | 'skip' | 'snooze'; test: boolean; at: string };

export type SavedState = {
  /** which side of the app the person chose on the first screen */
  role?: Role;
  /** the patient's name, only if the user typed it; the report never invents one */
  patientName?: string;
  /** how the follower is related to the patient, if they picked one */
  relation?: string;
  /** the emergency contact the user typed, stored on the phone only */
  emergency?: EmergencyContact;
  /** «الحقوني» and «أنا تعبان» presses, newest last */
  events: EmergencyEvent[];
  meds: Med[];
  choices: Record<string, Choice>;
  readings: Reading[];
  /** food and drink entries the patient typed, newest last */
  food: FoodEntry[];
  /** when the app should ask «إنت كويس؟» and when it must stay quiet */
  checkins: Checkins;
  /** how long to leave between food and a dose, in minutes */
  gapMinutes: number;
  /** the patient's last «أنا كويس» / «أنا تعبان», kept across restarts */
  checkState?: 'ok' | 'tired';
  lastCheckAt?: string;
  /** day the current taken flags belong to, so a new day starts clean */
  lastTakenDay?: string;
  savedAt: string;
};

/** A brand new install: nothing entered, nothing invented. */
export function defaultState(): SavedState {
  return {
    meds: [],
    choices: {},
    readings: [],
    food: [],
    checkins: { enabled: true, times: ['10:00', '18:00'], quietStart: '22:00', quietEnd: '07:00' },
    gapMinutes: 30,
    events: [],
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

/** Never returns half a state: anything missing falls back to an empty list, never to demo data. */
export async function loadState(): Promise<SavedState> {
  const base = defaultState();
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<SavedState>;
    const meds = Array.isArray(parsed.meds) && parsed.meds.every(isMed) ? (parsed.meds as Med[]) : [];
    const readings = Array.isArray(parsed.readings) ? (parsed.readings as Reading[]).filter(isReading) : [];
    const choices = parsed.choices && typeof parsed.choices === 'object' ? (parsed.choices as Record<string, Choice>) : {};
    return {
      role: parsed.role === 'patient' || parsed.role === 'follower' ? parsed.role : undefined,
      patientName: typeof parsed.patientName === 'string' ? parsed.patientName : undefined,
      relation: typeof parsed.relation === 'string' ? parsed.relation : undefined,
      emergency:
        parsed.emergency && typeof parsed.emergency.name === 'string' && typeof parsed.emergency.phone === 'string'
          ? { name: parsed.emergency.name, phone: parsed.emergency.phone }
          : undefined,
      events: Array.isArray(parsed.events) ? (parsed.events as EmergencyEvent[]).slice(-100) : [],
      meds,
      choices,
      readings,
      food: Array.isArray(parsed.food)
        ? (parsed.food as FoodEntry[]).filter((f) => f && typeof f.at === 'string').slice(-100)
        : [],
      checkins:
        parsed.checkins && Array.isArray((parsed.checkins as Checkins).times)
          ? {
              enabled: (parsed.checkins as Checkins).enabled !== false,
              times: ((parsed.checkins as Checkins).times || []).filter((t) => typeof t === 'string').slice(0, 6),
              quietStart: typeof (parsed.checkins as Checkins).quietStart === 'string' ? (parsed.checkins as Checkins).quietStart : '22:00',
              quietEnd: typeof (parsed.checkins as Checkins).quietEnd === 'string' ? (parsed.checkins as Checkins).quietEnd : '07:00',
            }
          : base.checkins,
      gapMinutes: typeof parsed.gapMinutes === 'number' ? Math.max(0, Math.min(180, parsed.gapMinutes)) : base.gapMinutes,
      checkState: parsed.checkState === 'ok' || parsed.checkState === 'tired' ? parsed.checkState : undefined,
      lastCheckAt: typeof parsed.lastCheckAt === 'string' ? parsed.lastCheckAt : undefined,
      lastTakenDay: typeof parsed.lastTakenDay === 'string' ? parsed.lastTakenDay : undefined,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : base.savedAt,
    };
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
