import { useMemo } from 'react';
import { buildWeeklyPlan } from '@/domain/planner';
import { useAppStore } from './appStore';

export const useAppData = () => useAppStore((s) => s.data);
export const useIdeas = () => useAppStore((s) => s.data.ideas);
export const useSettings = () => useAppStore((s) => s.data.settings);
export const useLog = () => useAppStore((s) => s.data.log);
export const useAppActions = () => useAppStore((s) => s.actions);

export function useIdea(id: string | null) {
  return useAppStore((s) => (id ? (s.data.ideas.find((idea) => idea.id === id) ?? null) : null));
}

/** Plan semanal derivado de las ideas y los ajustes actuales. */
export function useWeeklyPlan() {
  const ideas = useIdeas();
  const settings = useSettings();
  return useMemo(() => buildWeeklyPlan(ideas, settings), [ideas, settings]);
}
