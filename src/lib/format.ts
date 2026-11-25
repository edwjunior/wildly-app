/** Formatea medias horas ("slots") como texto: 1 → "30 min", 3 → "1,5 h". */
export function formatSlots(slots: number): string {
  const hours = slots / 2;
  if (hours === 0) return '0 h';
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  return `${String(hours).replace('.', ',')} h`;
}

/** Formatea horas redondeando a la media hora. */
export function formatHours(hours: number): string {
  return formatSlots(Math.round(hours * 2));
}

export function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
