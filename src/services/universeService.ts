import { db, UNIVERSE_TABLES } from '../database/db';
import { MODULES } from '../modules/registry/modules';
import type { FictCalendar, Universe } from '../types';
import { uid } from '../utils/id';
import { track } from './saveStatus';

export type NewUniverseInput = Partial<Omit<Universe, 'id' | 'createdAt' | 'updatedAt'>> & { name: string };

export function defaultCalendar(universeId: string): FictCalendar {
  return {
    id: uid(),
    universeId,
    name: 'Calendário padrão',
    months: [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
    ].map((name, i) => ({ name, days: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][i] })),
    weekdays: ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'],
    eras: [],
    isDefault: true,
    notes: 'Calendário inicial. Edite meses e eras para criar o calendário do seu universo.',
    createdAt: Date.now(),
  };
}

export async function createUniverse(input: NewUniverseInput): Promise<Universe> {
  const now = Date.now();
  const u: Universe = {
    description: '',
    genre: '',
    style: '',
    categories: [],
    status: 'seed',
    tags: [],
    notes: '',
    enabledModules: MODULES.filter((m) => m.defaultEnabled).map((m) => m.id),
    favoriteModules: [],
    progressGoals: {},
    archived: false,
    ...input,
    name: input.name.trim() || 'Universo sem nome',
    id: uid(),
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
  };
  await track(
    db.transaction('rw', db.universes, db.calendars, async () => {
      await db.universes.add(u);
      await db.calendars.add(defaultCalendar(u.id));
    }),
  );
  return u;
}

export async function updateUniverse(id: string, patch: Partial<Universe>): Promise<void> {
  await track(db.universes.update(id, { ...patch, updatedAt: Date.now() }));
}

export async function touchUniverse(id: string): Promise<void> {
  await db.universes.update(id, { lastOpenedAt: Date.now() });
}

/** Marca atualização do universo (chamado ao alterar qualquer registro). */
export async function bumpUniverse(id: string): Promise<void> {
  await db.universes.update(id, { updatedAt: Date.now() });
}

export async function archiveUniverse(id: string, archived: boolean): Promise<void> {
  await updateUniverse(id, { archived });
}

/** Exclui definitivamente o universo e todos os dados associados do armazenamento local. */
export async function deleteUniverse(id: string): Promise<void> {
  const tables = [db.universes, ...UNIVERSE_TABLES.map((t) => db[t])];
  await track(
    db.transaction('rw', tables, async () => {
      for (const t of UNIVERSE_TABLES) {
        await (db[t] as unknown as { where: (k: string) => { equals: (v: string) => { delete: () => Promise<number> } } })
          .where('universeId')
          .equals(id)
          .delete();
      }
      await db.universes.delete(id);
    }),
  );
}

/**
 * Duplica um universo inteiro (versão alternativa), remapeando todos os IDs
 * para manter relações, mapas, mídia e referências internas consistentes.
 */
export async function duplicateUniverse(id: string, newName?: string): Promise<Universe> {
  const { exportUniverseData, importUniverseData } = await import('./exportService');
  const data = await exportUniverseData(id);
  data.universe.name = newName ?? `${data.universe.name} (cópia)`;
  data.universe.isDemo = false;
  return importUniverseData(data);
}

export async function countUniverseRecords(id: string): Promise<number> {
  return db.records.where('universeId').equals(id).count();
}
