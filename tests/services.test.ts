/** Testes de unidade/integração dos serviços principais (sem interface). */
import { describe, expect, it } from 'vitest';
import { db } from '../src/database/db';
import { computeAlerts, matchesRule, resolveAlert } from '../src/services/consistencyService';
import { createDemoUniverse } from '../src/services/demoService';
import { exportFullBackup, importUniverseData, restoreFullBackup, validateUniverseExport, ImportError } from '../src/services/exportService';
import { convertIdeaToRecord, createIdea } from '../src/services/ideaService';
import { addMedia, deleteMedia, mediaUsage } from '../src/services/mediaService';
import { createRecord, deleteRecord, restoreVersion, updateRecord, wouldCreateCycle } from '../src/services/recordService';
import { createRelation } from '../src/services/relationService';
import { buildIndex, searchDocs } from '../src/services/searchService';
import { EMPTY_TYPE_CONTEXT } from '../src/services/typeService';
import { createUniverse, deleteUniverse, duplicateUniverse } from '../src/services/universeService';
import { addWord, createMap, generateWords } from '../src/services/worldService';
import { compareDates, definitelyBefore, formatFictDate } from '../src/utils/fictDate';
import type { FictCalendar } from '../src/types';

const png = (bytes: number[]) => Object.assign(new Blob([new Uint8Array([137, 80, 78, 71, ...bytes])], { type: 'image/png' }), { name: 'x.png' });

describe('datas fictícias', () => {
  const cal: FictCalendar = {
    id: 'c',
    universeId: 'u',
    name: 'Calendário',
    months: [{ name: 'Brumar', days: 30 }, { name: 'Solar', days: 30 }],
    weekdays: [],
    eras: [
      { id: 'a', name: 'Antes do Despertar', abbr: 'A.D.', startYear: -10000 },
      { id: 'b', name: 'Era do Despertar', abbr: 'E.D.', startYear: 0 },
    ],
    isDefault: true,
    notes: '',
    createdAt: 0,
  } as FictCalendar;
  it('ordena por ano, mês e dia', () => {
    expect(compareDates({ year: 10, month: 2 }, { year: 10, month: 1, day: 30 }, cal)).toBeGreaterThan(0);
    expect(compareDates({ year: -5 }, { year: 3 }, cal)).toBeLessThan(0);
  });
  it('considera incerteza antes de afirmar que algo veio antes', () => {
    expect(definitelyBefore({ year: 100 }, { year: 110 })).toBe(true);
    expect(definitelyBefore({ year: 100, uncertainty: 20 }, { year: 110 })).toBe(false);
  });
  it('formata com era e aproximação', () => {
    const s = formatFictDate({ year: 345, month: 1, day: 12, approx: true }, cal);
    expect(s).toContain('Brumar');
    expect(s).toContain('E.D.');
    expect(s.startsWith('c.')).toBe(true);
  });
});

describe('consistência', () => {
  it('encontra as inconsistências propositais do universo de demonstração', async () => {
    const u = await createDemoUniverse();
    const { alerts } = await computeAlerts(u.id);
    const levels = new Set(alerts.map((a) => a.level));
    expect(levels.has('conflict')).toBe(true);
    expect(alerts.some((a) => a.id.startsWith('biome:'))).toBe(true); // leviatã no deserto
    expect(alerts.some((a) => a.check === 'Regras')).toBe(true); // curandeira viola a regra
    expect(alerts.some((a) => a.id.startsWith('before-origin:'))).toBe(true); // bússola usada antes de inventada
    // resolver remove o alerta da lista em aberto, preservando a justificativa
    const target = alerts[0];
    await resolveAlert(u.id, target.id, 'exception', 'Explicado no capítulo 3');
    const after = await computeAlerts(u.id);
    expect(after.resolutions.get(target.id)?.justification).toBe('Explicado no capítulo 3');
  });
  it('detecta evento relacionado antes do nascimento', async () => {
    const u = await createUniverse({ name: 'T' });
    const ch = await createRecord({ universeId: u.id, typeId: 'character', name: 'Ana', fields: { birthDate: { year: 500 } } });
    const ev = await createRecord({ universeId: u.id, typeId: 'event', name: 'Batalha', date: { year: 450 } });
    await createRelation({ universeId: u.id, sourceId: ch.id, targetId: ev.id, typeId: 'participated-in' });
    const { alerts } = await computeAlerts(u.id);
    expect(alerts.some((a) => a.recordIds.includes(ch.id) && a.recordIds.includes(ev.id) && a.check === 'Cronologia')).toBe(true);
  });
  it('palavras-chave de regras aceitam alternativas', () => {
    expect(matchesRule('ela ressuscitou o rei com magia', ['ressusc|reviv', 'magia'])).toBe(true);
    expect(matchesRule('ela curou o rei', ['ressusc|reviv'])).toBe(false);
  });
});

describe('busca', () => {
  it('encontra por nome, apelido, campo e ignora acentos', async () => {
    const u = await createUniverse({ name: 'B' });
    await createRecord({ universeId: u.id, typeId: 'character', name: 'Íris Valen', aliases: ['A Cartógrafa'], fields: { occupation: 'navegadora' } });
    await createIdea({ universeId: u.id, text: 'Uma cidade dentro de um esqueleto' });
    const docs = await buildIndex(u.id, EMPTY_TYPE_CONTEXT);
    expect(searchDocs(docs, 'iris')[0]?.doc.name).toBe('Íris Valen');
    expect(searchDocs(docs, 'cartografa')[0]?.doc.name).toBe('Íris Valen');
    expect(searchDocs(docs, 'esqueleto')[0]?.doc.kind).toBe('idea');
    expect(searchDocs(docs, 'inexistente-xyz')).toHaveLength(0);
  });
});

describe('registros', () => {
  it('impede ciclos na hierarquia', async () => {
    const u = await createUniverse({ name: 'H' });
    const a = await createRecord({ universeId: u.id, typeId: 'planet', name: 'A' });
    const b = await createRecord({ universeId: u.id, typeId: 'continent', name: 'B', parentId: a.id });
    expect(await wouldCreateCycle(a.id, b.id)).toBe(true);
    expect(await wouldCreateCycle(b.id, a.id)).toBe(false);
  });
  it('exclusão remove relações, versões e vínculos de mapa e reparenta filhos', async () => {
    const u = await createUniverse({ name: 'D' });
    const planet = await createRecord({ universeId: u.id, typeId: 'planet', name: 'P' });
    const cont = await createRecord({ universeId: u.id, typeId: 'continent', name: 'C', parentId: planet.id });
    const city = await createRecord({ universeId: u.id, typeId: 'settlement', name: 'Cidade', parentId: cont.id });
    await createRelation({ universeId: u.id, sourceId: city.id, targetId: planet.id, typeId: 'related-to' });
    await updateRecord(cont.id, { summary: 'x' }, { forceVersion: true });
    const map = await createMap(u.id, { name: 'Mapa', subjectRecordId: cont.id });
    await db.maps.update(map.id, { elements: [{ id: 'e1', kind: 'marker', points: [[1, 1]], label: 'C', color: '#fff', layerId: map.layers[0].id, recordId: cont.id }] });
    await deleteRecord(cont.id);
    expect(await db.records.get(cont.id)).toBeUndefined();
    expect((await db.records.get(city.id))?.parentId).toBe(planet.id);
    expect(await db.versions.where('recordId').equals(cont.id).count()).toBe(0);
    const m = await db.maps.get(map.id);
    expect(m?.subjectRecordId).toBeUndefined();
    expect(m?.elements[0].recordId).toBeUndefined();
    expect(await db.relations.where('universeId').equals(u.id).count()).toBe(1);
  });
  it('restaura versão anterior', async () => {
    const u = await createUniverse({ name: 'V' });
    const r = await createRecord({ universeId: u.id, typeId: 'character', name: 'Original' });
    await updateRecord(r.id, { name: 'Alterado' }, { forceVersion: true });
    const versions = await db.versions.where('recordId').equals(r.id).toArray();
    expect(versions.length).toBeGreaterThan(0);
    await restoreVersion(versions[0].id);
    expect((await db.records.get(r.id))?.name).toBe('Original');
  });
});

describe('ideias', () => {
  it('converte ideia em registro preservando texto, imagens e vínculos', async () => {
    const u = await createUniverse({ name: 'I' });
    const ref = await createRecord({ universeId: u.id, typeId: 'settlement', name: 'Porto' });
    const img = await addMedia(u.id, png([9]));
    const idea = await createIdea({ universeId: u.id, title: 'Farol vivo', text: 'Um farol que é um animal', mediaIds: [img.id], relatedRecordIds: [ref.id], tags: ['mar'] });
    const r = await convertIdeaToRecord(idea.id, 'landmark', u.id);
    expect(r.name).toBe('Farol vivo');
    expect(r.coverMediaId).toBe(img.id);
    expect(r.tags).toEqual(['mar']);
    expect((await db.ideas.get(idea.id))?.status).toBe('incorporated');
    expect(await db.relations.where('sourceId').equals(r.id).count()).toBe(1);
  });
});

describe('mídia', () => {
  it('não duplica arquivos idênticos e limpa referências ao excluir', async () => {
    const u = await createUniverse({ name: 'M' });
    const a = await addMedia(u.id, png([1, 2, 3]));
    const b = await addMedia(u.id, png([1, 2, 3]));
    const c = await addMedia(u.id, png([1, 2, 4]));
    expect(b.id).toBe(a.id);
    expect(c.id).not.toBe(a.id);
    const r = await createRecord({ universeId: u.id, typeId: 'object', name: 'Espada', coverMediaId: a.id, gallery: [a.id, c.id] });
    expect(await mediaUsage(a.id, u.id)).toHaveLength(1);
    await deleteMedia(a.id);
    const after = await db.records.get(r.id);
    expect(after?.coverMediaId).toBeUndefined();
    expect(after?.gallery).toEqual([c.id]);
  });
});

describe('línguas', () => {
  it('gerador de palavras é determinístico por semente e respeita os fonemas', () => {
    const a = generateWords('k t r', 'a e', 'CV CVC', 10, 2, 0.42);
    const b = generateWords('k t r', 'a e', 'CV CVC', 10, 2, 0.42);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(0);
    for (const w of a) expect(w).toMatch(/^[ktrae]+$/);
  });
  it('palavras são exportadas e importadas com o universo', async () => {
    const u = await createUniverse({ name: 'L' });
    const lang = await createRecord({ universeId: u.id, typeId: 'language', name: 'Alto Valdoriano' });
    await addWord({ universeId: u.id, languageId: lang.id, word: 'kara', translation: 'mar' });
    const copy = await duplicateUniverse(u.id, 'Cópia');
    const newLang = await db.records.where('[universeId+typeId]').equals([copy.id, 'language']).first();
    const words = await db.words.where('languageId').equals(newLang!.id).toArray();
    expect(words.map((w) => w.word)).toEqual(['kara']);
  });
});

describe('backup e importação', () => {
  it('rejeita arquivos inválidos com mensagem clara', () => {
    expect(() => validateUniverseExport({ foo: 1 })).toThrow(ImportError);
    expect(() => validateUniverseExport({ format: 'atlas-universe', version: 999, universe: {} })).toThrow();
  });
  it('backup completo restaura tudo após apagar (substituir) e mescla sem conflito', async () => {
    const u1 = await createUniverse({ name: 'Um' });
    await createRecord({ universeId: u1.id, typeId: 'planet', name: 'Planeta 1' });
    const u2 = await createUniverse({ name: 'Dois' });
    await createRecord({ universeId: u2.id, typeId: 'planet', name: 'Planeta 2' });
    const zip = await exportFullBackup();
    await deleteUniverse(u1.id);
    await deleteUniverse(u2.id);
    expect(await db.universes.count()).toBe(0);
    expect(await restoreFullBackup(zip, 'replace')).toBe(2);
    expect(await db.universes.get(u1.id)).toBeDefined(); // IDs preservados ao substituir
    expect(await db.records.count()).toBe(2);
    expect(await restoreFullBackup(zip, 'merge')).toBe(2);
    expect(await db.universes.count()).toBe(4); // mesclar cria cópias com IDs novos
    expect(await db.records.count()).toBe(4);
  });
  it('importação gera IDs novos e mantém as ligações internas', async () => {
    const u = await createUniverse({ name: 'X' });
    const a = await createRecord({ universeId: u.id, typeId: 'planet', name: 'A' });
    const b = await createRecord({ universeId: u.id, typeId: 'continent', name: 'B', parentId: a.id });
    await createRelation({ universeId: u.id, sourceId: b.id, targetId: a.id, typeId: 'located-in' });
    const { exportUniverseData } = await import('../src/services/exportService');
    const data = await exportUniverseData(u.id);
    const imported = await importUniverseData(data);
    expect(imported.id).not.toBe(u.id);
    const recs = await db.records.where('universeId').equals(imported.id).toArray();
    const na = recs.find((r) => r.name === 'A')!;
    const nb = recs.find((r) => r.name === 'B')!;
    expect(na.id).not.toBe(a.id);
    expect(nb.parentId).toBe(na.id);
    const rel = await db.relations.where('universeId').equals(imported.id).first();
    expect([rel?.sourceId, rel?.targetId]).toEqual([nb.id, na.id]);
  });
});
