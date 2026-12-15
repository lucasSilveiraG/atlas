import { db } from '../database/db';
import type { ID, Idea, WorldRecord } from '../types';
import { uid } from '../utils/id';
import { createRecord } from './recordService';
import { createRelation } from './relationService';
import { track } from './saveStatus';

export async function createIdea(input: Partial<Idea> & { text: string }): Promise<Idea> {
  const now = Date.now();
  const idea: Idea = {
    title: '',
    tags: [],
    status: 'new',
    mediaIds: [],
    relatedRecordIds: [],
    notes: '',
    ...input,
    id: uid(),
    createdAt: now,
    updatedAt: now,
  };
  await track(db.ideas.add(idea));
  return idea;
}

export async function updateIdea(id: ID, patch: Partial<Idea>): Promise<void> {
  await track(db.ideas.update(id, { ...patch, updatedAt: Date.now() }));
}

export async function deleteIdea(id: ID): Promise<void> {
  await track(db.ideas.delete(id));
}

/**
 * Transforma uma ideia em registro de qualquer tipo. A ideia é preservada
 * (status "incorporada") e o novo registro recebe o texto, as imagens e
 * relações "Relacionado a" com os registros que a ideia citava.
 */
export async function convertIdeaToRecord(ideaId: ID, typeId: string, universeId: ID, name?: string): Promise<WorldRecord> {
  const idea = await db.ideas.get(ideaId);
  if (!idea) throw new Error('Ideia não encontrada.');
  const firstLine = idea.text.split('\n')[0].slice(0, 80);
  const record = await createRecord({
    universeId,
    typeId,
    name: name?.trim() || idea.title || firstLine || 'Nova ideia',
    summary: idea.title ? idea.text.slice(0, 280) : '',
    content: idea.text,
    tags: idea.tags,
    gallery: idea.mediaIds,
    coverMediaId: idea.mediaIds[0],
    notes: idea.notes ? `Da ideia original: ${idea.notes}` : '',
    status: 'idea',
    canon: 'unapproved',
  });
  for (const rid of idea.relatedRecordIds) {
    try {
      await createRelation({ universeId, sourceId: record.id, targetId: rid, typeId: 'related-to', note: 'Herdado da ideia de origem' });
    } catch {
      /* relação duplicada/ inválida: ignora */
    }
  }
  await updateIdea(ideaId, { status: 'incorporated', convertedRecordId: record.id, universeId });
  return record;
}
