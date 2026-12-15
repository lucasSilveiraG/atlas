import { db } from '../database/db';
import type { ID, MediaAsset } from '../types';
import { uid } from '../utils/id';
import { track } from './saveStatus';

export const MAX_FILE_BYTES = 50 * 1024 * 1024;
const THUMB_SIZE = 360;

export const ACCEPTED_MEDIA = 'image/*,application/pdf,audio/*,text/plain,text/markdown,.md';

/** Gera miniatura WebP/PNG de uma imagem (somente no navegador). */
async function makeThumbnail(blob: Blob): Promise<{ thumb?: Blob; width?: number; height?: number }> {
  if (typeof document === 'undefined' || typeof createImageBitmap === 'undefined') return {};
  if (!blob.type.startsWith('image/') || blob.type === 'image/svg+xml') {
    if (blob.type === 'image/svg+xml') return {};
    return {};
  }
  try {
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, THUMB_SIZE / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { width: bmp.width, height: bmp.height };
    ctx.drawImage(bmp, 0, 0, w, h);
    const thumb = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', 0.82));
    const out = { thumb: thumb ?? undefined, width: bmp.width, height: bmp.height };
    bmp.close();
    return out;
  } catch {
    return {};
  }
}

async function sameBytes(a: Blob, b: Blob): Promise<boolean> {
  if (a.size !== b.size) return false;
  const [x, y] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()]);
  const va = new Uint8Array(x);
  const vb = new Uint8Array(y);
  for (let i = 0; i < va.length; i++) if (va[i] !== vb[i]) return false;
  return true;
}

/** Procura no universo um arquivo com o mesmo conteúdo (evita duplicar mídias). */
export async function findDuplicateMedia(universeId: ID, file: Blob): Promise<MediaAsset | undefined> {
  const candidates = await db.media.where('universeId').equals(universeId).filter((m) => m.size === file.size).toArray();
  for (const c of candidates) if (await sameBytes(c.blob, file)) return c;
  return undefined;
}

export async function addMedia(
  universeId: ID,
  file: Blob & { name?: string },
  meta: Partial<Pick<MediaAsset, 'folder' | 'tags' | 'description' | 'credits' | 'origin' | 'name'>> = {},
): Promise<MediaAsset> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`Arquivo muito grande (${Math.round(file.size / 1024 / 1024)} MB). O limite por arquivo é 50 MB.`);
  }
  const existing = await findDuplicateMedia(universeId, file);
  if (existing) return existing;
  const extra = await makeThumbnail(file);
  const asset: MediaAsset = {
    id: uid(),
    universeId,
    name: meta.name ?? file.name ?? 'arquivo',
    mime: file.type || 'application/octet-stream',
    size: file.size,
    blob: file,
    folder: meta.folder ?? 'Geral',
    tags: meta.tags ?? [],
    description: meta.description ?? '',
    credits: meta.credits ?? '',
    origin: meta.origin ?? '',
    createdAt: Date.now(),
    ...extra,
  };
  await track(db.media.add(asset));
  return asset;
}

export async function updateMedia(id: ID, patch: Partial<MediaAsset>): Promise<void> {
  await track(db.media.update(id, patch));
}

/** Onde uma mídia é usada (registros, mapas, universo, ideias). */
export async function mediaUsage(id: ID, universeId: ID): Promise<string[]> {
  const out: string[] = [];
  const u = await db.universes.get(universeId);
  if (u?.coverMediaId === id) out.push('Capa do universo');
  if (u?.iconMediaId === id) out.push('Ícone do universo');
  await db.records
    .where('universeId')
    .equals(universeId)
    .each((r) => {
      if (r.coverMediaId === id) out.push(`Capa de "${r.name}"`);
      else if (r.gallery.includes(id)) out.push(`Galeria de "${r.name}"`);
    });
  await db.maps
    .where('universeId')
    .equals(universeId)
    .each((m) => {
      if (m.baseMediaId === id) out.push(`Base do mapa "${m.name}"`);
    });
  await db.ideas
    .where('universeId')
    .equals(universeId)
    .each((i) => {
      if (i.mediaIds.includes(id)) out.push(`Ideia "${i.title || 'sem título'}"`);
    });
  return out;
}

/** Remove a mídia e todas as referências a ela. */
export async function deleteMedia(id: ID): Promise<void> {
  const m = await db.media.get(id);
  if (!m) return;
  await track(
    db.transaction('rw', [db.media, db.records, db.maps, db.universes, db.ideas], async () => {
      await db.records
        .where('universeId')
        .equals(m.universeId)
        .filter((r) => r.coverMediaId === id || r.gallery.includes(id))
        .modify((r) => {
          if (r.coverMediaId === id) r.coverMediaId = undefined;
          r.gallery = r.gallery.filter((g) => g !== id);
        });
      await db.maps.where('universeId').equals(m.universeId).filter((x) => x.baseMediaId === id).modify({ baseMediaId: undefined });
      await db.ideas.where('universeId').equals(m.universeId).filter((x) => x.mediaIds.includes(id)).modify((x) => {
        x.mediaIds = x.mediaIds.filter((g) => g !== id);
      });
      const u = await db.universes.get(m.universeId);
      if (u && (u.coverMediaId === id || u.iconMediaId === id)) {
        await db.universes.update(u.id, {
          coverMediaId: u.coverMediaId === id ? undefined : u.coverMediaId,
          iconMediaId: u.iconMediaId === id ? undefined : u.iconMediaId,
        });
      }
      await db.media.delete(id);
    }),
  );
}

export async function storageEstimate(): Promise<{ usage: number; quota: number; persisted: boolean } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  const est = await navigator.storage.estimate();
  const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
  return { usage: est.usage ?? 0, quota: est.quota ?? 0, persisted };
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  return navigator.storage.persist();
}

export function mediaKind(mime: string): 'image' | 'pdf' | 'audio' | 'text' | 'other' {
  if (mime.startsWith('image/')) return 'image';
  if (mime === 'application/pdf') return 'pdf';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('text/')) return 'text';
  return 'other';
}
