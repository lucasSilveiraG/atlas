import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '../../database/db';
import { updateMap } from '../../services/worldService';
import type { WorldMap } from '../../types';

const MAX_HISTORY = 100;

/**
 * Estado do documento do mapa no editor: cópia local + desfazer/refazer +
 * salvamento automático com debounce (e gravação final ao sair).
 */
export function useMapDoc(mapId: string) {
  const [doc, setDoc] = useState<WorldMap | null | undefined>(undefined);
  const docRef = useRef<WorldMap | null | undefined>(undefined);
  const undo = useRef<WorldMap[]>([]);
  const redo = useRef<WorldMap[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pending = useRef<WorldMap | null>(null);

  useEffect(() => {
    let alive = true;
    db.maps.get(mapId).then((m) => {
      if (!alive) return;
      docRef.current = m ?? null;
      setDoc(m ?? null);
    });
    return () => {
      alive = false;
    };
  }, [mapId]);

  const save = (m: WorldMap) => {
    const { id, createdAt: _c, universeId: _u, ...rest } = m;
    void _c;
    void _u;
    return updateMap(id, rest);
  };

  const persist = useCallback((m: WorldMap) => {
    pending.current = m;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      pending.current = null;
      save(m);
    }, 600);
  }, []);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (pending.current) save(pending.current);
    },
    [],
  );

  const set = (next: WorldMap) => {
    docRef.current = next;
    setDoc(next);
    persist(next);
  };

  const pushUndo = (cur: WorldMap) => {
    undo.current.push(cur);
    if (undo.current.length > MAX_HISTORY) undo.current.shift();
    redo.current = [];
  };

  /** Aplica uma alteração. `record=false` para mudanças contínuas (arrastar) já registradas por checkpoint(). */
  const change = useCallback((fn: (m: WorldMap) => WorldMap, record = true) => {
    const cur = docRef.current;
    if (!cur) return;
    const next = fn(cur);
    if (next === cur) return;
    if (record) pushUndo(cur);
    set(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Registra o estado atual no histórico (início de um arraste). */
  const checkpoint = useCallback(() => {
    if (docRef.current) pushUndo(docRef.current);
  }, []);

  const doUndo = useCallback(() => {
    const cur = docRef.current;
    const prev = undo.current.pop();
    if (!prev || !cur) return;
    redo.current.push(cur);
    set(prev);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doRedo = useCallback(() => {
    const cur = docRef.current;
    const nxt = redo.current.pop();
    if (!nxt || !cur) return;
    undo.current.push(cur);
    set(nxt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { doc, change, checkpoint, undo: doUndo, redo: doRedo, canUndo: undo.current.length > 0, canRedo: redo.current.length > 0 };
}
