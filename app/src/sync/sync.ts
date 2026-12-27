import type { CloudClient } from './types';
import type { SavedState } from '../store';

/**
 * Last write wins, at snapshot level: whoever wrote most recently keeps their
 * version, and the other side adopts it. Simple on purpose, because the app is
 * used by one patient on one phone plus a web tab, not by a team.
 */
export type SyncOutcome = 'pulled' | 'pushed' | 'noop';

export async function syncOnce(
  client: CloudClient,
  local: SavedState,
): Promise<{ state: SavedState; outcome: SyncOutcome }> {
  if (!client.currentAccount()) return { state: local, outcome: 'noop' };
  const remote = await client.pull();
  if (!remote) {
    await client.push(local);
    return { state: local, outcome: 'pushed' };
  }
  const remoteTime = Date.parse(remote.updatedAt || '') || 0;
  const localTime = Date.parse(local.savedAt || '') || 0;
  if (remoteTime > localTime) {
    return { state: remote.state, outcome: 'pulled' };
  }
  if (localTime > remoteTime) {
    await client.push(local);
    return { state: local, outcome: 'pushed' };
  }
  return { state: local, outcome: 'noop' };
}

/** Pushes after things settle, so a burst of taps is one write. */
export function debouncedPush(client: CloudClient, state: SavedState, delayMs = 2000): () => void {
  const timer = setTimeout(() => {
    if (client.currentAccount()) client.push(state).catch(() => {});
  }, delayMs);
  return () => clearTimeout(timer);
}
