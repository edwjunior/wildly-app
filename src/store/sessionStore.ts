import { create } from 'zustand';

export type AuthStatus = 'disabled' | 'loading' | 'signedOut' | 'signedIn';
export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

interface SessionState {
  auth: AuthStatus;
  user: { id: string; email: string } | null;
  sync: SyncStatus;
  lastSyncedAt: number | null;
}

/** Estado de la sesión y de la sincronización (no se persiste: lo gestiona Supabase). */
export const useSessionStore = create<SessionState>()(() => ({
  auth: 'loading',
  user: null,
  sync: 'idle',
  lastSyncedAt: null,
}));

export const setSyncStatus = (sync: SyncStatus) =>
  useSessionStore.setState(sync === 'synced' ? { sync, lastSyncedAt: Date.now() } : { sync });
