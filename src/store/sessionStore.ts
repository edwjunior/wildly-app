import { create } from 'zustand';

export type AuthStatus = 'disabled' | 'loading' | 'signedOut' | 'signedIn';
export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

interface SessionState {
  auth: AuthStatus;
  user: { id: string; email: string } | null;
  sync: SyncStatus;
  lastSyncedAt: number | null;
  /** Motivo del último error de sincronización (se muestra en Ajustes). */
  syncError: string | null;
}

/** Estado de la sesión y de la sincronización (no se persiste: lo gestiona Supabase). */
export const useSessionStore = create<SessionState>()(() => ({
  auth: 'loading',
  user: null,
  sync: 'idle',
  lastSyncedAt: null,
  syncError: null,
}));

export const setSyncStatus = (sync: SyncStatus, error?: unknown) =>
  useSessionStore.setState(
    sync === 'synced'
      ? { sync, lastSyncedAt: Date.now(), syncError: null }
      : sync === 'error'
        ? { sync, syncError: describeSyncError(error) }
        : { sync },
  );

/** Texto corto del error de Supabase/red, con su código si lo tiene (p. ej. 42501). */
function describeSyncError(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof Error && !('code' in error)) return error.message;
  if (typeof error === 'object') {
    const { message, code } = error as { message?: unknown; code?: unknown };
    const text = String(message ?? 'Error desconocido');
    return code ? `${text} (${String(code)})` : text;
  }
  return String(error);
}
