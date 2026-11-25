/**
 * Id aleatorio corto. Usa getRandomValues (disponible también fuera de HTTPS,
 * p. ej. al probar desde el móvil contra la IP local) en lugar de randomUUID.
 */
export function createId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
