/**
 * Indicador global de salvamento. Os serviços chamam `track(promise)` em toda
 * escrita; a interface assina para exibir "Salvando…", "Salvo" ou erro.
 */
export type SaveState = { status: 'idle' | 'saving' | 'saved' | 'error'; at: number; error?: string };

type Listener = (s: SaveState) => void;
let state: SaveState = { status: 'idle', at: 0 };
let pending = 0;
const listeners = new Set<Listener>();

function emit(next: SaveState) {
  state = next;
  listeners.forEach((l) => l(state));
}

export function subscribeSave(l: Listener): () => void {
  listeners.add(l);
  l(state);
  return () => listeners.delete(l);
}

export function getSaveState(): SaveState {
  return state;
}

export async function track<T>(p: Promise<T>): Promise<T> {
  pending++;
  emit({ status: 'saving', at: Date.now() });
  try {
    const r = await p;
    pending--;
    if (pending === 0) emit({ status: 'saved', at: Date.now() });
    return r;
  } catch (e) {
    pending--;
    const msg = e instanceof Error ? e.message : String(e);
    emit({ status: 'error', at: Date.now(), error: humanizeDbError(msg) });
    throw e;
  }
}

export function humanizeDbError(msg: string): string {
  if (/quota/i.test(msg)) return 'Espaço de armazenamento do navegador esgotado. Exporte um backup e remova mídias grandes.';
  return msg;
}
