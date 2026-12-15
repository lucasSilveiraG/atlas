/** Gera um identificador único. Usa crypto.randomUUID quando disponível. */
export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

/** Identificador curto para elementos internos (camadas, elementos de mapa). */
export function shortId(): string {
  return Math.random().toString(36).slice(2, 10);
}
