import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { IDEA_COLUMNS, LOG_COLUMNS, ideaToRow, logToRow, rowToIdea, rowToLog } from '@/data/rows';
import { parseSettings } from '@/domain/schema';
import type { AppData, Idea, LogEntry } from '@/domain/types';
import { useAppStore } from '@/store/appStore';
import { setSyncStatus } from '@/store/sessionStore';
import { reportError } from './telemetry';

/**
 * Sincronización local-first con Supabase.
 *
 * - La app siempre lee y escribe en el store local (funciona sin conexión).
 * - Cada cambio del store se compara con el anterior y se apuntan los ids modificados
 *   en una cola persistente; la cola se envía a Supabase con un pequeño retardo.
 * - Al abrir la app, volver a ella o recibir un aviso en tiempo real, se descargan
 *   los datos remotos (sólo si no hay cambios locales pendientes).
 * - Las ideas se borran de forma lógica (deleted_at) para no pisar las de otros dispositivos.
 */

const PENDING_KEY = 'wildly:sync-pending';
const LINKED_USER_KEY = 'wildly:sync-user';
const FLUSH_DELAY = 800;

export interface Pending {
  ideas: string[];
  deletedIdeas: string[];
  log: string[];
  deletedLog: string[];
  settings: boolean;
}

export const emptyPending = (): Pending => ({
  ideas: [],
  deletedIdeas: [],
  log: [],
  deletedLog: [],
  settings: false,
});

function loadPending(): Pending {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (raw) return { ...emptyPending(), ...(JSON.parse(raw) as Partial<Pending>) };
  } catch {
    /* sin almacenamiento disponible */
  }
  return emptyPending();
}

function savePending(p: Pending) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(p));
  } catch {
    /* sin almacenamiento disponible */
  }
}

const isEmpty = (p: Pending) =>
  !p.settings && !p.ideas.length && !p.deletedIdeas.length && !p.log.length && !p.deletedLog.length;

const addUnique = (list: string[], id: string) => (list.includes(id) ? list : [...list, id]);
const remove = (list: string[], id: string) => list.filter((x) => x !== id);

/** Compara dos versiones de los datos y añade las diferencias a la cola. */
export function diffInto(pending: Pending, prev: AppData, next: AppData): Pending {
  let p = pending;
  if (prev.settings !== next.settings) p = { ...p, settings: true };

  if (prev.ideas !== next.ideas) {
    const before = new Map(prev.ideas.map((i) => [i.id, i]));
    const nextIds = new Set<string>();
    for (const idea of next.ideas) {
      nextIds.add(idea.id);
      if (before.get(idea.id) !== idea) {
        p = { ...p, ideas: addUnique(p.ideas, idea.id), deletedIdeas: remove(p.deletedIdeas, idea.id) };
      }
    }
    for (const id of before.keys()) {
      if (!nextIds.has(id))
        p = { ...p, deletedIdeas: addUnique(p.deletedIdeas, id), ideas: remove(p.ideas, id) };
    }
  }

  if (prev.log !== next.log) {
    const before = new Map(prev.log.map((e) => [e.key, e]));
    const nextKeys = new Set<string>();
    for (const entry of next.log) {
      nextKeys.add(entry.key);
      if (before.get(entry.key) !== entry) {
        p = { ...p, log: addUnique(p.log, entry.key), deletedLog: remove(p.deletedLog, entry.key) };
      }
    }
    for (const key of before.keys()) {
      if (!nextKeys.has(key)) p = { ...p, deletedLog: addUnique(p.deletedLog, key), log: remove(p.log, key) };
    }
  }
  return p;
}

/** Quita de la cola lo que ya se ha enviado, conservando lo que cambió mientras tanto. */
function subtract(current: Pending, sent: Pending, settingsChangedDuringFlush: boolean): Pending {
  const without = (a: string[], b: string[]) => a.filter((x) => !b.includes(x));
  return {
    ideas: without(current.ideas, sent.ideas),
    deletedIdeas: without(current.deletedIdeas, sent.deletedIdeas),
    log: without(current.log, sent.log),
    deletedLog: without(current.deletedLog, sent.deletedLog),
    settings: settingsChangedDuringFlush,
  };
}

export function startSync(supabase: SupabaseClient, userId: string): () => void {
  let pending = loadPending();
  let applyingRemote = false;
  let flushing = false;
  let settingsDirtyDuringFlush = false;
  let flushTimer: number | undefined;
  let pullTimer: number | undefined;
  let stopped = false;

  const setPending = (p: Pending) => {
    pending = p;
    savePending(p);
  };

  const unsubscribeStore = useAppStore.subscribe((state, prev) => {
    if (applyingRemote || state.data === prev.data) return;
    setPending(diffInto(pending, prev.data, state.data));
    if (flushing && state.data.settings !== prev.data.settings) settingsDirtyDuringFlush = true;
    scheduleFlush();
  });

  function scheduleFlush(delay = FLUSH_DELAY) {
    window.clearTimeout(flushTimer);
    flushTimer = window.setTimeout(() => void flush(), delay);
  }

  function schedulePull(delay = 1000) {
    window.clearTimeout(pullTimer);
    pullTimer = window.setTimeout(() => void pull(), delay);
  }

  async function flush(): Promise<boolean> {
    if (stopped || flushing) return false;
    if (isEmpty(pending)) return true;
    if (!navigator.onLine) {
      setSyncStatus('offline');
      return false;
    }
    flushing = true;
    settingsDirtyDuringFlush = false;
    setSyncStatus('syncing');
    const sent = pending;
    const { data } = useAppStore.getState();
    try {
      const ideasById = new Map(data.ideas.map((i) => [i.id, i]));
      const ideaRows = sent.ideas
        .map((id) => ideasById.get(id))
        .filter((i): i is Idea => !!i)
        .map((i) => ideaToRow(i, userId));
      if (ideaRows.length) await check(supabase.from('ideas').upsert(ideaRows));

      if (sent.deletedIdeas.length) {
        await check(
          supabase
            .from('ideas')
            .update({ deleted_at: new Date().toISOString() })
            .eq('user_id', userId)
            .in('id', sent.deletedIdeas),
        );
      }

      const logByKey = new Map(data.log.map((e) => [e.key, e]));
      const logRows = sent.log
        .map((k) => logByKey.get(k))
        .filter((e): e is LogEntry => !!e)
        .map((e) => logToRow(e, userId));
      if (logRows.length) await check(supabase.from('log_entries').upsert(logRows));
      if (sent.deletedLog.length) {
        await check(supabase.from('log_entries').delete().eq('user_id', userId).in('key', sent.deletedLog));
      }

      if (sent.settings) {
        await check(supabase.from('profiles').update({ settings: data.settings }).eq('id', userId));
      }

      setPending(subtract(pending, sent, settingsDirtyDuringFlush));
      setSyncStatus(isEmpty(pending) ? 'synced' : 'syncing');
      if (!isEmpty(pending)) scheduleFlush();
      return true;
    } catch (error) {
      // Sin conexión es normal que falle: sólo se informa de los fallos con red.
      if (navigator.onLine) reportError(error, 'sync.flush', { pendingIdeas: sent.ideas.length });
      else console.warn('[sync] Sin conexión; se reintentará', error);
      setSyncStatus(navigator.onLine ? 'error' : 'offline', error);
      scheduleFlush(15_000);
      return false;
    } finally {
      flushing = false;
    }
  }

  async function pull() {
    if (stopped) return;
    if (!(await flush())) return;
    if (!isEmpty(pending)) return;
    setSyncStatus('syncing');
    try {
      const [profileRes, ideasRes, logRes] = await Promise.all([
        supabase.from('profiles').select('settings').eq('id', userId).maybeSingle(),
        supabase.from('ideas').select(IDEA_COLUMNS).eq('user_id', userId).is('deleted_at', null),
        supabase.from('log_entries').select(LOG_COLUMNS).eq('user_id', userId),
      ]);
      if (profileRes.error) throw profileRes.error;
      if (ideasRes.error) throw ideasRes.error;
      if (logRes.error) throw logRes.error;
      if (!profileRes.data) {
        throw new Error(
          'Tu cuenta no tiene perfil en la base de datos. Ejecuta la migración 20261203000000_grants_and_profiles.sql en Supabase.',
        );
      }

      const remoteIdeas = ideasRes.data.map(rowToIdea).filter((i): i is Idea => !!i);
      const remoteLog = logRes.data.map(rowToLog).filter((e): e is LogEntry => !!e);
      const remoteSettingsRaw = profileRes.data.settings as Record<string, unknown> | null;
      const hasRemoteSettings = !!remoteSettingsRaw && Object.keys(remoteSettingsRaw).length > 0;

      // Si hubo cambios locales mientras descargábamos, esperamos a la próxima vez.
      if (!isEmpty(pending)) return;

      const local = useAppStore.getState().data;
      let next: AppData;

      if (localStorage.getItem(LINKED_USER_KEY) !== userId) {
        // Primera sincronización de este dispositivo con esta cuenta: unir sin perder nada.
        const remoteIds = new Set(remoteIdeas.map((i) => i.id));
        const localOnly = local.ideas.filter((i) => !remoteIds.has(i.id));
        const remoteKeys = new Set(remoteLog.map((e) => e.key));
        const localOnlyLog = local.log.filter((e) => !remoteKeys.has(e.key));
        next = {
          ...local,
          settings: hasRemoteSettings ? parseSettings(remoteSettingsRaw) : local.settings,
          ideas: [...remoteIdeas, ...localOnly],
          log: [...remoteLog, ...localOnlyLog],
        };
        setPending({
          ...pending,
          ideas: localOnly.map((i) => i.id),
          log: localOnlyLog.map((e) => e.key),
          settings: !hasRemoteSettings,
        });
        localStorage.setItem(LINKED_USER_KEY, userId);
      } else {
        next = {
          ...local,
          settings: hasRemoteSettings ? parseSettings(remoteSettingsRaw) : local.settings,
          ideas: remoteIdeas,
          log: remoteLog,
        };
      }

      applyingRemote = true;
      useAppStore.setState({ data: next });
      applyingRemote = false;

      if (isEmpty(pending)) setSyncStatus('synced');
      else scheduleFlush(0);
    } catch (error) {
      if (navigator.onLine) reportError(error, 'sync.pull');
      else console.warn('[sync] Sin conexión; se reintentará', error);
      setSyncStatus(navigator.onLine ? 'error' : 'offline', error);
    }
  }

  const onVisible = () => {
    if (document.visibilityState === 'visible') schedulePull(0);
  };
  const onOnline = () => schedulePull(0);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', onOnline);

  // Ideas creadas desde Telegram (u otro dispositivo) aparecen al momento.
  const channel: RealtimeChannel = supabase
    .channel(`ideas-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'ideas', filter: `user_id=eq.${userId}` },
      () => schedulePull(1500),
    )
    .subscribe();

  void pull();

  return () => {
    stopped = true;
    unsubscribeStore();
    window.clearTimeout(flushTimer);
    window.clearTimeout(pullTimer);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('online', onOnline);
    void supabase.removeChannel(channel);
  };
}

/** Al cerrar sesión, el dispositivo deja de estar vinculado (los datos locales se conservan). */
export function forgetSyncState() {
  try {
    localStorage.removeItem(PENDING_KEY);
    localStorage.removeItem(LINKED_USER_KEY);
  } catch {
    /* sin almacenamiento disponible */
  }
}

async function check<T extends { error: unknown }>(request: PromiseLike<T>): Promise<T> {
  const result = await request;
  if (result.error) throw result.error;
  return result;
}
