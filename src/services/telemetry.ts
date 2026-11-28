import { supabase } from './supabase';

/**
 * Envío de errores del navegador a /api/client-log, donde aparecen en los logs de Vercel
 * (evento `client.error`). Útil sobre todo en el móvil, donde no hay consola a mano.
 *
 * - Sólo en producción; en desarrollo se quedan en la consola.
 * - Sin contenido personal: mensaje de error, pila, ruta y un contexto pequeño.
 * - Agrupa repeticiones (mismo error en menos de un minuto) y limita el total por sesión.
 */

const MAX_PER_SESSION = 25;
const DEDUPE_MS = 60_000;

let sent = 0;
const lastSent = new Map<string, number>();

function normalize(error: unknown): { message: string; stack?: string; extra?: Record<string, unknown> } {
  if (error instanceof Error) return { message: error.message, stack: error.stack };
  if (error && typeof error === 'object') {
    // Errores de Supabase (PostgrestError/AuthError serializados) y similares.
    const { message, code, status, name } = error as Record<string, unknown>;
    return { message: String(message ?? 'Error sin mensaje'), extra: { code, status, name } };
  }
  return { message: String(error) };
}

/** Registra un error inesperado. `source` indica dónde ocurrió (p. ej. 'sync.flush'). */
export function reportError(error: unknown, source: string, context?: Record<string, unknown>) {
  console.error(`[${source}]`, error);
  if (!import.meta.env.PROD || sent >= MAX_PER_SESSION) return;

  const { message, stack, extra } = normalize(error);
  const key = `${source}:${message}`;
  const now = Date.now();
  if ((lastSent.get(key) ?? 0) > now - DEDUPE_MS) return;
  lastSent.set(key, now);
  sent++;

  void send({
    level: 'error',
    source,
    message: message.slice(0, 1000),
    stack: stack?.slice(0, 4000),
    // Ruta sin el id de la idea abierta.
    path: `${window.location.pathname}${window.location.hash.replace(/\/[^/]+$/, '/…')}`.slice(0, 300),
    release: __APP_RELEASE__,
    online: navigator.onLine,
    context: { ...extra, ...context },
  });
}

async function send(body: Record<string, unknown>) {
  try {
    const session = supabase ? (await supabase.auth.getSession()).data.session : null;
    await fetch('/api/client-log', {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    /* Si ni siquiera se puede informar del error, no hay nada más que hacer. */
  }
}

/** Captura los errores no controlados de toda la app. */
export function installGlobalErrorHandlers() {
  window.addEventListener('error', (event) => {
    reportError(event.error ?? event.message, 'window.error', {
      file: event.filename?.split('/').pop(),
      line: event.lineno,
    });
  });
  window.addEventListener('unhandledrejection', (event) => {
    reportError(event.reason, 'window.unhandledrejection');
  });
}
