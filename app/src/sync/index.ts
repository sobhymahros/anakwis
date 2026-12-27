import type { CloudClient } from './types';
import { mockClient } from './mock';

/**
 * The account is off until a real backend exists. Firebase phone sign-in needs
 * the Blaze plan to send SMS codes, so this stays on the local mock until the
 * project is set up and billing is approved. Nothing in the shipped screens
 * calls it yet, so the app still works with no account at all.
 */
export const ACCOUNT_ENABLED = false;

let client: CloudClient | null = null;

export function cloud(): CloudClient {
  if (!client) client = mockClient();
  return client;
}

export type { Account, CloudClient, RemoteSnapshot } from './types';
