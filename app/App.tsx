import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Platform, StyleSheet, BackHandler, Text, AppState } from 'react-native';
import { useAppFonts } from './src/fonts';
import { C, FONT } from './src/theme';
import { Welcome } from './src/screens/Welcome';
import { PatientHome, type ReportScope } from './src/screens/PatientHome';
import { FollowerView } from './src/screens/Follower';
import { Report } from './src/screens/Report';
import { MedAlarm } from './src/screens/MedAlarm';
import { AlarmSetup } from './src/components/AlarmSetup';
import { AddMed } from './src/screens/AddMed';
import { Emergency } from './src/screens/Emergency';
import { NameScreen } from './src/screens/Name';
import { Sos } from './src/screens/Sos';
import { Followers } from './src/screens/Followers';
import { Scans } from './src/screens/Scans';
import { Join } from './src/screens/Join';
import { Profile } from './src/screens/Profile';
import { Prayers } from './src/screens/Prayers';
import { About } from './src/screens/About';
import { APP_VERSION } from './src/version';
import { ReadingSheet, FoodSheet, CheckinSheet, ReminderTimesSheet } from './src/components/EntrySheets';
import { Guard, installGlobalErrorLog, noteBoot } from './src/components/Guard';
import { READING_DEFS, parseReading, type ReadingKind } from './src/data/readings';
import { prayersFor } from './src/data/prayers';
import { QUIET_HOURS } from './src/alarm-time';
import type { SoundSection } from './src/data/sounds';
import type { Med, Choice, Reading } from './src/data/sample';
import {
  consumePendingAlarmActions,
  loadState,
  saveState,
  type EmergencyContact,
  type Follower,
  type Profile as ProfileType,
  type Role,
  type SavedState,
  type ScanEntry,
  type DoseEntry,
} from './src/store';
import {
  cancelMedTriggers,
  dismissAlarm,
  initialAlarm,
  listen,
  prepare,
  registerBackgroundHandler,
  scheduleCheckins,
  scheduleDrink,
  scheduleFood,
  playSoundPreview,
  scheduleMeds,
  schedulePrayers,
  snoozeAlarm,
  stopSoundPreview,
  startSiren,
  status,
  stopSiren,
  testAlarm,
} from './src/alarm';
import { claimInvite, createInvite, pushSnapshot, registerPatient, revokeToken, sharedFrom } from './src/cloud';
import { encryptSnapshot, newSnapshotKey } from './src/crypto';

installGlobalErrorLog();
noteBoot('module-loaded');

type ScreenName =
  | 'welcome' | 'name' | 'emergency' | 'home' | 'homeMin' | 'addMed' | 'report'
  | 'sos' | 'unwell' | 'alarm' | 'followers' | 'scans' | 'profile' | 'join' | 'following'
  | 'prayers' | 'about';

const TEST_MED: Med = {
  id: 'test-med',
  name: 'منبّه تجريبي',
  when: 'دلوقتي · لسه',
  taken: false,
  remaining: 1,
  perDose: 1,
  perDay: 1,
};

/** The scheduled time a recorded dose belongs to: the medicine's own time
 *  closest to the moment it was recorded, so the report can line a dose up
 *  with its slot. A medicine with no times falls back to the clock time. */
function doseSlot(med: Med, when: Date = new Date()): string {
  const times = (med.times ?? []).filter(Boolean);
  const hhmm = `${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}`;
  if (!times.length) return hhmm;
  const mins = when.getHours() * 60 + when.getMinutes();
  let best = times[0];
  let bestGap = Infinity;
  for (const t of times) {
    const [h, m] = t.split(':').map(Number);
    const gap = Math.abs(h * 60 + (m || 0) - mins);
    if (gap < bestGap) {
      bestGap = gap;
      best = t;
    }
  }
  return best;
}

function queryScreen(): ScreenName | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search).get('screen');
  const known: ScreenName[] = ['welcome', 'home', 'following', 'report', 'followers', 'scans'];
  return q && (known as string[]).includes(q) ? (q as ScreenName) : null;
}

function AppInner() {
  const [fontsLoaded, fontError] = useAppFonts();
  const [fontGaveUp, setFontGaveUp] = useState(false);
  useEffect(() => {
    if (fontsLoaded || fontError) return;
    const t = setTimeout(() => setFontGaveUp(true), 6000);
    return () => clearTimeout(t);
  }, [fontsLoaded, fontError]);
  const ready = fontsLoaded || !!fontError || fontGaveUp;

  const [screen, setScreen] = useState<ScreenName>('welcome');
  const [state, setState] = useState<SavedState | null>(null);
  const [alarmMed, setAlarmMed] = useState<Med | null>(null);
  const [alarmIsTest, setAlarmIsTest] = useState(false);
  const [readingKind, setReadingKind] = useState<ReadingKind | null>(null);
  const [foodKind, setFoodKind] = useState<{ kind: 'food' | 'drink'; slot?: string } | null>(null);
  const [nameMode, setNameMode] = useState<'setup' | 'change'>('setup');
  const [timesKind, setTimesKind] = useState<'food' | 'drink' | null>(null);
  const [sheet, setSheet] = useState<null | 'checkins'>(null);
  const [editMed, setEditMed] = useState<Med | null>(null);
  const [setup, setSetup] = useState(false);
  const [emergencyFrom, setEmergencyFrom] = useState<'home' | 'sos' | 'unwell' | 'setup'>('home');
  const [reportScope, setReportScope] = useState<ReportScope>('all');
  const [busy, setBusy] = useState(false);
  const setupShown = useRef(false);
  const stateRef = useRef<SavedState | null>(null);
  const openAlarmRef = useRef<((id: string | null, a: 'open' | 'taken' | 'skip' | 'snooze', t?: boolean) => void) | null>(null);
  const lastPush = useRef<string>('');

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  /* ---------------------------------------------------------------- boot */
  useEffect(() => {
    let alive = true;
    loadState().then((s) => {
      if (!alive) return;
      const today = new Date().toDateString();
      const meds = s.lastTakenDay === today ? s.meds : s.meds.map((m) => (m.taken ? { ...m, taken: false } : m));
      const next = { ...s, meds, lastTakenDay: today };
      setState(next);
      stateRef.current = next;
      setAlarmMed(next.meds.find((m) => !m.taken) ?? next.meds[0] ?? null);
      stopSiren();
      const q = queryScreen();
      if (q) setScreen(q);
      else if (next.role === 'follower') setScreen(next.link ? 'following' : 'join');
      else if (next.role === 'patient') setScreen(next.patientName ? 'home' : 'name');
      else setScreen('welcome');
      initialAlarm().then((e) => {
        if (e) openAlarmRef.current?.(e.medId, e.action, e.test);
      });
      consumePendingAlarmActions().then((list) => {
        for (const a of list) openAlarmRef.current?.(a.medId, a.action, a.test);
      });
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (state) saveState(state);
  }, [state]);

  /* ------------------------------------------------------- new day reset */
  useEffect(() => {
    const resetIfNewDay = () => {
      setState((prev) => {
        if (!prev) return prev;
        const today = new Date().toDateString();
        if (prev.lastTakenDay === today) return prev;
        return { ...prev, lastTakenDay: today, meds: prev.meds.map((m) => (m.taken ? { ...m, taken: false } : m)) };
      });
    };
    const sub = AppState.addEventListener('change', (n) => {
      if (n === 'active') resetIfNewDay();
    });
    return () => sub.remove();
  }, []);

  /* ---------------------------------------------------------- schedules */
  useEffect(() => {
    if (!state) return;
    prepare();
    if (state.role === 'follower') return;
    const sounds = state.prayers.sounds;
    scheduleMeds(state.meds, sounds.meds);
    scheduleCheckins(state.checkins);
    scheduleFood(state.foodTimes, sounds.food, QUIET_HOURS);
    scheduleDrink(state.drinkTimes, sounds.food, QUIET_HOURS);
    schedulePrayers(state.prayers, QUIET_HOURS);
  }, [state?.meds, state?.role, state?.checkins, state?.foodTimes, state?.drinkTimes, state?.prayers]);

  /* ------------------------------------------------- a check-in came due */
  useEffect(() => {
    if (!state || state.role === 'follower' || !state.checkins.enabled) return;
    const tick = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const due = stateRef.current?.checkins.times.some((t) => {
        const [h, m] = t.split(':').map(Number);
        const diff = now.getHours() * 60 + now.getMinutes() - (h * 60 + m);
        return diff >= 0 && diff < 30;
      });
      const answered = stateRef.current?.lastCheckAt && Date.parse(stateRef.current.lastCheckAt) > Date.now() - 30 * 60_000;
      setState((prev) => {
        if (!prev) return prev;
        if (due && !answered && !prev.checkinDueAt) return { ...prev, checkinDueAt: now.toISOString() };
        return prev;
      });
    };
    const timer = setInterval(tick, 30_000);
    tick();
    return () => clearInterval(timer);
  }, [state?.checkins.enabled, state?.checkins.times]);

  /* --------------------------- a prayer that arrives while the app is open */
  const lastPrayerSound = useRef<string>('');
  useEffect(() => {
    if (!state?.prayers.enabled || state.role === 'follower') return;
    const tick = () => {
      const p = stateRef.current?.prayers;
      if (!p) return;
      const now = new Date();
      const minutes = now.getHours() * 60 + now.getMinutes();
      const quiet = minutes >= 23 * 60 || minutes < 6 * 60;
      for (const prayer of prayersFor(p.kind, now, p.offsetMinutes)) {
        const gap = now.getTime() - prayer.at.getTime();
        if (gap < 0 || gap > 60_000) continue;
        const key = `${prayer.id}-${prayer.at.toDateString()}`;
        if (lastPrayerSound.current === key) continue;
        lastPrayerSound.current = key;
        const section: SoundSection = p.kind === 'christian' ? 'christian' : 'islamic';
        const custom = p.custom[section];
        // the built-in sounds ring through the notification itself; a file from
        // the phone has no notification channel, so it plays here
        if (custom && !quiet) playSoundPreview({ uri: custom.uri }, section);
      }
    };
    const timer = setInterval(tick, 30_000);
    tick();
    return () => clearInterval(timer);
  }, [state?.prayers, state?.role]);

  /* -------------------------------------------------------- push to cloud */
  const pushNow = useCallback(async (s: SavedState) => {
    if (!s.cloud || s.role !== 'patient') return;
    try {
      const blob = encryptSnapshot(s.cloud.snapshotKey, s.cloud.patientId, sharedFrom(s));
      if (blob === lastPush.current) return;
      lastPush.current = blob;
      await pushSnapshot(s.cloud.patientId, s.cloud.secret, blob);
    } catch {
      /* offline is not an error the person needs to see mid-screen */
    }
  }, []);

  useEffect(() => {
    if (!state?.cloud || state.role !== 'patient') return;
    const t = setTimeout(() => pushNow(state), 2500);
    return () => clearTimeout(t);
  }, [state, pushNow]);

  /** One row per recorded dose, so the report can show day by day what was
   *  taken and what was not. */
  const logDose = useCallback((med: Med, status: 'taken' | 'skipped', when: Date = new Date()) => {
    const entry: DoseEntry = {
      id: `d-${Date.now().toString(36)}`,
      medId: med.id,
      name: med.name,
      slot: doseSlot(med, when),
      at: when.toISOString(),
      status,
    };
    setState((prev) => (prev ? { ...prev, doses: [...prev.doses, entry].slice(-2000) } : prev));
  }, []);

  const takeMed = useCallback((med: Med) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            lastTakenDay: new Date().toDateString(),
            meds: prev.meds.map((x) => (x.id === med.id ? { ...x, taken: true, remaining: Math.max(0, x.remaining - x.perDose) } : x)),
          }
        : prev,
    );
    logDose(med, 'taken');
  }, [logDose]);

  /* ------------------------------------------------------------- alarms */
  const openAlarm = useCallback((medId: string | null, action: 'open' | 'taken' | 'skip' | 'snooze' = 'open', test = false) => {
    const s = stateRef.current;
    if (!s) return;
    const med = s.meds.find((x) => x.id === medId) ?? s.meds.find((x) => !x.taken) ?? null;
    if (action === 'taken') {
      dismissAlarm(med);
      if (test || !med) return;
      takeMed(med);
      return;
    }
    if (action === 'skip') {
      dismissAlarm(med);
      if (!test && med) logDose(med, 'skipped');
      return;
    }
    if (action === 'snooze') {
      if (med) snoozeAlarm(med, 10);
      return;
    }
    if (med) {
      setAlarmMed(med);
      setAlarmIsTest(test);
      setScreen('alarm');
    }
  }, [logDose, takeMed]);

  useEffect(() => {
    openAlarmRef.current = openAlarm;
    const off = listen((e) => openAlarm(e.medId, e.action, e.test));
    return off;
  }, [openAlarm]);

  /* ------------------------------------------ permissions, once, in Arabic */
  useEffect(() => {
    if (Platform.OS === 'web' || !state || setupShown.current) return;
    if (state.role === 'follower') return;
    if (!state.meds.length) return;
    if (screen !== 'home') return;
    status().then((p) => {
      if (!p.notifications) {
        setupShown.current = true;
        setSetup(true);
      }
    });
  }, [state, screen]);

  /* --------------------------------------------------------- back button */
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'alarm' || screen === 'sos' || setup) return true;
      if (screen === 'home' || screen === 'welcome' || screen === 'following') {
        if (screen === 'following' && stateRef.current?.role === 'patient') {
          setScreen('home');
          return true;
        }
        return false;
      }
      if (screen === 'join') {
        setScreen('welcome');
        return true;
      }
      if (screen === 'name') {
        setScreen('welcome');
        return true;
      }
      if (screen === 'about') {
        setScreen('prayers');
        return true;
      }
      setEditMed(null);
      setAlarmIsTest(false);
      setScreen('home');
      return true;
    });
    return () => sub.remove();
  }, [screen, setup]);

  /* ------------------------------------------------------------ actions */
  const chooseRole = useCallback((role: Role) => {
    setState((s) => (s ? { ...s, role } : s));
    setScreen('name');
  }, []);

  const saveName = useCallback(async (name: string, relation?: string, phone?: string) => {
    const role = stateRef.current?.role ?? 'patient';
    setState((s) => (s ? { ...s, patientName: name, relation, profile: { ...s.profile, phone: phone || s.profile.phone } } : s));
    if (nameMode === 'change') {
      // changing whose phone this is: save the new name and go back home,
      // without registering a second patient identity
      setNameMode('setup');
      setScreen('home');
      return;
    }
    if (role === 'follower') {
      setScreen('join');
      return;
    }
    // register the patient's own number once, so followers can be paired to it
    if (phone && !stateRef.current?.cloud) {
      try {
        const reg = await registerPatient(phone);
        setState((s) =>
          s ? { ...s, cloud: { patientId: reg.patientId, secret: reg.secret, salt: reg.salt, snapshotKey: newSnapshotKey() } } : s,
        );
      } catch {
        /* the app still works offline; pairing can be set up later */
      }
    }
    if (!stateRef.current?.emergency) {
      setEmergencyFrom('setup');
      setScreen('emergency');
      return;
    }
    setScreen('home');
  }, [nameMode]);

  const saveContact = useCallback((c: EmergencyContact) => {
    setState((s) => (s ? { ...s, emergency: c } : s));
    setScreen(emergencyFrom === 'setup' ? 'home' : emergencyFrom);
  }, [emergencyFrom]);

  const saveMed = useCallback((m: Med) => {
    setState((s) => {
      if (!s) return s;
      const exists = s.meds.some((x) => x.id === m.id);
      return { ...s, meds: exists ? s.meds.map((x) => (x.id === m.id ? m : x)) : [...s.meds, m] };
    });
    setEditMed(null);
    setScreen('home');
  }, []);

  const deleteMed = useCallback((m: Med) => {
    dismissAlarm(m);
    cancelMedTriggers(m.id);
    setState((s) => {
      if (!s) return s;
      const choices = { ...s.choices };
      delete choices[m.id];
      return { ...s, meds: s.meds.filter((x) => x.id !== m.id), choices };
    });
    setEditMed(null);
    setScreen('home');
  }, []);

  const addEvent = useCallback((kind: 'sos' | 'unwell') => {
    setState((s) =>
      s ? { ...s, events: [...s.events, { id: `${kind}-${Date.now().toString(36)}`, kind, at: new Date().toISOString() }].slice(-100) } : s,
    );
  }, []);

  const pressSos = useCallback(() => {
    addEvent('sos');
    startSiren();
    setScreen('sos');
  }, [addEvent]);

  const pressUnwell = useCallback(() => {
    addEvent('unwell');
    setState((prev) => (prev ? { ...prev, checkState: 'tired', lastCheckAt: new Date().toISOString() } : prev));
    setScreen('unwell');
  }, [addEvent]);

  const answerCheckin = useCallback((kind: 'ok' | 'tired') => {
    setState((prev) =>
      prev ? { ...prev, checkState: kind, lastCheckAt: new Date().toISOString(), checkinDueAt: undefined } : prev,
    );
  }, []);

  const saveReading = useCallback((draft: { kind: ReadingKind; value: string; photo?: string }) => {
    const def = READING_DEFS[draft.kind];
    const parsed = parseReading(draft.kind, draft.value);
    if (!parsed.ok) return;
    const entry: Reading = {
      id: `r-${Date.now().toString(36)}`,
      kind: draft.kind,
      label: def.label,
      value: parsed.value,
      unit: def.unit,
      at: new Date().toISOString(),
      photo: draft.photo,
    };
    setState((prev) =>
      prev
        ? {
            ...prev,
            readings: [...prev.readings, entry].slice(-200),
            // a fresh out-of-range reading starts blinking again
            alertsMuted: parsed.outOfRange ? prev.alertsMuted.filter((k) => k !== draft.kind) : prev.alertsMuted,
          }
        : prev,
    );
    setReadingKind(null);
  }, []);

  const saveFood = useCallback((f: { kind: 'food' | 'drink'; text: string; slot?: string }) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            food: [...prev.food, { id: `f-${Date.now().toString(36)}`, kind: f.kind, text: f.text, at: new Date().toISOString(), slot: f.slot }].slice(-200),
          }
        : prev,
    );
    setFoodKind(null);
  }, []);

  const addScan = useCallback((entry: Omit<ScanEntry, 'id' | 'at'>) => {
    setState((prev) => (prev ? { ...prev, scans: [...prev.scans, { ...entry, id: `s-${Date.now().toString(36)}`, at: new Date().toISOString() }].slice(-50) } : prev));
  }, []);

  const addFollower = useCallback((name: string, phone: string) => {
    const f: Follower = { id: `f-${Date.now().toString(36)}`, name, phone, invitedAt: new Date().toISOString() };
    setState((prev) => (prev ? { ...prev, followers: [...prev.followers, f].slice(0, 7) } : prev));
  }, []);

  /* The pairing identity is registered once, when the name is saved, and that
     failure was swallowed so the app could work offline. The result was a
     follower screen where «اعمل دعوة» did nothing at all and said nothing.
     Try once more here, and if it still fails, say so on the screen. */
  const ensureCloud = useCallback(async () => {
    const s = stateRef.current;
    if (!s) return undefined;
    if (s.cloud) return s.cloud;
    const phone = s.profile?.phone;
    if (!phone) return undefined;
    try {
      const reg = await registerPatient(phone);
      const cloud = { patientId: reg.patientId, secret: reg.secret, salt: reg.salt, snapshotKey: newSnapshotKey() };
      setState((prev) => (prev ? { ...prev, cloud } : prev));
      return cloud;
    } catch {
      return undefined;
    }
  }, []);

  const [inviteError, setInviteError] = useState('');

  const inviteFollower = useCallback(async (id: string) => {
    setInviteError('');
    setBusy(true);
    try {
      const cloud = await ensureCloud();
      if (!cloud) {
        setInviteError('مش قادرين نوصل بالسيرفر. اتأكد من النت وجرّب تاني.');
        return;
      }
      const inv = await createInvite(cloud.patientId, cloud.secret);
      setState((prev) =>
        prev
          ? {
              ...prev,
              followers: prev.followers.map((f) =>
                f.id === id ? { ...f, code: inv.code, token: inv.token, keyAtInvite: prev.cloud?.snapshotKey, needsNewLink: false } : f,
              ),
            }
          : prev,
      );
    } catch {
      setInviteError('السيرفر ما ردّش. جرّب تاني بعد شوية.');
    } finally {
      setBusy(false);
    }
  }, [ensureCloud]);

  const removeFollower = useCallback(async (id: string) => {
    const s = stateRef.current;
    if (!s) return;
    const gone = s.followers.find((f) => f.id === id);
    if (s.cloud && gone?.token) {
      try {
        await revokeToken(s.cloud.patientId, s.cloud.secret, gone.token);
      } catch {}
    }
    // a removed follower must not be able to read anything from now on:
    // the snapshot key rotates, the snapshot is re-encrypted, and everyone
    // still on the list is marked to receive a fresh link
    const newKey = newSnapshotKey();
    const next: SavedState = {
      ...s,
      followers: s.followers.filter((f) => f.id !== id).map((f) => ({ ...f, code: undefined, token: f.token, needsNewLink: true })),
      cloud: s.cloud ? { ...s.cloud, snapshotKey: newKey } : s.cloud,
    };
    setState(next);
    if (next.cloud) {
      try {
        const blob = encryptSnapshot(newKey, next.cloud.patientId, sharedFrom(next));
        await pushSnapshot(next.cloud.patientId, next.cloud.secret, blob);
      } catch {}
    }
  }, []);

  const resendAll = useCallback(async () => {
    const s = stateRef.current;
    if (!s?.cloud) return;
    setBusy(true);
    for (const f of s.followers.filter((x) => x.needsNewLink)) {
      await inviteFollower(f.id);
    }
    setBusy(false);
  }, [inviteFollower]);

  const joinPatient = useCallback(async (code: string, key: string): Promise<string | null> => {
    try {
      const claimed = await claimInvite(code);
      setState((prev) => (prev ? { ...prev, link: { patientId: claimed.patientId, token: claimed.token, key } } : prev));
      setScreen('following');
      return null;
    } catch (e: any) {
      const msg = String(e?.message || '');
      if (msg.includes('already_used')) return 'الدعوة دي اتستخدمت قبل كده. اطلب من المريض دعوة جديدة.';
      if (msg.includes('not_found')) return 'الكود مش موجود. اتأكد إنك نسخت الرسالة كلها.';
      return 'مش قادرين نوصل للسيرفر دلوقتي. جرّب تاني.';
    }
  }, []);

  if (!ready || !state) return <View style={s.loading} />;

  const { meds, choices, emergency, profile } = state;

  return (
    <View style={s.root}>
      {screen === 'welcome' && <Welcome onPatient={() => chooseRole('patient')} onFollower={() => chooseRole('follower')} />}

      {screen === 'name' && (
        <NameScreen
          role={state.role ?? 'patient'}
          mode={nameMode}
          initialName={state.patientName}
          initialRelation={state.relation}
          initialPhone={profile.phone}
          onSave={saveName}
          onBack={() => { setNameMode('setup'); setScreen(nameMode === 'change' ? 'home' : 'welcome'); }}
        />
      )}

      {screen === 'emergency' && (
        <Emergency
          initial={emergency}
          setup={emergencyFrom === 'setup'}
          ownPhone={profile.phone}
          onSave={saveContact}
          onSkip={emergencyFrom === 'setup' ? () => setScreen('home') : undefined}
          onClear={() => {
            setState((prev) => {
              if (!prev) return prev;
              const next = { ...prev };
              delete next.emergency;
              return next;
            });
            setScreen('home');
          }}
          onBack={() => setScreen(emergencyFrom === 'home' ? 'home' : emergencyFrom)}
        />
      )}

      {(screen === 'home' || screen === 'homeMin') && (
        <PatientHome
          variant={screen === 'homeMin' ? 'min' : 'full'}
          meds={meds}
          choices={choices}
          onChoice={(id, c) => setState((prev) => (prev ? { ...prev, choices: { ...prev.choices, [id]: c } } : prev))}
          onReport={(scope) => { setReportScope(scope); setScreen('report'); }}
          onFollowers={() => setScreen('followers')}
          readings={state.readings}
          mutedAlerts={state.alertsMuted}
          onOpenReading={(kind) => setReadingKind(kind)}
          onStopAlert={(kind) => setState((prev) => (prev && !prev.alertsMuted.includes(kind) ? { ...prev, alertsMuted: [...prev.alertsMuted, kind] } : prev))}
          onAddFood={(kind) => setFoodKind({ kind })}
          onEditTimes={(kind) => setTimesKind(kind)}
          onRecordMeal={(kind, slot) => setFoodKind({ kind, slot })}
          food={state.food}
          foodTimes={state.foodTimes}
          drinkTimes={state.drinkTimes}
          checkins={state.checkins}
          checkinDue={state.checkinDueAt}
          onAnswerCheckin={answerCheckin}
          checkState={state.checkState}
          lastCheckAt={state.lastCheckAt}
          patientName={state.patientName}
          contactName={emergency?.name}
          onSos={pressSos}
          onUnwell={pressUnwell}
          onEditContact={() => { setEmergencyFrom('home'); setScreen('emergency'); }}
          onTestAlarm={() => {
            if (Platform.OS === 'web') {
              setAlarmMed(meds[0] ?? TEST_MED);
              setAlarmIsTest(true);
              setScreen('alarm');
              return;
            }
            setSetup(true);
          }}
          onMedTaken={takeMed}
          onMedEdit={(m) => { setEditMed(m); setScreen('addMed'); }}
          onAddMed={() => { setEditMed(null); setScreen('addMed'); }}
          onEditCheckins={() => setSheet('checkins')}
          onScans={() => setScreen('scans')}
          onProfile={() => setScreen('profile')}
          onChangePerson={() => { setNameMode('change'); setScreen('name'); }}
          onPrayers={() => setScreen('prayers')}
          prayers={state.prayers}
          gapMinutes={state.gapMinutes}
        />
      )}

      {screen === 'addMed' && (
        <AddMed
          existing={meds}
          initial={editMed}
          onBack={() => { setEditMed(null); setScreen('home'); }}
          onSave={saveMed}
          onDelete={deleteMed}
        />
      )}

      {screen === 'report' && (
        <Report
          scope={reportScope}
          onBack={() => setScreen('home')}
          patientName={state.patientName ?? ''}
          profile={profile}
          meds={meds}
          choices={choices}
          readings={state.readings}
          events={state.events}
          food={state.food}
          doses={state.doses}
          checkins={state.checkins}
          scans={state.scans}
          onNameChange={(v) => setState((prev) => (prev ? { ...prev, patientName: v } : prev))}
        />
      )}

      {screen === 'followers' && (
        <Followers
          followers={state.followers}
          snapshotKey={state.cloud?.snapshotKey || ''}
          busy={busy}
          inviteError={inviteError}
          onBack={() => setScreen('home')}
          onAdd={addFollower}
          onInvite={inviteFollower}
          onRemove={removeFollower}
          onResend={resendAll}
        />
      )}

      {screen === 'scans' && (
        <Scans
          scans={state.scans}
          onBack={() => setScreen('home')}
          onAdd={addScan}
          onDelete={(id) => setState((prev) => (prev ? { ...prev, scans: prev.scans.filter((x) => x.id !== id) } : prev))}
        />
      )}

      {screen === 'profile' && (
        <Profile
          profile={profile}
          patientName={state.patientName}
          onBack={() => setScreen('home')}
          onSave={(p: ProfileType) => { setState((prev) => (prev ? { ...prev, profile: p } : prev)); setScreen('home'); }}
        />
      )}

      {screen === 'prayers' && (
        <Prayers
          settings={state.prayers}
          quiet={QUIET_HOURS}
          onBack={() => setScreen('home')}
          onChange={(next) => setState((prev) => (prev ? { ...prev, prayers: next } : prev))}
          onAbout={() => setScreen('about')}
          onPreview={(source, section) => { playSoundPreview(source, section); }}
        />
      )}

      {screen === 'about' && <About version={APP_VERSION} onBack={() => setScreen('prayers')} />}

      {screen === 'join' && <Join onBack={() => setScreen('welcome')} onJoin={joinPatient} />}

      {screen === 'following' && state.link && (
        <FollowerView
          link={state.link}
          onBack={() => setScreen(state.role === 'patient' ? 'home' : 'welcome')}
          onUnlink={() => {
            setState((prev) => {
              if (!prev) return prev;
              const next = { ...prev };
              delete next.link;
              return next;
            });
            setScreen('join');
          }}
        />
      )}

      {(screen === 'sos' || screen === 'unwell') && (
        <Sos
          mode={screen === 'sos' ? 'sos' : 'unwell'}
          followers={state.followers}
          contactName={emergency?.name}
          onAddContact={() => { setEmergencyFrom(screen === 'sos' ? 'sos' : 'unwell'); setScreen('emergency'); }}
          onCall={() => {
            setState((prev) => {
              if (!prev || prev.events.length === 0) return prev;
              const events = [...prev.events];
              const last = events[events.length - 1];
              if (last.calledAt) return prev;
              events[events.length - 1] = { ...last, calledAt: new Date().toISOString() };
              return { ...prev, events };
            });
          }}
          onStopSiren={() => { stopSiren(); setScreen('home'); }}
          onStartSiren={() => { startSiren(); setScreen('sos'); }}
          onDone={() => setScreen('home')}
        />
      )}

      {screen === 'alarm' && alarmMed && (
        <MedAlarm
          med={alarmMed}
          remaining={alarmMed.remaining}
          onTaken={() => {
            dismissAlarm(alarmMed);
            if (!alarmIsTest) takeMed(alarmMed);
            setAlarmIsTest(false);
            setScreen('home');
          }}
          onSkipped={() => {
            dismissAlarm(alarmMed);
            if (!alarmIsTest) logDose(alarmMed, 'skipped');
            setAlarmIsTest(false);
            setScreen('home');
          }}
          onSnooze={() => { snoozeAlarm(alarmMed, 10); setAlarmIsTest(false); setScreen('home'); }}
        />
      )}

      {(setup || (Platform.OS === 'web' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('screen') === 'setup')) && (
        <AlarmSetup
          med={alarmMed ?? meds[0] ?? TEST_MED}
          onClose={() => setSetup(false)}
          onTest={() => {
            const m = meds[0] ?? TEST_MED;
            if (Platform.OS === 'web') {
              setSetup(false);
              setAlarmMed(m);
              setAlarmIsTest(true);
              setScreen('alarm');
              return;
            }
            testAlarm(m);
          }}
        />
      )}

      <CheckinSheet
        visible={sheet === 'checkins'}
        onClose={() => setSheet(null)}
        onSave={(c) => {
          setState((prev) => (prev ? { ...prev, checkins: c } : prev));
          setSheet(null);
          if (Platform.OS !== 'web') scheduleCheckins(c).catch(() => {});
        }}
        initial={state.checkins}
      />

      <ReminderTimesSheet
        visible={timesKind !== null}
        title={timesKind === 'drink' ? 'مواعيد الشرب' : 'مواعيد الأكل'}
        counts={[3, 4]}
        times={timesKind === 'drink' ? state.drinkTimes : state.foodTimes}
        onClose={() => setTimesKind(null)}
        onSave={(list) => {
          const kind = timesKind;
          setState((prev) =>
            prev ? { ...prev, ...(kind === 'drink' ? { drinkTimes: list } : { foodTimes: list }) } : prev,
          );
          setTimesKind(null);
          if (Platform.OS !== 'web') {
            (kind === 'drink' ? scheduleDrink(list) : scheduleFood(list)).catch(() => {});
          }
        }}
      />

      <ReadingSheet
        visible={readingKind !== null}
        initialKind={readingKind ?? 'pressure'}
        onClose={() => setReadingKind(null)}
        onSave={saveReading}
      />

      <FoodSheet
        visible={foodKind !== null}
        initialKind={foodKind?.kind ?? 'food'}
        slot={foodKind?.slot}
        onClose={() => setFoodKind(null)}
        onSave={saveFood}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  loading: { flex: 1, backgroundColor: C.bg },
});

export default function App() {
  return (
    <Guard>
      <AppInner />
    </Guard>
  );
}
