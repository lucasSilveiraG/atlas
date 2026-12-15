import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { db } from '../database/db';
import { relationTypeMap } from '../services/relationService';
import { EMPTY_TYPE_CONTEXT, type TypeContext } from '../services/typeService';
import type { FictCalendar, RelationType, Universe } from '../types';

export interface UniverseCtx {
  universe: Universe;
  types: TypeContext;
  calendars: FictCalendar[];
  calendar?: FictCalendar; // padrão
  relationTypes: Map<string, RelationType>;
  customRelationTypes: RelationType[];
}

const Ctx = createContext<UniverseCtx | null>(null);

/** Carrega (com reatividade) tudo o que as páginas de um universo precisam. */
export function useUniverseData(universeId?: string): UniverseCtx | null | undefined {
  const universe = useLiveQuery(async () => (universeId ? ((await db.universes.get(universeId)) ?? null) : null), [universeId]);
  const customTypes = useLiveQuery(() => (universeId ? db.customTypes.where('universeId').equals(universeId).toArray() : []), [universeId]);
  const extensions = useLiveQuery(() => (universeId ? db.fieldExtensions.where('universeId').equals(universeId).toArray() : []), [universeId]);
  const calendars = useLiveQuery(() => (universeId ? db.calendars.where('universeId').equals(universeId).toArray() : []), [universeId]);
  const relTypes = useLiveQuery(() => (universeId ? db.relationTypes.where('universeId').equals(universeId).toArray() : []), [universeId]);
  return useMemo(() => {
    if (universe === undefined || !customTypes || !extensions || !calendars || !relTypes) return undefined; // carregando
    if (universe === null) return null;
    const types: TypeContext = customTypes.length || extensions.length ? { customTypes, extensions } : EMPTY_TYPE_CONTEXT;
    return {
      universe,
      types,
      calendars,
      calendar: calendars.find((c) => c.isDefault) ?? calendars[0],
      relationTypes: relationTypeMap(relTypes),
      customRelationTypes: relTypes,
    };
  }, [universe, customTypes, extensions, calendars, relTypes]);
}

export function UniverseProvider({ value, children }: { value: UniverseCtx; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useU(): UniverseCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useU fora de um universo');
  return v;
}
