import type { Account, CloudClient, RemoteSnapshot } from './types';
import type { SavedState } from '../store';

/**
 * Local stand-in for the real backend: same interface, no network.
 * Used by the web demo and by any build where the Firebase config is missing,
 * so the account screens can be exercised without a server.
 */
const KEY = 'anakois:mock-cloud';

type Box = { account: Account | null; snapshot: RemoteSnapshot | null };

function read(): Box {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (raw) return JSON.parse(raw) as Box;
  } catch {}
  return { account: null, snapshot: null };
}

function write(box: Box) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(box));
  } catch {}
}

function assertDevOrDemo() {
  // the fixed 123456 code exists only for the web demo / development builds
  if (!(typeof __DEV__ !== 'undefined' && __DEV__)) throw new Error('mock_disabled');
}

let pendingPhone = '';
let pendingCode = '';

export function mockClient(): CloudClient {
  return {
    kind: 'mock',
    currentAccount: () => read().account,
    async startPhoneVerification(phone: string) {
      assertDevOrDemo();
      pendingPhone = phone;
      pendingCode = '123456';
      return { verificationId: `mock-${phone}` };
    },
    async confirmCode(code: string, _verificationId: string, name: string) {
      assertDevOrDemo();
      if (code !== pendingCode) throw new Error('code_wrong');
      const account: Account = { uid: `mock-${pendingPhone}`, phone: pendingPhone, name };
      const box = read();
      write({ account, snapshot: box.snapshot });
      return account;
    },
    async signOut() {
      const box = read();
      write({ account: null, snapshot: box.snapshot });
    },
    async pull() {
      const box = read();
      return box.snapshot && box.account && box.snapshot.ownerUid === box.account.uid ? box.snapshot : null;
    },
    async push(state: SavedState) {
      const box = read();
      if (!box.account) throw new Error('not_signed_in');
      const updatedAt = new Date().toISOString();
      write({ account: box.account, snapshot: { ownerUid: box.account.uid, state, updatedAt, schema: 1 } });
      return updatedAt;
    },
    async deleteAccountData() {
      const box = read();
      write({ account: box.account, snapshot: null });
    },
  };
}
