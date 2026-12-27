// Web shim: localStorage stands in for the phone's AsyncStorage.
const store: Record<string, string> = {};
export default {
  async getItem(k: string) {
    return store[k] ?? (typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null);
  },
  async setItem(k: string, v: string) {
    store[k] = v;
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
  async removeItem(k: string) {
    delete store[k];
    try {
      localStorage.removeItem(k);
    } catch {}
  },
};
