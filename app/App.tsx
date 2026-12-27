import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Platform, StyleSheet, BackHandler, Modal, Text, Pressable, AppState } from 'react-native';
import { useAppFonts } from './src/fonts';
import { C, FONT } from './src/theme';
import { Welcome } from './src/screens/Welcome';
import { PatientHome } from './src/screens/PatientHome';
import { Follower } from './src/screens/Follower';
import { Report } from './src/screens/Report';
import { MedAlarm } from './src/screens/MedAlarm';
import { AlarmSetup } from './src/components/AlarmSetup';
import { AddMed } from './src/screens/AddMed';
import { Emergency } from './src/screens/Emergency';
import { NameScreen } from './src/screens/Name';
import { Sos } from './src/screens/Sos';
import { ReadingSheet, FoodSheet, CheckinSheet } from './src/components/EntrySheets';
import { Guard, installGlobalErrorLog, noteBoot, readLastError } from './src/components/Guard';
import type { Med, Choice } from './src/data/sample';
import {
  consumePendingAlarmActions,
  loadState,
  saveState,
  type EmergencyContact,
  type Role,
  type SavedState,
} from './src/store';
import {
  cancelMedTriggers,
  dismissAlarm,
  initialAlarm,
  listen,
  prepare,
  registerBackgroundHandler,
  scheduleMeds,
  snoozeAlarm,
  startSiren,
  status,
  stopSiren,
  testAlarm,
  scheduleCheckins,
} from './src/alarm';

installGlobalErrorLog();
noteBoot('module-loaded');
// 1.4.4 bisect: the background handler is off together with the rest of Notifee.
noteBoot('notifee-disabled');

/** Used only to show or ring a test alarm when the list is still empty. Never saved. */
const TEST_MED: Med = {
  id: 'test-med',
  name: 'منبّه تجريبي',
  when: 'دلوقتي · لسه',
  taken: false,
  remaining: 1,
  perDose: 1,
  perDay: 1,
};

type ScreenName = 'welcome' | 'home' | 'homeMin' | 'follower' | 'report' | 'alarm' | 'addMed' | 'emergency' | 'sos' | 'unwell' | 'name';

/** Web preview can open any screen directly: ?screen=welcome|home|min|follower|report|alarm|setup */
function queryScreen(): ScreenName | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search).get('screen');
  if (q === 'min') return 'homeMin';
  const known: ScreenName[] = ['welcome', 'home', 'follower', 'report', 'alarm', 'homeMin'];
  if (q && (known as string[]).includes(q)) return q as ScreenName;
  return null;
}

function AppInner() {
  // A font that fails to load must never leave the app on a blank screen: the
  // hook returns its error, and the app carries on with the system font.
  const [fontsLoaded, fontError] = useAppFonts();
  const [fontGaveUp, setFontGaveUp] = useState(false);
  useEffect(() => {
    if (fontsLoaded || fontError) return;
    // last resort: a font that never resolves must not hold the app forever
    const t = setTimeout(() => setFontGaveUp(true), 6000);
    return () => clearTimeout(t);
  }, [fontsLoaded, fontError]);
  const ready = fontsLoaded || !!fontError || fontGaveUp;
  const [screen, setScreen] = useState<ScreenName>(() => queryScreen() ?? 'welcome');
  /** null until the saved data is read back from the phone */
  const [state, setState] = useState<SavedState | null>(null);
  const [alarmMed, setAlarmMed] = useState<Med | null>(null);
  /** true when the alarm screen was opened by a test alarm: it must never touch a real pill count */
  const [alarmIsTest, setAlarmIsTest] = useState(false);
  /** which quick-entry sheet is open: a reading, or food and drink */
  const [sheet, setSheet] = useState<null | 'reading' | 'food' | 'checkins'>(null);
  const [editMed, setEditMed] = useState<Med | null>(null);
  const [setup, setSetup] = useState(false);
  /** «الحقوني» or «أنا تعبان» pressed with no emergency number saved */
  const [askContact, setAskContact] = useState<null | 'sos' | 'unwell'>(null);
  /** web preview only: ?screen=setup renders the permission sheet for a screenshot */
  const [webSetup] = useState(
    () =>
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('screen') === 'setup',
  );
  const setupShown = useRef(false);
  const stateRef = useRef<SavedState | null>(null);
  const openAlarmRef = useRef<((id: string | null, a: 'open' | 'taken' | 'skip' | 'snooze', t?: boolean) => void) | null>(null);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // 1. read saved data on start; nothing is shown before it is back, so no reset-looking flash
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
      // a siren left over from a killed app must not ring forever
      stopSiren();
      // where to land: the role the person chose last time, unless a web preview asked for a screen
      if (!queryScreen()) {
        if (next.role && !next.patientName) setScreen('name');
        else setScreen(next.role === 'follower' ? 'follower' : next.role === 'patient' ? 'home' : 'welcome');
      }
      // the notification that launched the app is only read once the saved data is in place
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

  // 2. every change is written back to the phone
  useEffect(() => {
    if (state) saveState(state);
  }, [state]);

  // 2b. an app left open overnight must not show yesterday's doses as taken
  useEffect(() => {
    const resetIfNewDay = () => {
      setState((prev) => {
        if (!prev) return prev;
        const today = new Date().toDateString();
        if (prev.lastTakenDay === today) return prev;
        return {
          ...prev,
          lastTakenDay: today,
          meds: prev.meds.map((m) => (m.taken ? { ...m, taken: false } : m)),
        };
      });
    };
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') resetIfNewDay();
    });
    return () => sub.remove();
  }, []);

  // 3. the system alarm schedule follows the user's own medicine list.
  //    Nothing is scheduled for a list that is empty, and nothing at all on the follower side.
  useEffect(() => {
    if (!state) return;
    prepare();
    if (state.role === 'follower') {
      scheduleMeds([]);
      return;
    }
    scheduleMeds(state.meds);
  }, [state?.meds, state?.role]);

  // 4. the alarm was tapped, or it launched the app from a cold start
  const openAlarm = useCallback((medId: string | null, action: 'open' | 'taken' | 'skip' | 'snooze' = 'open', test = false) => {
    const s = stateRef.current;
    if (!s) return;
    const med = s.meds.find((x) => x.id === medId) ?? s.meds.find((x) => !x.taken) ?? null;
    if (action === 'taken') {
      dismissAlarm(med);
      if (test || !med) return;
      setState((prev) =>
        prev
          ? {
              ...prev,
              lastTakenDay: new Date().toDateString(),
              meds: prev.meds.map((x) =>
                x.id === med.id ? { ...x, taken: true, remaining: Math.max(0, x.remaining - x.perDose) } : x,
              ),
            }
          : prev,
      );
      return;
    }
    if (action === 'skip') {
      dismissAlarm(med);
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
  }, []);

  useEffect(() => {
    openAlarmRef.current = openAlarm;
    const off = listen((e) => openAlarm(e.medId, e.action, e.test));
    return off;
  }, [openAlarm]);

  // 5. first time on the phone: explain the three permissions in Arabic, once.
  //    The follower side never needs them: it schedules nothing.
  useEffect(() => {
    if (Platform.OS === 'web' || !state || setupShown.current) return;
    if (state.role === 'follower') return;
    if (screen !== 'home' && screen !== 'homeMin') return;
    status().then((p) => {
      if (!(p.notifications && p.exactAlarm && !p.batteryOptimised)) {
        setupShown.current = true;
        setSetup(true);
      }
    });
  }, [state, screen]);

  // 6. the back button goes back one screen, and only leaves the app from home or welcome
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      // the alarm, the ringing siren and the permission sheet are never dismissed with back
      if (screen === 'alarm' || screen === 'sos' || setup) return true;
      // home (patient or follower) and welcome are the two places where back leaves the app
      if (screen === 'home' || screen === 'homeMin' || screen === 'welcome') return false;
      // the follower screen is the follower's home, but a patient opened it from theirs
      if (screen === 'follower') {
        if (stateRef.current?.role === 'follower') return false;
        setScreen('home');
        return true;
      }
      if (screen === 'name') {
        setScreen('welcome');
        return true;
      }
      // every other screen is one step away from home
      setEditMed(null);
      setAlarmIsTest(false);
      setScreen('home');
      return true;
    });
    return () => sub.remove();
  }, [screen, setup]);

  const choose = useCallback((medId: string, c: Choice) => {
    setState((s) => (s ? { ...s, choices: { ...s.choices, [medId]: c } } : s));
  }, []);

  const chooseRole = useCallback((role: Role) => {
    setState((s) => (s ? { ...s, role } : s));
    setScreen('name');
  }, []);

  const saveName = useCallback((name: string, relation?: string) => {
    setState((s) => (s ? { ...s, patientName: name, relation } : s));
    setScreen((state?.role ?? 'patient') === 'follower' ? 'follower' : 'home');
  }, [state?.role]);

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
    // stop its reminders first, then take it out of the list and out of the report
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
      s
        ? {
            ...s,
            events: [...s.events, { id: `${kind}-${Date.now().toString(36)}`, kind, at: new Date().toISOString() }].slice(-100),
          }
        : s,
    );
  }, []);

  const markCalled = useCallback(() => {
    setState((s) => {
      if (!s || s.events.length === 0) return s;
      const events = [...s.events];
      const last = events[events.length - 1];
      if (last.calledAt) return s;
      events[events.length - 1] = { ...last, calledAt: new Date().toISOString() };
      return { ...s, events };
    });
  }, []);

  const saveContact = useCallback((c: EmergencyContact) => {
    setState((s) => (s ? { ...s, emergency: c } : s));
    setAskContact(null);
    setScreen('home');
  }, []);

  const pressSos = useCallback(() => {
    if (!stateRef.current?.emergency) {
      setAskContact('sos');
      return;
    }
    addEvent('sos');
    startSiren();
    setScreen('sos');
  }, [addEvent]);

  const pressUnwell = useCallback(() => {
    if (!stateRef.current?.emergency) {
      setAskContact('unwell');
      return;
    }
    addEvent('unwell');
    setState((prev) => (prev ? { ...prev, checkState: 'tired', lastCheckAt: new Date().toISOString() } : prev));
    setScreen('unwell');
  }, [addEvent]);

  if (!ready || !state) return <View style={s.loading} />;

  const { meds, choices, emergency } = state;

  const snooze = (m: Med | null) => {
    if (m) snoozeAlarm(m, 10);
    setScreen('home');
  };

  const takeDose = (m: Med | null) => {
    if (m) {
      dismissAlarm(m);
      if (alarmIsTest) {
        // a test alarm must never change the real box
        setAlarmIsTest(false);
        setScreen('home');
        return;
      }
      setState((s) =>
        s
          ? {
              ...s,
              lastTakenDay: new Date().toDateString(),
              meds: s.meds.map((x) =>
                x.id === m.id ? { ...x, taken: true, remaining: Math.max(0, x.remaining - x.perDose) } : x,
              ),
            }
          : s,
      );
    }
    setScreen('home');
  };

  const saveReading = (r: { label: string; value: string; unit?: string; at: string; icon: any; color: string }) => {
    setState((prev) => (prev ? { ...prev, readings: [...prev.readings, r].slice(-100) } : prev));
    setSheet(null);
  };

  const saveCheckins = (c: { enabled: boolean; times: string[]; quietStart: string; quietEnd: string }) => {
    setState((prev) => (prev ? { ...prev, checkins: c } : prev));
    setSheet(null);
    // the phone schedules these itself; the browser cannot
    if (Platform.OS !== 'web') scheduleCheckins(c).catch(() => {});
  };

  const setGap = (n: number) => setState((prev) => (prev ? { ...prev, gapMinutes: n } : prev));

  const saveFood = (f: { id: string; kind: 'food' | 'drink'; text: string; at: string }) => {
    setState((prev) => (prev ? { ...prev, food: [...prev.food, f].slice(-100) } : prev));
    setSheet(null);
  };

  const homeProps = {
    variant: 'full' as const,
    meds,
    choices,
    onChoice: choose,
    onReport: () => setScreen('report'),
    onFollower: () => setScreen('follower'),
    readings: state.readings,
    food: state.food,
    onAddReading: () => setSheet('reading'),
    onAddFood: () => setSheet('food'),
    checkins: state.checkins,
    gapMinutes: state.gapMinutes,
    onEditCheckins: () => setSheet('checkins'),
    checkState: state.checkState,
    lastCheckAt: state.lastCheckAt,
    patientName: state.patientName,
    contactName: emergency?.name,
    onSos: pressSos,
    onUnwell: pressUnwell,
    onEditContact: () => setScreen('emergency'),
    onTestAlarm: () => {
      // the browser has no scheduler and no permissions to grant: show the screen itself
      if (Platform.OS === 'web') {
        setAlarmMed(meds[0] ?? TEST_MED);
        setAlarmIsTest(true);
        setScreen('alarm');
        return;
      }
      setSetup(true);
    },
    onCheckIn: (kind: 'ok' | 'tired') => {
      setState((prev) => (prev ? { ...prev, checkState: kind, lastCheckAt: new Date().toISOString() } : prev));
    },
  };

  return (
    <View style={s.root}>
      {screen === 'welcome' && <Welcome onPatient={() => chooseRole('patient')} onFollower={() => chooseRole('follower')} />}
      {screen === 'home' && (
        <PatientHome
          {...homeProps}
          onMedPress={(m) => {
            setEditMed(m);
            setScreen('addMed');
          }}
          onAddMed={() => {
            setEditMed(null);
            setScreen('addMed');
          }}
        />
      )}
      {screen === 'homeMin' && <PatientHome {...homeProps} variant="min" />}
      {screen === 'addMed' && (
        <AddMed
          existing={meds}
          initial={editMed}
          onBack={() => {
            setEditMed(null);
            setScreen('home');
          }}
          onSave={saveMed}
          onDelete={deleteMed}
        />
      )}
      {screen === 'follower' && (
        <Follower
          onBack={() => setScreen(state.role === 'patient' ? 'home' : 'welcome')}
          patientName={state.patientName ?? ''}
          relation={state.relation}
          meds={meds}
          choices={choices}
          readings={state.readings}
          events={state.events}
          checkState={state.checkState}
          lastCheckAt={state.lastCheckAt}
        />
      )}
      {screen === 'name' && (
        <NameScreen
          role={state.role ?? 'patient'}
          initialName={state.patientName}
          initialRelation={state.relation}
          onSave={saveName}
          onBack={() => setScreen('welcome')}
        />
      )}
      {screen === 'report' && (
        <Report
          onBack={() => setScreen('home')}
          meds={meds}
          choices={choices}
          readings={state.readings}
          events={state.events}
          patientName={state.patientName ?? ''}
          onNameChange={(v) => setState((prev) => (prev ? { ...prev, patientName: v } : prev))}
        />
      )}
      {screen === 'emergency' && (
        <Emergency
          initial={emergency}
          onSave={saveContact}
          onClear={() => {
            setState((prev) => {
              if (!prev) return prev;
              const next = { ...prev };
              delete next.emergency;
              return next;
            });
            setScreen('home');
          }}
          onBack={() => setScreen('home')}
        />
      )}
      {(screen === 'sos' || screen === 'unwell') && emergency && (
        <Sos
          mode={screen === 'sos' ? 'sos' : 'unwell'}
          contact={emergency}
          onCall={markCalled}
          onStopSiren={() => {
            stopSiren();
            setScreen('home');
          }}
          onStartSiren={() => {
            startSiren();
            setScreen('sos');
          }}
          onDone={() => setScreen('home')}
        />
      )}
      {screen === 'alarm' && alarmMed && (
        <MedAlarm
          med={alarmMed}
          remaining={alarmMed.remaining}
          onTaken={() => takeDose(alarmMed)}
          onSkipped={() => {
            dismissAlarm(alarmMed);
            setAlarmIsTest(false);
            setScreen('home');
          }}
          onSnooze={() => {
            setAlarmIsTest(false);
            snooze(alarmMed);
          }}
        />
      )}
      {(setup || webSetup) && (
        <AlarmSetup
          med={alarmMed ?? meds[0] ?? TEST_MED}
          onClose={() => setSetup(false)}
          onTest={() => {
            const m = meds[0] ?? TEST_MED;
            if (Platform.OS === 'web') {
              // the browser has no scheduler: show the screen the phone would show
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
        onSave={saveCheckins}
        initial={state.checkins}
        gapMinutes={state.gapMinutes}
        onGapChange={setGap}
      />
      <ReadingSheet visible={sheet === 'reading'} onClose={() => setSheet(null)} onSave={saveReading} />
      <FoodSheet visible={sheet === 'food'} onClose={() => setSheet(null)} onSave={saveFood} />

      {askContact ? (
        <Modal transparent visible animationType="fade" onRequestClose={() => setAskContact(null)}>
          <View style={s.overlay}>
            <View style={s.sheet}>
              <Text style={s.sheetTitle}>محتاج رقم حد تطمنه الأول</Text>
              <Text style={s.sheetBody}>
                {askContact === 'sos'
                  ? 'عشان «الحقوني» تفتحلك مكالمة، لازم يكون فيه رقم متسجل. سجّل رقم حد قريب منك.'
                  : 'عشان «أنا تعبان» تفتحلك مكالمة، لازم يكون فيه رقم متسجل. سجّل رقم حد قريب منك.'}
              </Text>
              <Pressable
                style={s.sheetPrimary}
                onPress={() => {
                  setAskContact(null);
                  setScreen('emergency');
                }}
              >
                <Text style={s.sheetPrimaryText}>سجّل رقم الطوارئ</Text>
              </Pressable>
              <Pressable style={s.sheetGhost} onPress={() => setAskContact(null)}>
                <Text style={s.sheetGhostText}>مش دلوقتي</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  loading: { flex: 1, backgroundColor: C.bg },
  overlay: { flex: 1, backgroundColor: 'rgba(22,35,44,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 28 },
  sheetTitle: { fontFamily: FONT, fontSize: 22, fontWeight: '800', color: C.text, textAlign: 'right' },
  sheetBody: { fontFamily: FONT, fontSize: 15, color: C.sub, textAlign: 'right', marginTop: 8, lineHeight: 24 },
  sheetPrimary: { marginTop: 18, height: 56, borderRadius: 16, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  sheetPrimaryText: { fontFamily: FONT, fontSize: 18, fontWeight: '800', color: '#fff' },
  sheetGhost: { marginTop: 8, height: 48, alignItems: 'center', justifyContent: 'center' },
  sheetGhostText: { fontFamily: FONT, fontSize: 15, fontWeight: '700', color: C.sub },
});

/** The app always renders inside the guard, so a launch error names itself instead of a white screen. */
export default function App() {
  return (
    <Guard>
      <AppInner />
    </Guard>
  );
}
