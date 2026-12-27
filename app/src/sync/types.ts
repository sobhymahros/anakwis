import type { SavedState } from '../store';

/** One account = one phone number, verified by an SMS code. */
export type Account = { uid: string; phone: string; name: string };

export type RemoteSnapshot = {
  ownerUid: string;
  state: SavedState;
  /** ISO time the snapshot was written, used to settle who wins on a merge */
  updatedAt: string;
  schema: 1;
};

export type CloudClient = {
  readonly kind: 'firebase' | 'mock';
  currentAccount(): Account | null;
  /** Step 1: send the code. Returns the verification id the code is checked against. */
  startPhoneVerification(phone: string): Promise<{ verificationId: string }>;
  /** Step 2: check the code and keep the session. */
  confirmCode(code: string, verificationId: string, name: string): Promise<Account>;
  signOut(): Promise<void>;
  pull(): Promise<RemoteSnapshot | null>;
  push(state: SavedState): Promise<string>;
  deleteAccountData(): Promise<void>;
};
