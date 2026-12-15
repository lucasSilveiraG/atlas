import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { DATA_FORMAT_VERSION, db, UNIVERSE_TABLES, type UniverseTable } from '../database/db';
import type { ID, MediaAsset, Universe } from '../types';
import { uid } from '../utils/id';
import { slugify } from '../utils/text';
import { recordToMarkdown, universeIndexMarkdown } from './markdownService';
import { track } from './saveStatus';
import { loadTypeContext, resolveType } from './typeService';

/**
 * Formato de exportação do ATLAS (versão DATA_FORMAT_VERSION).
 * Documentado em docs/backup-e-restauracao.md.
 */
export type MediaMeta = Omit<MediaAsset, 'blob' | 'thumb'> & { file: string; thumbFile?: string; dataUrl?: string };

export interface UniverseExport {
  format: 'atlas-universe';
  version: number;
  exportedAt: string;
  app: string;
  universe: Universe;
  tables: Record<Exclude<UniverseTable, 'media'>, unknown[]>;
  media: MediaMeta[];
  /** Blobs em memória (não serializado em JSON). Chave = id da mídia. */
  blobs?: Record<string, { blob: Blob; thumb?: Blob }>;
}

export interface BackupExport {
  format: 'atlas-backup';
  version: number;
  exportedAt: string;
  app: string;
  universes: string[]; // caminhos dos pacotes dentro do ZIP
  settings: { key: string; value: unknown }[];
}

export const APP_ID = 'ATLAS 0.1.0';

function extFromMime(mime: string, name: string): string {
  const fromName = name.includes('.') ? name.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '') : '';
  if (fromName) return fromName;
  const map: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'application/pdf': 'pdf', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'text/plain': 'txt' };
  return map[mime] ?? 'bin';
}

/** Lê todos os dados de um universo para memória (inclui blobs de mídia). */
export async function exportUniverseData(universeId: ID): Promise<UniverseExport> {
  const universe = await db.universes.get(universeId);
  if (!universe) throw new Error('Universo não encontrado.');
  const tables = {} as UniverseExport['tables'];
  for (const t of UNIVERSE_TABLES) {
    if (t === 'media') continue;
    tables[t] = await (db[t] as unknown as { where: (k: string) => { equals: (v: string) => { toArray: () => Promise<unknown[]> } } })
      .where('universeId')
      .equals(universeId)
      .toArray();
  }
  const mediaRows = await db.media.where('universeId').equals(universeId).toArray();
  const blobs: NonNullable<UniverseExport['blobs']> = {};
  const media: MediaMeta[] = mediaRows.map((m) => {
    const { blob, thumb, ...meta } = m;
    blobs[m.id] = { blob, thumb };
    const ext = extFromMime(m.mime, m.name);
    return { ...meta, file: `media/${m.id}.${ext}`, thumbFile: thumb ? `media/thumbs/${m.id}.webp` : undefined };
  });
  return {
    format: 'atlas-universe',
    version: DATA_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    app: APP_ID,
    universe,
    tables,
    media,
    blobs,
  };
}

async function blobToU8(b: Blob): Promise<Uint8Array> {
  return new Uint8Array(await b.arrayBuffer());
}

/** Monta os arquivos do pacote de um universo (usado em ZIP individual e no backup completo). */
async function universeFiles(data: UniverseExport, prefix = ''): Promise<Zippable> {
  const files: Zippable = {};
  const { blobs, ...serializable } = data;
  files[`${prefix}universe.json`] = strToU8(JSON.stringify(serializable, null, 2));
  for (const m of data.media) {
    const b = blobs?.[m.id];
    if (!b) continue;
    files[`${prefix}${m.file}`] = [await blobToU8(b.blob), { level: 0 }];
    if (b.thumb && m.thumbFile) files[`${prefix}${m.thumbFile}`] = [await blobToU8(b.thumb), { level: 0 }];
  }
  // Documentos em Markdown, organizados por tipo
  const ctx = {
    customTypes: data.tables.customTypes as never[],
    extensions: data.tables.fieldExtensions as never[],
  };
  const records = data.tables.records as import('../types').WorldRecord[];
  const relations = data.tables.relations as import('../types').Relationship[];
  const byId = new Map(records.map((r) => [r.id, r]));
  const relTypes = data.tables.relationTypes as import('../types').RelationType[];
  const calendars = data.tables.calendars as import('../types').FictCalendar[];
  for (const r of records) {
    const type = resolveType(r.typeId, ctx);
    const md = recordToMarkdown(r, { type, relations, byId, relationTypes: relTypes, calendar: calendars.find((c) => c.isDefault) ?? calendars[0], media: data.media });
    files[`${prefix}documentos/${slugify(type.plural)}/${slugify(r.name)}-${r.id.slice(0, 6)}.md`] = strToU8(md);
  }
  files[`${prefix}documentos/LEIA-ME.md`] = strToU8(universeIndexMarkdown(data.universe, records, ctx));
  return files;
}

/** Gera o pacote ZIP completo de um universo (dados + mídia + Markdown). */
export async function exportUniverseZip(universeId: ID): Promise<Blob> {
  const data = await exportUniverseData(universeId);
  const files = await universeFiles(data);
  files['LEIA-ME.txt'] = strToU8(
    `Pacote ATLAS — ${data.universe.name}\nExportado em ${data.exportedAt}\n\n` +
      `universe.json  → todos os dados estruturados (formato ${data.format} v${data.version})\n` +
      `media/         → imagens, mapas e anexos originais (${data.media.length} arquivo(s))\n` +
      `documentos/    → fichas em Markdown legíveis em qualquer editor\n\n` +
      `Para restaurar: ATLAS → Configurações → Importar universo.\n`,
  );
  const zipped = zipSync(files, { level: 6 });
  return new Blob([zipped as BlobPart], { type: 'application/zip' });
}

/** Exporta um JSON único com tudo, incluindo mídia em base64 (pode ser grande). */
export async function exportUniverseJson(universeId: ID, includeMedia = true): Promise<Blob> {
  const data = await exportUniverseData(universeId);
  const { blobs, ...rest } = data;
  if (includeMedia && blobs) {
    for (const m of rest.media) {
      const b = blobs[m.id];
      if (b) m.dataUrl = await blobToDataUrl(b.blob);
    }
  }
  return new Blob([JSON.stringify(rest, null, 2)], { type: 'application/json' });
}

async function blobToDataUrl(b: Blob): Promise<string> {
  const u8 = await blobToU8(b);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) bin += String.fromCharCode(...u8.subarray(i, i + chunk));
  return `data:${b.type || 'application/octet-stream'};base64,${btoa(bin)}`;
}

function dataUrlToBlob(url: string): Blob {
  const [head, body] = url.split(',');
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? 'application/octet-stream';
  const bin = atob(body);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: mime });
}

// ───────────────────────── Validação ─────────────────────────

export class ImportError extends Error {}

export function validateUniverseExport(raw: unknown): UniverseExport {
  if (!raw || typeof raw !== 'object') throw new ImportError('Arquivo inválido: o conteúdo não é um objeto JSON.');
  const d = raw as Partial<UniverseExport>;
  if (d.format !== 'atlas-universe') throw new ImportError('Este arquivo não é um universo exportado pelo ATLAS.');
  if (typeof d.version !== 'number') throw new ImportError('Versão do formato ausente.');
  if (d.version > DATA_FORMAT_VERSION)
    throw new ImportError(`Este arquivo foi criado por uma versão mais nova do ATLAS (formato v${d.version}). Atualize o aplicativo.`);
  if (!d.universe || typeof d.universe.id !== 'string' || typeof d.universe.name !== 'string')
    throw new ImportError('Dados do universo ausentes ou corrompidos.');
  if (!d.tables || typeof d.tables !== 'object') throw new ImportError('Tabelas de dados ausentes.');
  const tables = d.tables as Record<string, unknown>;
  for (const t of UNIVERSE_TABLES) {
    if (t === 'media') continue;
    if (tables[t] === undefined) tables[t] = [];
    if (!Array.isArray(tables[t])) throw new ImportError(`Tabela "${t}" corrompida.`);
  }
  const records = tables.records as { id?: unknown; name?: unknown; typeId?: unknown }[];
  for (const r of records) {
    if (typeof r.id !== 'string' || typeof r.name !== 'string' || typeof r.typeId !== 'string')
      throw new ImportError('Há registros sem identificador, nome ou tipo.');
  }
  if (!Array.isArray(d.media)) d.media = [];
  return migrateExport(d as UniverseExport);
}

/** Migrações do formato de exportação (v1 é a atual). */
function migrateExport(d: UniverseExport): UniverseExport {
  // Exemplo para versões futuras: if (d.version < 2) { ...transformar...; d.version = 2; }
  return d;
}

// ───────────────────────── Importação ─────────────────────────

/** Substitui recursivamente strings que sejam IDs conhecidos. Ignora Blobs. */
function remapDeep<T>(value: T, map: Map<string, string>): T {
  if (typeof value === 'string') return (map.get(value) ?? value) as T;
  if (Array.isArray(value)) return value.map((v) => remapDeep(v, map)) as T;
  if (value && typeof value === 'object' && !(value instanceof Blob)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = remapDeep(v, map);
    return out as T;
  }
  return value;
}

function replaceIdsInString(s: string, map: Map<string, string>): string {
  let out = s;
  for (const [a, b] of map) if (out.includes(a)) out = out.split(a).join(b);
  return out;
}

/**
 * Importa os dados de um universo. Por padrão gera IDs novos para tudo
 * (permite importar o mesmo pacote várias vezes sem conflitos) e preserva
 * todas as relações e referências internas.
 */
export async function importUniverseData(data: UniverseExport, opts: { keepIds?: boolean } = {}): Promise<Universe> {
  const idMap = new Map<string, string>();
  const collect = (id: unknown) => {
    if (typeof id === 'string' && !idMap.has(id)) idMap.set(id, opts.keepIds ? id : uid());
  };
  collect(data.universe.id);
  for (const t of UNIVERSE_TABLES) {
    if (t === 'media' || t === 'fieldExtensions' || t === 'alertResolutions') continue;
    for (const row of data.tables[t] as { id: string }[]) collect(row.id);
  }
  for (const m of data.media) collect(m.id);

  if (opts.keepIds) {
    const exists = await db.universes.get(data.universe.id);
    if (exists) throw new ImportError(`O universo "${exists.name}" já existe. Exclua-o antes de restaurar com os mesmos IDs.`);
  }

  const now = Date.now();
  const universe: Universe = { ...remapDeep(data.universe, idMap), updatedAt: now, archived: data.universe.archived ?? false };
  const tableRows: Partial<Record<UniverseTable, unknown[]>> = {};
  for (const t of UNIVERSE_TABLES) {
    if (t === 'media') continue;
    let rows = remapDeep(data.tables[t] as Record<string, unknown>[], idMap);
    if (t === 'fieldExtensions' || t === 'alertResolutions') {
      rows = rows.map((r) => ({ ...r, id: replaceIdsInString(String(r.id), idMap) }));
    }
    tableRows[t] = rows;
  }

  const mediaRows: MediaAsset[] = [];
  for (const m of data.media) {
    const b = data.blobs?.[m.id];
    let blob = b?.blob;
    if (!blob && m.dataUrl) blob = dataUrlToBlob(m.dataUrl);
    if (!blob) continue; // mídia ausente: referência será limpa abaixo
    const { file: _f, thumbFile: _t, dataUrl: _d, ...meta } = m;
    void _f; void _t; void _d;
    mediaRows.push({ ...remapDeep(meta, idMap), blob, thumb: b?.thumb } as MediaAsset);
  }

  // Remove referências a mídias que não vieram no pacote.
  const mediaIds = new Set(mediaRows.map((m) => m.id));
  const cleanMedia = (id?: string) => (id && mediaIds.has(id) ? id : undefined);
  universe.coverMediaId = cleanMedia(universe.coverMediaId);
  universe.iconMediaId = cleanMedia(universe.iconMediaId);
  for (const r of (tableRows.records ?? []) as import('../types').WorldRecord[]) {
    r.coverMediaId = cleanMedia(r.coverMediaId);
    r.gallery = (r.gallery ?? []).filter((g) => mediaIds.has(g));
  }

  const allTables = [db.universes, ...UNIVERSE_TABLES.map((t) => db[t])];
  await track(
    db.transaction('rw', allTables, async () => {
      await db.universes.add(universe);
      for (const t of UNIVERSE_TABLES) {
        if (t === 'media') continue;
        const rows = tableRows[t] ?? [];
        if (rows.length) await (db[t] as unknown as { bulkAdd: (r: unknown[]) => Promise<unknown> }).bulkAdd(rows);
      }
      if (mediaRows.length) await db.media.bulkAdd(mediaRows);
    }),
  );
  return universe;
}

/** Lê um arquivo (.zip ou .json) exportado pelo ATLAS e o importa. */
export async function importUniverseFile(file: Blob & { name?: string }): Promise<Universe> {
  const u8 = new Uint8Array(await file.arrayBuffer());
  const isZip = u8[0] === 0x50 && u8[1] === 0x4b;
  if (!isZip) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(new TextDecoder().decode(u8));
    } catch {
      throw new ImportError('O arquivo não é um ZIP nem um JSON válido.');
    }
    return importUniverseData(validateUniverseExport(parsed));
  }
  const files = safeUnzip(u8);
  if (files['backup.json']) throw new ImportError('Este é um backup completo. Use "Restaurar backup" em Configurações.');
  return importUniverseData(await readUniversePackage(files, ''));
}

const MAX_ENTRY_BYTES = 200 * 1024 * 1024;
const MAX_TOTAL_BYTES = 2 * 1024 * 1024 * 1024;

/** Descompacta com limites de tamanho (proteção contra "ZIP bomb"). */
function safeUnzip(u8: Uint8Array): Record<string, Uint8Array> {
  let total = 0;
  let tooBig = '';
  let out: Record<string, Uint8Array>;
  try {
    out = unzipSync(u8, {
      filter: (f) => {
        total += f.originalSize;
        if (f.originalSize > MAX_ENTRY_BYTES || total > MAX_TOTAL_BYTES) tooBig = f.name;
        return !tooBig;
      },
    });
  } catch {
    throw new ImportError('Não foi possível abrir o ZIP (arquivo corrompido?).');
  }
  if (tooBig) throw new ImportError(`O pacote contém um arquivo grande demais para importar com segurança (${tooBig}).`);
  return out;
}

async function readUniversePackage(files: Record<string, Uint8Array>, prefix: string): Promise<UniverseExport> {
  const json = files[`${prefix}universe.json`];
  if (!json) throw new ImportError('universe.json não encontrado no pacote.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(strFromU8(json));
  } catch {
    throw new ImportError('universe.json está corrompido.');
  }
  const data = validateUniverseExport(parsed);
  data.blobs = {};
  const missing: string[] = [];
  for (const m of data.media) {
    const f = files[`${prefix}${m.file}`];
    if (!f) {
      missing.push(m.name);
      continue;
    }
    const thumb = m.thumbFile ? files[`${prefix}${m.thumbFile}`] : undefined;
    data.blobs[m.id] = {
      blob: new Blob([f as BlobPart], { type: m.mime }),
      thumb: thumb ? new Blob([thumb as BlobPart], { type: 'image/webp' }) : undefined,
    };
  }
  if (missing.length) console.warn('[ATLAS] Mídias ausentes no pacote:', missing);
  return data;
}

// ───────────────────────── Backup completo ─────────────────────────

export async function exportFullBackup(): Promise<Blob> {
  const universes = await db.universes.toArray();
  const files: Zippable = {};
  const paths: string[] = [];
  for (const u of universes) {
    const prefix = `universos/${slugify(u.name)}-${u.id.slice(0, 8)}/`;
    const data = await exportUniverseData(u.id);
    Object.assign(files, await universeFiles(data, prefix));
    paths.push(prefix);
  }
  const settings = (await db.settings.toArray()).filter((s) => s.key !== 'recentSearches');
  const manifest: BackupExport = {
    format: 'atlas-backup',
    version: DATA_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    app: APP_ID,
    universes: paths,
    settings,
  };
  files['backup.json'] = strToU8(JSON.stringify(manifest, null, 2));
  const zipped = zipSync(files, { level: 6 });
  await db.settings.put({ key: 'lastBackupAt', value: Date.now() });
  return new Blob([zipped as BlobPart], { type: 'application/zip' });
}

/**
 * Restaura um backup completo.
 * mode "replace": apaga TODOS os dados locais e restaura com os IDs originais.
 * mode "merge": adiciona os universos do backup como cópias novas.
 */
export async function restoreFullBackup(file: Blob, mode: 'replace' | 'merge'): Promise<number> {
  const files = safeUnzip(new Uint8Array(await file.arrayBuffer()));
  const manifestRaw = files['backup.json'];
  if (!manifestRaw) throw new ImportError('backup.json não encontrado: este arquivo não é um backup completo do ATLAS.');
  const manifest = JSON.parse(strFromU8(manifestRaw)) as BackupExport;
  if (manifest.format !== 'atlas-backup') throw new ImportError('Formato de backup desconhecido.');
  if (manifest.version > DATA_FORMAT_VERSION) throw new ImportError('Backup criado por uma versão mais nova do ATLAS.');
  // Valida todos os pacotes antes de apagar qualquer coisa.
  const packages: UniverseExport[] = [];
  for (const p of manifest.universes) packages.push(await readUniversePackage(files, p));
  if (mode === 'replace') {
    await db.transaction('rw', db.tables, async () => {
      for (const t of db.tables) await t.clear();
    });
    for (const s of manifest.settings ?? []) await db.settings.put(s);
  }
  for (const pkg of packages) await importUniverseData(pkg, { keepIds: mode === 'replace' });
  return packages.length;
}

/** Dispara o download de um Blob no navegador. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function exportFilename(name: string, ext: string): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `atlas-${slugify(name)}-${stamp}.${ext}`;
}

/** Exporta um único registro em JSON (com suas relações diretas). */
export async function exportRecordJson(recordId: ID): Promise<Blob> {
  const r = await db.records.get(recordId);
  if (!r) throw new Error('Registro não encontrado.');
  const relations = [
    ...(await db.relations.where('sourceId').equals(recordId).toArray()),
    ...(await db.relations.where('targetId').equals(recordId).toArray()),
  ];
  return new Blob([JSON.stringify({ format: 'atlas-record', version: DATA_FORMAT_VERSION, record: r, relations }, null, 2)], { type: 'application/json' });
}

export async function exportRecordMarkdown(recordId: ID): Promise<Blob> {
  const r = await db.records.get(recordId);
  if (!r) throw new Error('Registro não encontrado.');
  const ctx = await loadTypeContext(r.universeId);
  const relations = [
    ...(await db.relations.where('sourceId').equals(recordId).toArray()),
    ...(await db.relations.where('targetId').equals(recordId).toArray()),
  ];
  const ids = new Set(relations.flatMap((x) => [x.sourceId, x.targetId]));
  if (r.parentId) ids.add(r.parentId);
  const others = await db.records.bulkGet([...ids]);
  const byId = new Map(others.filter(Boolean).map((x) => [x!.id, x!]));
  const relTypes = await db.relationTypes.where('universeId').equals(r.universeId).toArray();
  const cal = await db.calendars.where('universeId').equals(r.universeId).first();
  return new Blob([recordToMarkdown(r, { type: resolveType(r.typeId, ctx), relations, byId, relationTypes: relTypes, calendar: cal })], { type: 'text/markdown' });
}
