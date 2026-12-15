/**
 * Cenário principal pedido na especificação (itens 1–13):
 * universo → planeta → continente → civilização → personagem → relações →
 * evento → persistência → exportação → importação em instalação limpa.
 */
import { describe, expect, it } from 'vitest';
import { db, resetDatabase } from '../src/database/db';
import { createRecord, updateRecord } from '../src/services/recordService';
import { createRelation } from '../src/services/relationService';
import { addMedia } from '../src/services/mediaService';
import { createUniverse } from '../src/services/universeService';
import { exportUniverseZip, importUniverseFile } from '../src/services/exportService';

describe('cenário completo', () => {
  it('cria, relaciona, persiste, exporta e importa um universo', async () => {
    // 1. Universo
    const u = await createUniverse({ name: 'Teralis', genre: 'Fantasia' });
    // imagem anexada
    const png = new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3])], { type: 'image/png' });
    const img = await addMedia(u.id, Object.assign(png, { name: 'capa.png' }));
    await db.universes.update(u.id, { coverMediaId: img.id });
    // 2. Planeta
    const planet = await createRecord({ universeId: u.id, typeId: 'planet', name: 'Teralis Prime', coverMediaId: img.id, gallery: [img.id] });
    // 3. Continente pertencente ao planeta
    const cont = await createRecord({ universeId: u.id, typeId: 'continent', name: 'Valdoria', parentId: planet.id });
    // 4. Civilização
    const civ = await createRecord({ universeId: u.id, typeId: 'civilization', name: 'Aurelianos' });
    // 5. Personagem
    const ch = await createRecord({ universeId: u.id, typeId: 'character', name: 'Lyra', fields: { birthDate: { year: 300 } } });
    // 6. Personagem ↔ civilização
    await createRelation({ universeId: u.id, sourceId: ch.id, targetId: civ.id, typeId: 'member-of' });
    // 7. Civilização ↔ continente
    await createRelation({ universeId: u.id, sourceId: civ.id, targetId: cont.id, typeId: 'located-in' });
    // 8. Evento
    const ev = await createRecord({ universeId: u.id, typeId: 'event', name: 'Guerra das Marés', date: { year: 320 } });
    // 9. Evento ↔ personagem
    await createRelation({ universeId: u.id, sourceId: ch.id, targetId: ev.id, typeId: 'participated-in' });
    await updateRecord(ch.id, { summary: 'Cartógrafa exilada.' });

    // 10. "Recarregar": fecha e reabre o mesmo banco
    const name = db.name;
    db.close();
    const reopened = resetDatabase(name);
    expect(await reopened.records.where('universeId').equals(u.id).count()).toBe(5);
    expect((await reopened.records.get(ch.id))?.summary).toBe('Cartógrafa exilada.');
    expect(await reopened.relations.where('universeId').equals(u.id).count()).toBe(3);

    // 11. Exportar
    const zip = await exportUniverseZip(u.id);
    expect(zip.size).toBeGreaterThan(100);

    // 12. Importar em instalação limpa
    const clean = resetDatabase(`clean-${Date.now()}`);
    expect(await clean.universes.count()).toBe(0);
    const imported = await importUniverseFile(zip);

    // 13. Relações e imagens continuam funcionando
    const recs = await clean.records.where('universeId').equals(imported.id).toArray();
    expect(recs).toHaveLength(5);
    const byName = new Map(recs.map((r) => [r.name, r]));
    const iPlanet = byName.get('Teralis Prime')!;
    const iCont = byName.get('Valdoria')!;
    const iChar = byName.get('Lyra')!;
    const iCiv = byName.get('Aurelianos')!;
    const iEv = byName.get('Guerra das Marés')!;
    expect(iCont.parentId).toBe(iPlanet.id);
    expect(iPlanet.id).not.toBe(planet.id); // IDs novos
    const rels = await clean.relations.where('universeId').equals(imported.id).toArray();
    expect(rels).toHaveLength(3);
    expect(rels.some((r) => r.sourceId === iChar.id && r.targetId === iCiv.id && r.typeId === 'member-of')).toBe(true);
    expect(rels.some((r) => r.sourceId === iCiv.id && r.targetId === iCont.id)).toBe(true);
    expect(rels.some((r) => r.sourceId === iChar.id && r.targetId === iEv.id)).toBe(true);
    const media = await clean.media.where('universeId').equals(imported.id).toArray();
    expect(media).toHaveLength(1);
    expect(iPlanet.coverMediaId).toBe(media[0].id);
    expect(iPlanet.gallery).toEqual([media[0].id]);
    expect(imported.coverMediaId).toBe(media[0].id);
    const bytes = new Uint8Array(await media[0].blob.arrayBuffer());
    expect(Array.from(bytes)).toEqual([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
    expect((iChar.fields.birthDate as { year: number }).year).toBe(300);
    expect(await clean.calendars.where('universeId').equals(imported.id).count()).toBe(1);
  });
});
