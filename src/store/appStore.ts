import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createIdea } from '@/domain/ideas';
import { createEmptyData, createInitialData } from '@/domain/samples';
import { isImportable, parseAppData } from '@/domain/schema';
import type { AppData, CriterionKey, Idea, LogEntry, Settings } from '@/domain/types';

/**
 * Estado global. Los componentes leen `data` mediante los hooks de `hooks.ts`
 * y lo modifican sólo a través de `actions`, nunca directamente.
 *
 * Persistencia: localStorage del dispositivo (funciona sin conexión). Si hay sesión iniciada,
 * `services/sync.ts` observa los cambios de este store y los replica en Supabase.
 */

export const STORAGE_KEY = 'wildly:data';

export type IdeaPatch = Partial<Omit<Idea, 'id' | 'createdAt'>>;

export interface AppActions {
  /** Crea una idea y devuelve su id, o null si el título está vacío. */
  addIdea: (title: string, description?: string) => string | null;
  updateIdea: (id: string, patch: IdeaPatch) => void;
  /** Puntúa un criterio. Pulsar el mismo valor otra vez lo deja sin puntuar. */
  rateIdea: (id: string, key: CriterionKey, value: number) => void;
  deleteIdea: (id: string) => void;
  clearSamples: () => void;
  setBlockDone: (entry: LogEntry, done: boolean) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  /** Sustituye todos los datos por una copia. Lanza un error si no es válida. */
  importData: (raw: unknown) => void;
  resetAll: () => void;
}

interface AppState {
  data: AppData;
  actions: AppActions;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => {
      /** Aplica un cambio a los datos y marca la fecha de modificación. */
      const commit = (change: (data: AppData) => Partial<AppData>) =>
        set((state) => ({ data: { ...state.data, ...change(state.data), updatedAt: Date.now() } }));

      const mapIdea = (id: string, fn: (idea: Idea) => Idea) =>
        commit((d) => ({
          ideas: d.ideas.map((idea) => (idea.id === id ? { ...fn(idea), updatedAt: Date.now() } : idea)),
        }));

      return {
        data: createInitialData(),
        actions: {
          addIdea: (title, description) => {
            if (!title.trim()) return null;
            const idea = createIdea(title, get().data.ideas, { description });
            commit((d) => ({ ideas: [idea, ...d.ideas] }));
            return idea.id;
          },
          updateIdea: (id, patch) => mapIdea(id, (idea) => ({ ...idea, ...patch })),
          rateIdea: (id, key, value) =>
            mapIdea(id, (idea) => ({
              ...idea,
              ratings: { ...idea.ratings, [key]: idea.ratings[key] === value ? 0 : value },
            })),
          deleteIdea: (id) =>
            commit((d) => ({
              ideas: d.ideas.filter((idea) => idea.id !== id),
              log: d.log.filter((entry) => entry.ideaId !== id),
            })),
          clearSamples: () =>
            commit((d) => {
              const sampleIds = new Set(d.ideas.filter((i) => i.isSample).map((i) => i.id));
              return {
                ideas: d.ideas.filter((i) => !sampleIds.has(i.id)),
                log: d.log.filter((entry) => !sampleIds.has(entry.ideaId)),
              };
            }),
          setBlockDone: (entry, done) =>
            commit((d) => {
              const rest = d.log.filter((e) => e.key !== entry.key);
              return { log: done ? [...rest, entry] : rest };
            }),
          updateSettings: (patch) => commit((d) => ({ settings: { ...d.settings, ...patch } })),
          importData: (raw) => {
            if (!isImportable(raw)) throw new Error('El archivo no es una copia válida de Wildly.');
            set({ data: { ...parseAppData(raw), updatedAt: Date.now() } });
          },
          resetAll: () => set({ data: createEmptyData() }),
        },
      };
    },
    {
      name: STORAGE_KEY,
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ data: state.data }),
      // Todo lo que se lee del almacenamiento pasa por la validación.
      merge: (persisted, current) => {
        const raw = (persisted as { data?: unknown } | undefined)?.data;
        return raw ? { ...current, data: parseAppData(raw) } : current;
      },
    },
  ),
);

/** Mantiene sincronizadas varias pestañas abiertas en el mismo navegador. */
export function enableCrossTabSync(): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) void useAppStore.persist.rehydrate();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
