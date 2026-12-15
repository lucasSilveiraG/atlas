/**
 * Serviços de ferramentas do mundo: mapas, calendários, dicionários,
 * regras e decisões. Cada função grava no IndexedDB e sinaliza salvamento.
 */
import { db } from '../database/db';
import type { Decision, FictCalendar, ID, MapKind, WorldMap, WorldRule, Word } from '../types';
import { shortId, uid } from '../utils/id';
import { defaultCalendar } from './universeService';
import { track } from './saveStatus';

// ───────── Mapas ─────────
export async function createMap(universeId: ID, input: Partial<WorldMap> & { name: string; kind?: MapKind }): Promise<WorldMap> {
  const now = Date.now();
  const baseLayer = { id: shortId(), name: 'Camada base', visible: true, locked: false };
  const m: WorldMap = {
    kind: 'political',
    description: '',
    width: 1600,
    height: 1000,
    background: '#e9dcc0',
    layers: [baseLayer, { id: shortId(), name: 'Marcadores', visible: true, locked: false }],
    elements: [],
    showLegend: true,
    ...input,
    id: uid(),
    universeId,
    createdAt: now,
    updatedAt: now,
  };
  await track(db.maps.add(m));
  return m;
}

export async function updateMap(id: ID, patch: Partial<WorldMap>): Promise<void> {
  await track(db.maps.update(id, { ...patch, updatedAt: Date.now() }));
}

export async function deleteMap(id: ID): Promise<void> {
  await track(db.maps.delete(id));
}

export async function duplicateMap(id: ID): Promise<WorldMap> {
  const m = await db.maps.get(id);
  if (!m) throw new Error('Mapa não encontrado.');
  const { id: _i, createdAt: _c, updatedAt: _u, universeId, ...rest } = m;
  void _i; void _c; void _u;
  return createMap(universeId, { ...rest, name: `${m.name} (cópia)` });
}

// ───────── Calendários ─────────
export async function createCalendar(universeId: ID, name: string): Promise<FictCalendar> {
  const c = { ...defaultCalendar(universeId), name, isDefault: false, notes: '' };
  await track(db.calendars.add(c));
  return c;
}

export async function updateCalendar(id: ID, patch: Partial<FictCalendar>): Promise<void> {
  await track(db.calendars.update(id, patch));
}

export async function setDefaultCalendar(universeId: ID, id: ID): Promise<void> {
  await track(
    db.transaction('rw', db.calendars, async () => {
      await db.calendars.where('universeId').equals(universeId).modify({ isDefault: false });
      await db.calendars.update(id, { isDefault: true });
    }),
  );
}

export async function deleteCalendar(id: ID): Promise<void> {
  const c = await db.calendars.get(id);
  if (!c) return;
  const count = await db.calendars.where('universeId').equals(c.universeId).count();
  if (count <= 1) throw new Error('O universo precisa de pelo menos um calendário.');
  await track(db.calendars.delete(id));
  if (c.isDefault) {
    const next = await db.calendars.where('universeId').equals(c.universeId).first();
    if (next) await db.calendars.update(next.id, { isDefault: true });
  }
}

// ───────── Dicionário ─────────
export async function addWord(input: Partial<Word> & { universeId: ID; languageId: ID; word: string }): Promise<Word> {
  const w: Word = {
    translation: '',
    pronunciation: '',
    partOfSpeech: '',
    examples: '',
    notes: '',
    relatedWordIds: [],
    ...input,
    id: uid(),
    createdAt: Date.now(),
  };
  await track(db.words.add(w));
  return w;
}

export async function updateWord(id: ID, patch: Partial<Word>): Promise<void> {
  await track(db.words.update(id, patch));
}

export async function deleteWord(id: ID): Promise<void> {
  await track(
    db.transaction('rw', db.words, async () => {
      const w = await db.words.get(id);
      if (!w) return;
      await db.words.where('universeId').equals(w.universeId).filter((x) => x.relatedWordIds.includes(id)).modify((x) => {
        x.relatedWordIds = x.relatedWordIds.filter((r) => r !== id);
      });
      await db.words.delete(id);
    }),
  );
}

/**
 * Gerador de palavras a partir de fonemas e padrões silábicos.
 * Não é tradução: apenas propõe formas que seguem as regras definidas.
 */
export function generateWords(consonants: string, vowels: string, patterns: string, count = 12, maxSyllables = 3, seed = Math.random()): string[] {
  const C = consonants.split(/[\s,]+/).filter(Boolean);
  const V = vowels.split(/[\s,]+/).filter(Boolean);
  const P = patterns.split(/[\s,]+/).filter((p) => /^[CV()]+$/i.test(p));
  if (!C.length || !V.length || !P.length) return [];
  let s = Math.floor(seed * 2147483647) || 1;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const out = new Set<string>();
  let guard = 0;
  while (out.size < count && guard++ < count * 30) {
    const n = 1 + Math.floor(rnd() * maxSyllables);
    let w = '';
    for (let i = 0; i < n; i++) {
      const p = pick(P);
      // parênteses = opcional: C(C)V
      w += p.replace(/\(([CV]+)\)/gi, (_m, inner: string) => (rnd() < 0.5 ? inner : '')).replace(/[CV]/gi, (ch) => (ch.toUpperCase() === 'C' ? pick(C) : pick(V)));
    }
    out.add(w);
  }
  return [...out];
}

// ───────── Regras ─────────
export async function createRule(input: Partial<WorldRule> & { universeId: ID; title: string }): Promise<WorldRule> {
  const r: WorldRule = { description: '', keywords: [], typeIds: [], canon: 'canon', ...input, id: uid(), createdAt: Date.now() };
  await track(db.rules.add(r));
  return r;
}

export async function updateRule(id: ID, patch: Partial<WorldRule>): Promise<void> {
  await track(db.rules.update(id, patch));
}

export async function deleteRule(id: ID): Promise<void> {
  await track(
    db.transaction('rw', db.rules, db.alertResolutions, async () => {
      await db.rules.delete(id);
      await db.alertResolutions.filter((a) => a.id.startsWith(`rule:${id}:`)).delete();
    }),
  );
}

// ───────── Decisões ─────────
export async function addDecision(input: { universeId: ID; title: string; text: string; recordIds?: ID[] }): Promise<Decision> {
  const d: Decision = { recordIds: [], ...input, id: uid(), createdAt: Date.now() };
  await track(db.decisions.add(d));
  return d;
}

export async function deleteDecision(id: ID): Promise<void> {
  await track(db.decisions.delete(id));
}

// ───────── Configurações ─────────
export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const s = await db.settings.get(key);
  return (s?.value as T) ?? fallback;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value });
}
