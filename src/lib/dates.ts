export const DAY_MS = 864e5;

/** Lunes (a mediodía, para evitar saltos de horario) de la semana actual desplazada `offset` semanas. */
export function startOfWeek(offset = 0, now = new Date()): Date {
  const d = new Date(now.getTime());
  d.setHours(12, 0, 0, 0);
  const weekday = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - weekday + offset * 7);
  return d;
}

/** Clave estable YYYY-MM-DD en hora local. */
export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(d: Date, days: number): Date {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() + days);
  return x;
}

export function formatDate(d: Date, options: Intl.DateTimeFormatOptions): string {
  return d.toLocaleDateString('es-ES', options);
}
