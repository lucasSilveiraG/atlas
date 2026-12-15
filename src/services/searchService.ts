import { db } from '../database/db';
import { RECORD_STATUS } from '../modules/registry/labels';
import type { ID, WorldRecord } from '../types';
import { normalize, tokenize } from '../utils/text';
import { fieldValueToText } from './markdownService';
import { resolveType, type TypeContext } from './typeService';

/**
 * Índice de pesquisa local em memória, por universo.
 * Construído sob demanda e invalidado quando registros mudam (via `version`).
 * Guarda apenas texto normalizado — imagens nunca são carregadas.
 */
export interface SearchDoc {
  id: ID;
  kind: 'record' | 'idea' | 'map' | 'media' | 'word';
  name: string;
  nameN: string;
  typeId?: string;
  typeLabel: string;
  moduleId?: string;
  snippet: string;
  tags: string[];
  status?: string;
  location?: string;
  body: string; // texto normalizado completo
  updatedAt: number;
}

export interface SearchFilters {
  kinds?: SearchDoc['kind'][];
  moduleId?: string;
  typeId?: string;
  status?: string;
  tag?: string;
}

export interface SearchHit {
  doc: SearchDoc;
  score: number;
  matchedIn: string;
}

const cache = new Map<string, { key: string; docs: SearchDoc[] }>();

async function cacheKey(universeId: ID): Promise<string> {
  const u = await db.universes.get(universeId);
  const [r, i, m, md, w] = await Promise.all([
    db.records.where('universeId').equals(universeId).count(),
    db.ideas.where('universeId').equals(universeId).count(),
    db.maps.where('universeId').equals(universeId).count(),
    db.media.where('universeId').equals(universeId).count(),
    db.words.where('universeId').equals(universeId).count(),
  ]);
  return `${u?.updatedAt}:${r}:${i}:${m}:${md}:${w}`;
}

function recordText(r: WorldRecord): string {
  const parts = [r.name, r.aliases.join(' '), r.summary, r.content, r.notes, r.tags.join(' ')];
  for (const v of Object.values(r.fields)) parts.push(fieldValueToText(v));
  for (const c of r.customFields) parts.push(c.label, fieldValueToText(c.value));
  return normalize(parts.join(' \n '));
}

export async function buildIndex(universeId: ID, ctx: TypeContext): Promise<SearchDoc[]> {
  const key = await cacheKey(universeId);
  const hit = cache.get(universeId);
  if (hit && hit.key === key) return hit.docs;
  const docs: SearchDoc[] = [];
  const names = new Map<string, string>();
  const records = await db.records.where('universeId').equals(universeId).toArray();
  for (const r of records) names.set(r.id, r.name);
  for (const r of records) {
    const t = resolveType(r.typeId, ctx);
    docs.push({
      id: r.id,
      kind: 'record',
      name: r.name,
      nameN: normalize(r.name + ' ' + r.aliases.join(' ')),
      typeId: r.typeId,
      typeLabel: (typeof r.fields.subtype === 'string' && r.fields.subtype) || t.label,
      moduleId: t.moduleId,
      snippet: r.summary || r.content.slice(0, 160),
      tags: r.tags,
      status: r.status,
      location: r.parentId ? names.get(r.parentId) : undefined,
      body: recordText(r) + ' ' + normalize(r.parentId ? names.get(r.parentId) ?? '' : '') + ' ' + normalize(RECORD_STATUS[r.status]?.label ?? ''),
      updatedAt: r.updatedAt,
    });
  }
  await db.ideas.where('universeId').equals(universeId).each((i) =>
    docs.push({
      id: i.id,
      kind: 'idea',
      name: i.title || i.text.slice(0, 60) || 'Ideia',
      nameN: normalize(i.title),
      typeLabel: 'Ideia',
      moduleId: 'ideas',
      snippet: i.text.slice(0, 160),
      tags: i.tags,
      status: i.status,
      body: normalize(`${i.title} ${i.text} ${i.notes} ${i.tags.join(' ')}`),
      updatedAt: i.updatedAt,
    }),
  );
  await db.maps.where('universeId').equals(universeId).each((m) =>
    docs.push({
      id: m.id,
      kind: 'map',
      name: m.name,
      nameN: normalize(m.name),
      typeLabel: 'Mapa',
      moduleId: 'geography',
      snippet: m.description,
      tags: [],
      body: normalize(`${m.name} ${m.description} ${m.elements.map((e) => e.label).join(' ')}`),
      updatedAt: m.updatedAt,
    }),
  );
  await db.media.where('universeId').equals(universeId).each((m) =>
    docs.push({
      id: m.id,
      kind: 'media',
      name: m.name,
      nameN: normalize(m.name),
      typeLabel: 'Mídia',
      moduleId: 'media',
      snippet: m.description,
      tags: m.tags,
      body: normalize(`${m.name} ${m.description} ${m.tags.join(' ')} ${m.folder} ${m.credits}`),
      updatedAt: m.createdAt,
    }),
  );
  await db.words.where('universeId').equals(universeId).each((w) =>
    docs.push({
      id: w.id,
      kind: 'word',
      name: w.word,
      nameN: normalize(w.word),
      typeLabel: `Palavra · ${names.get(w.languageId) ?? 'idioma'}`,
      moduleId: 'languages',
      snippet: w.translation,
      tags: [],
      body: normalize(`${w.word} ${w.translation} ${w.examples} ${w.notes}`),
      updatedAt: w.createdAt,
    }),
  );
  cache.set(universeId, { key, docs });
  return docs;
}

export function invalidateSearch(universeId?: ID) {
  if (universeId) cache.delete(universeId);
  else cache.clear();
}

/** Pesquisa com pontuação: nome > tags > resumo > conteúdo. Todas as palavras devem aparecer. */
export function searchDocs(docs: SearchDoc[], query: string, filters: SearchFilters = {}, limit = 60): SearchHit[] {
  const terms = tokenize(query);
  const hits: SearchHit[] = [];
  for (const d of docs) {
    if (filters.kinds && !filters.kinds.includes(d.kind)) continue;
    if (filters.moduleId && d.moduleId !== filters.moduleId) continue;
    if (filters.typeId && d.typeId !== filters.typeId) continue;
    if (filters.status && d.status !== filters.status) continue;
    if (filters.tag && !d.tags.some((t) => normalize(t) === normalize(filters.tag!))) continue;
    if (terms.length === 0) {
      hits.push({ doc: d, score: d.updatedAt / 1e13, matchedIn: '' });
      continue;
    }
    let score = 0;
    let ok = true;
    let matchedIn = 'conteúdo';
    for (const t of terms) {
      if (d.nameN.startsWith(t)) score += 12;
      else if (d.nameN.includes(t)) score += 8;
      else if (d.tags.some((x) => normalize(x).includes(t))) {
        score += 5;
        matchedIn = 'tags';
      } else if (d.body.includes(t)) score += 1;
      else {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    if (score >= 8 * terms.length) matchedIn = 'nome';
    if (d.nameN === normalize(query)) score += 20;
    hits.push({ doc: d, score, matchedIn });
  }
  hits.sort((a, b) => b.score - a.score || b.doc.updatedAt - a.doc.updatedAt);
  return hits.slice(0, limit);
}

// ───────── Histórico recente ─────────
export async function getRecentSearches(): Promise<string[]> {
  return ((await db.settings.get('recentSearches'))?.value as string[]) ?? [];
}

export async function pushRecentSearch(q: string): Promise<void> {
  const t = q.trim();
  if (t.length < 2) return;
  const cur = await getRecentSearches();
  await db.settings.put({ key: 'recentSearches', value: [t, ...cur.filter((x) => x !== t)].slice(0, 8) });
}
