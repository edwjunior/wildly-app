/**
 * Fecha y hora "de pared" en la zona horaria del usuario.
 * Devuelve un Date cuyos campos locales (getDate, getHours…) son los de esa zona,
 * para reutilizar las mismas utilidades de fechas que usa la app en el navegador.
 */
export function zonedNow(timeZone: string, now = new Date()): Date {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
  } catch {
    return zonedNow('Europe/Madrid', now);
  }
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return new Date(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
}

/** Día de la semana con lunes = 0. */
export function weekdayIndex(d: Date): number {
  return (d.getDay() + 6) % 7;
}

/** Convierte una clave YYYY-MM-DD en Date local a mediodía. */
export function fromDateKey(key: string): Date {
  const [y = 1970, m = 1, d = 1] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
