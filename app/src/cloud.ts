/**
 * The pairing API client. One base URL, six calls, no knowledge of what sits
 * behind it (a Pages Function over an encrypted store today, a Worker over D1
 * tomorrow — the contract is the same).
 */
import type { SavedState } from './store';

export const API_BASE = 'https://anakois-api.pages.dev';
/** where the follower downloads the app; shown in the WhatsApp invite */
export const APP_URL = 'https://github.com/sobhymahros/anakwis/releases/download/build-3/anakois-1.5.5.apk';

export type Registered = { patientId: string; secret: string; salt: string };
export type Invite = { code: string; token: string };
export type Claimed = { patientId: string; token: string; salt: string };

async function call<T>(path: string, body?: unknown, timeoutMs = 15000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = { error: 'bad_response' };
    }
    if (!res.ok) throw new Error(json?.error || `http_${res.status}`);
    return json as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Registers the patient's own phone number. The same number always gets the same record back. */
export function registerPatient(phone: string): Promise<Registered> {
  return call<Registered>('/api/patient', { phone });
}

/** Issues one single-use pairing code for one follower. */
export function createInvite(patientId: string, secret: string): Promise<Invite> {
  return call<Invite>('/api/invite', { patientId, secret });
}

/** The follower's phone trades a code for a read token. */
export function claimInvite(code: string): Promise<Claimed> {
  return call<Claimed>('/api/claim', { code });
}

export function pushSnapshot(patientId: string, secret: string, blob: string): Promise<{ ok: boolean; updatedAt: string }> {
  return call('/api/state', { patientId, secret, blob });
}

export function pullSnapshot(patientId: string, token: string): Promise<{ blob: string; updatedAt: string }> {
  return call(`/api/state?patientId=${encodeURIComponent(patientId)}&token=${encodeURIComponent(token)}`);
}

export function revokeToken(patientId: string, secret: string, token: string): Promise<{ ok: boolean }> {
  return call('/api/revoke', { patientId, secret, token });
}

/** What the follower is allowed to see: never the emergency number's dialler details, never device secrets. */
export type SharedSnapshot = Pick<
  SavedState,
  'patientName' | 'relation' | 'meds' | 'readings' | 'events' | 'food' | 'scans' | 'checkState' | 'lastCheckAt' | 'profile' | 'savedAt'
>;

export function sharedFrom(state: SavedState): SharedSnapshot {
  return {
    patientName: state.patientName,
    relation: state.relation,
    meds: state.meds,
    readings: state.readings,
    events: state.events,
    food: state.food,
    scans: state.scans,
    checkState: state.checkState,
    lastCheckAt: state.lastCheckAt,
    profile: state.profile,
    savedAt: state.savedAt,
  };
}
