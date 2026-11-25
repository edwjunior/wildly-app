import { useSyncExternalStore } from 'react';

/**
 * Router mínimo basado en el hash (#/semana, #/ideas/<id>).
 * Funciona en cualquier hosting estático sin reescrituras y hace que el botón
 * "atrás" del móvil cierre el detalle de una idea.
 */

export type View = 'ideas' | 'week' | 'settings';

export const VIEW_SLUGS: Record<View, string> = { ideas: 'ideas', week: 'semana', settings: 'ajustes' };

export interface Route {
  view: View;
  ideaId: string | null;
}

const SLUG_TO_VIEW = Object.fromEntries(Object.entries(VIEW_SLUGS).map(([v, s]) => [s, v])) as Record<
  string,
  View
>;

function parse(hash: string): Route {
  const [slug = '', param] = hash.replace(/^#\/?/, '').split('/');
  const view = SLUG_TO_VIEW[slug] ?? 'ideas';
  return { view, ideaId: view === 'ideas' && param ? decodeURIComponent(param) : null };
}

let currentHash = window.location.hash;
let currentRoute = parse(currentHash);
const listeners = new Set<() => void>();

function sync() {
  if (window.location.hash === currentHash) return;
  currentHash = window.location.hash;
  currentRoute = parse(currentHash);
  listeners.forEach((l) => l());
}

window.addEventListener('popstate', sync);
window.addEventListener('hashchange', sync);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, () => currentRoute);
}

export const viewPath = (view: View) => `/${VIEW_SLUGS[view]}`;
export const ideaPath = (id: string) => `/${VIEW_SLUGS.ideas}/${encodeURIComponent(id)}`;

export function navigate(path: string, { replace = false } = {}) {
  const url = `#${path}`;
  if (replace) window.history.replaceState({ app: true }, '', url);
  else window.history.pushState({ app: true }, '', url);
  sync();
}

/** Vuelve atrás si la entrada anterior es de la app; si no, sustituye la ruta actual. */
export function goBack(fallback: string) {
  if ((window.history.state as { app?: boolean } | null)?.app) window.history.back();
  else navigate(fallback, { replace: true });
}

export const openIdea = (id: string) => navigate(ideaPath(id));
export const closeIdea = () => goBack(viewPath('ideas'));
