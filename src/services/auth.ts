import type { Session } from '@supabase/supabase-js';
import { useSessionStore } from '@/store/sessionStore';
import { profileApi } from './profile';
import { supabase } from './supabase';
import { forgetSyncState, startSync } from './sync';

let stopSync: (() => void) | null = null;
let currentUserId: string | null = null;

function applySession(session: Session | null) {
  const user = session?.user ?? null;
  if (user?.id === currentUserId) return;

  stopSync?.();
  stopSync = null;
  currentUserId = user?.id ?? null;

  if (!user || !supabase) {
    useSessionStore.setState({ auth: 'signedOut', user: null, sync: 'idle' });
    return;
  }
  useSessionStore.setState({ auth: 'signedIn', user: { id: user.id, email: user.email ?? '' } });
  stopSync = startSync(supabase, user.id);
  // La zona horaria del dispositivo decide a qué hora local llegan los avisos.
  void profileApi.syncTimezone(user.id);
}

/** Arranca la sesión de Supabase (si está configurado) y la sincronización asociada. */
export function initAuth() {
  if (!supabase) {
    useSessionStore.setState({ auth: 'disabled' });
    return;
  }
  void supabase.auth.getSession().then(({ data }) => applySession(data.session));
  supabase.auth.onAuthStateChange((_event, session) => {
    // Diferido: Supabase recomienda no llamar a su API dentro de este callback.
    window.setTimeout(() => applySession(session), 0);
  });
}

export async function sendLoginCode(email: string) {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw error;
}

export async function verifyLoginCode(email: string, token: string) {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}

export async function signOut() {
  if (!supabase) return;
  await supabase.auth.signOut();
  forgetSyncState();
}

/** Token de acceso para llamar a las funciones de /api. */
export async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
