// Web shim: the phone alarm module does not exist in the browser demo.
// It keeps an in-memory stand-in for the native scheduler so the preview can be
// inspected, and it mirrors its state into #__anakois_probe for automated checks.
const g: any = typeof window !== 'undefined' ? window : {};

const triggers = new Map<string, any>();
const displayed = new Map<string, any>();
const log: string[] = [];

function probe() {
  const state = {
    triggers: Array.from(triggers.keys()),
    displayed: Array.from(displayed.keys()),
    cancelled: log.slice(-20),
  };
  g.__anakois = state;
  try {
    let el = document.getElementById('__anakois_probe');
    if (!el) {
      el = document.createElement('div');
      el.id = '__anakois_probe';
      el.style.display = 'none';
      document.body.appendChild(el);
    }
    el.textContent = JSON.stringify(state);
  } catch {}
}

const noop = async () => {};

export default {
  createChannel: noop,
  displayNotification: async (n: any) => {
    if (n?.id) displayed.set(n.id, n);
    probe();
  },
  cancelNotification: async (id: string) => {
    displayed.delete(id);
    log.push(`cancel:${id}`);
    probe();
  },
  cancelTriggerNotifications: async (ids?: string[]) => {
    for (const id of ids ?? []) triggers.delete(id);
    probe();
  },
  createTriggerNotification: async (n: any) => {
    if (n?.id) triggers.set(n.id, { id: n.id, notification: n });
    probe();
  },
  cancelTriggerNotification: async (id: string) => {
    triggers.delete(id);
    log.push(`cancelTrigger:${id}`);
    probe();
  },
  getTriggerNotifications: async () => Array.from(triggers.values()),
  getDisplayedNotifications: async () => Array.from(displayed.values()).map((n) => ({ id: n.id, notification: n })),
  getNotificationSettings: async () => ({ authorizationStatus: 0, android: { alarm: 0 } }),
  isBatteryOptimizationEnabled: async () => false,
  requestPermission: async () => ({ authorizationStatus: 0 }),
  openAlarmPermissionSettings: noop,
  openBatteryOptimizationSettings: noop,
  getInitialNotification: async () => null,
  onForegroundEvent: () => () => {},
  onBackgroundEvent: noop,
};
export const AndroidImportance = { HIGH: 4 };
export const AndroidVisibility = { PUBLIC: 1 };
export const AndroidCategory = { ALARM: 'alarm' };
export const AndroidAudioUsage = { ALARM: 4 };
export const AndroidAudioContentType = { SONIFICATION: 4 };
export const AuthorizationStatus = { AUTHORIZED: 1, DENIED: 0 };
export const AndroidNotificationSetting = { ENABLED: 1, DISABLED: 0 };
export const TriggerType = { TIMESTAMP: 0 };
export const RepeatFrequency = { DAILY: 2 };
export const EventType = { PRESS: 1, ACTION_PRESS: 3 };
