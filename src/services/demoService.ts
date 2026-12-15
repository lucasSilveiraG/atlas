import { db } from '../database/db';
import type { FictDate, ID, Universe } from '../types';
import { shortId } from '../utils/id';
import { createIdea } from './ideaService';
import { createRecord } from './recordService';
import { createRelation } from './relationService';
import { createUniverse } from './universeService';
import { addWord, createMap, createRule } from './worldService';

/**
 * Cria um universo de DEMONSTRAÇÃO (marcado com isDemo e tag "demonstração").
 * Todo o conteúdo é fictício e pode ser apagado excluindo o universo.
 */
export async function createDemoUniverse(): Promise<Universe> {
  const u = await createUniverse({
    name: 'Teralis (demonstração)',
    description:
      'Universo de exemplo para explorar o ATLAS: um mundo de marés vivas, cidades sobre ossadas colossais e uma magia que cobra memórias. Apague-o quando quiser começar do zero.',
    genre: 'Fantasia',
    style: 'Fantasia náutica, tom melancólico',
    categories: ['Exemplo'],
    tags: ['demonstração'],
    status: 'growing',
    isDemo: true,
    enabledModules: ['overview', 'ideas', 'universe', 'cosmology', 'astronomy', 'geography', 'nature', 'species', 'peoples', 'cultures', 'languages', 'religions', 'politics', 'technology', 'magic', 'characters', 'organizations', 'history', 'objects', 'projects', 'connections', 'consistency', 'media'],
  });
  const U = u.id;
  const cal = await db.calendars.where('universeId').equals(U).first();
  if (cal) {
    await db.calendars.update(cal.id, {
      name: 'Calendário das Marés',
      months: ['Brumar', 'Salgar', 'Vazante', 'Cheiar', 'Lumen', 'Âmbar', 'Ventar', 'Ruína', 'Silêncio', 'Retorno'].map((name) => ({ name, days: 36 })),
      weekdays: ['Primadia', 'Ondadia', 'Ventodia', 'Pedradia', 'Fogodia', 'Repouso'],
      eras: [
        { id: shortId(), name: 'Era das Sete Luas', abbr: 'E.S.L.', startYear: -1200 },
        { id: shortId(), name: 'Era do Vidro', abbr: 'E.V.', startYear: 0 },
        { id: shortId(), name: 'Era das Marés Partidas', abbr: 'E.M.P.', startYear: 600 },
      ],
      notes: 'Ano de 360 dias. A Era do Vidro começa com a Queda das Sete Luas.',
    });
  }
  const d = (year: number, extra: Partial<FictDate> = {}): FictDate => ({ year, calendarId: cal?.id, ...extra });
  const rec = (typeId: string, name: string, extra: Record<string, unknown> = {}) =>
    createRecord({ universeId: U, typeId, name, tags: ['demonstração'], status: 'development', ...extra });
  const rel = (a: ID, typeId: string, b: ID, extra: Record<string, unknown> = {}) => createRelation({ universeId: U, sourceId: a, targetId: b, typeId, ...extra });

  const cosmos = await rec('cosmos', 'O Grande Tear', { summary: 'O universo é um tecido de marés entrelaçadas; cada estrela é um nó.', status: 'canon', canon: 'canon', fields: { subtype: 'Universo', origin: 'Surgiu quando a Tecelã puxou o primeiro fio do Vazio.' }, fieldNature: { origin: 'fictional' } });
  const sys = await rec('star-system', 'Sistema Aurélio', { parentId: cosmos.id, summary: 'Sistema binário com uma estrela dourada e uma anã azul.' });
  const sun = await rec('star', 'Áurea', { parentId: sys.id, fields: { starType: 'Anã amarela', color: 'Dourada' }, fieldNature: { starType: 'scientific' } });
  const planet = await rec('planet', 'Teralis', { parentId: sys.id, status: 'canon', canon: 'canon', summary: 'Planeta oceânico com marés que se movem como seres vivos.', fields: { subtype: 'Oceânico', gravity: '0,9 g', orbit: '360 dias', seasons: 'Três estações regidas pelas marés: Cheia, Vazante e Silêncio.' }, fieldNature: { gravity: 'speculative', seasons: 'fictional' } });
  await rec('moon', 'Selen Menor', { parentId: planet.id, summary: 'Única lua remanescente após a Queda das Sete Luas.' });
  const cont = await rec('continent', 'Valdoria', { parentId: planet.id, status: 'canon', canon: 'canon', summary: 'Continente de planícies salinas e costas recortadas.' });
  const ocean = await rec('ocean', 'Mar de Vidro', { parentId: planet.id, fields: { subtype: 'Mar' }, summary: 'Mar raso onde fragmentos das luas caídas brilham sob a água.' });
  const kingdom = await rec('country', 'Reino de Asterion', { parentId: cont.id, fields: { subtype: 'Reino', capital: 'Porto Âmbar', government: 'Monarquia eletiva' }, summary: 'Reino costeiro que vive do comércio de sal-estrela.' });
  const city = await rec('settlement', 'Porto Âmbar', { parentId: kingdom.id, status: 'canon', canon: 'canon', fields: { subtype: 'Cidade', population: '84 mil' }, summary: 'Cidade construída dentro do esqueleto de um leviatã encalhado.' });
  const peak = await rec('landmark', 'Pico da Coroa', { parentId: cont.id, fields: { subtype: 'Montanha' } });
  const reef = await rec('biome', 'Recifes de Coral-Luz', { fields: { subtype: 'Oceânico' }, summary: 'Recifes bioluminescentes nas águas rasas do Mar de Vidro.' });
  const desert = await rec('biome', 'Deserto de Sal', { fields: { subtype: 'Deserto' }, summary: 'Planícies de sal cristalizado no interior de Valdoria.' });
  const leviathan = await rec('species', 'Leviatã-das-marés', { fields: { subtype: 'Criatura fictícia', scientificName: 'Thalassodraco aestus', conservation: 'Ameaçada', incompatibleBiomes: ['Deserto'] }, summary: 'Colosso marinho cujas ossadas abrigam cidades.' });
  const fish = await rec('species', 'Peixe-lanterna', { fields: { subtype: 'Animal' }, summary: 'Pequeno peixe luminoso, base da cadeia alimentar dos recifes.' });
  const civ = await rec('civilization', 'Os Aurelianos', { status: 'canon', canon: 'canon', fields: { subtype: 'Povo', population: '2 milhões' }, summary: 'Povo marinheiro que lê as marés como escrita.' });
  const rivals = await rec('civilization', 'Clã Corvo-de-Sal', { fields: { subtype: 'Clã' }, summary: 'Nômades do deserto que controlam as rotas de sal.' });
  const culture = await rec('culture', 'Cultura das Marés', { parentId: civ.id, summary: 'Toda decisão importante espera a maré cheia.', fields: { values: 'Paciência, memória, hospitalidade.', taboos: 'Cortar o próprio cabelo durante a vazante.' } });
  const lang = await rec('language', 'Alto Aureliano', { fields: { subtype: 'Língua', consonants: 'p t k m n s r l v th', vowels: 'a e i o u ae', syllables: 'CV CVC V CVV', wordOrder: 'SOV', originDate: d(-300, { approx: true, uncertainty: 50 }) }, summary: 'Língua cerimonial dos Aurelianos.' });
  const religion = await rec('religion', 'Fé da Tecelã', { summary: 'Crença de que tudo é fio do mesmo tecido.' });
  const deity = await rec('deity', 'Ilyra, a Tecelã', { fields: { subtype: 'Criador', domain: 'Marés, destino, memória' } });
  const magic = await rec('magic-system', 'Tecelagem de Ecos', { status: 'canon', canon: 'canon', summary: 'Magia que reorganiza ecos da memória; cada uso consome uma lembrança.', fields: { costs: 'Uma memória do conjurador por feitiço.', limits: 'Não pode restaurar membros perdidos nem trazer mortos de volta.' } });
  const tech = await rec('technology', 'Bússola de Maré', { fields: { subtype: 'Invenção', discoveryDate: d(446) }, summary: 'Instrumento que aponta para a maré cheia mais próxima.' });
  const house = await rec('organization', 'Casa Vasconde', { fields: { subtype: 'Casa', foundedDate: d(210), motto: 'Tudo retorna com a maré' }, summary: 'Família de cartógrafos da coroa.' });
  const guild = await rec('organization', 'Guilda dos Faroleiros', { fields: { subtype: 'Guilda' }, summary: 'Mantém os faróis e os segredos das rotas.' });
  const lyra = await rec('character', 'Lyra Vasconde', { status: 'canon', canon: 'canon', summary: 'Cartógrafa exilada que mapeia as marés vivas.', fields: { birthDate: d(431, { month: 3, day: 12 }), species: 'Humana', role: 'Protagonista', age: '24', goals: 'Encontrar a sétima lua caída.' } });
  const aldric = await rec('character', 'Aldric Vasconde', { summary: 'Pai de Lyra, antigo cartógrafo real.', fields: { birthDate: d(398), deathDate: d(452), role: 'Coadjuvante' } });
  const mira = await rec('character', 'Mira Corvo', { summary: 'Batedora do Clã Corvo-de-Sal, rival e aliada relutante.', fields: { birthDate: d(429), role: 'Deuteragonista' } });
  const fall = await rec('event', 'A Queda das Sete Luas', { date: d(0), status: 'canon', canon: 'canon', fields: { subtype: 'Catástrofe', importance: 'Mundial' }, summary: 'Seis das sete luas caíram, partindo os mares e inaugurando a Era do Vidro.' });
  const war = await rec('event', 'Guerra das Marés', { date: d(448, { approx: true }), endDate: d(452), fields: { subtype: 'Guerra', importance: 'Nacional' }, summary: 'Conflito entre Asterion e o Clã Corvo-de-Sal pelo controle das rotas de sal.' });
  const exile = await rec('event', 'Exílio de Lyra', { date: d(453, { month: 7 }), fields: { subtype: 'Outro', importance: 'Menor' } });
  const sword = await rec('object', 'Astrolábio Partido', { fields: { subtype: 'Relíquia', creationDate: d(-50, { approx: true }) }, summary: 'Instrumento que mostra a posição das luas que já não existem.' });
  const book = await rec('narrative-project', 'Crônicas de Teralis — Livro I', { fields: { subtype: 'Romance', progress: 'Escrita', canonRelation: 'Canon principal' }, summary: 'Lyra parte em busca da sétima lua.' });
  const healer = await rec('character', 'Irmã Odal', { status: 'review', summary: 'Curandeira que, segundo boatos, usou tecelagem para restaurar o braço perdido de um marinheiro.', content: 'Dizem que Odal conseguiu restaurar o braço de um marinheiro com a tecelagem de ecos.' });

  await rel(city.id, 'located-in', kingdom.id);
  await rel(civ.id, 'located-in', cont.id);
  await rel(rivals.id, 'located-in', cont.id);
  await rel(civ.id, 'at-war-with', rivals.id, { start: d(448), end: d(452), note: 'Guerra das Marés' });
  await rel(civ.id, 'trades-with', rivals.id, { start: d(455), note: 'Trégua do Sal' });
  await rel(civ.id, 'speaks', lang.id);
  await rel(civ.id, 'practices', religion.id);
  await rel(religion.id, 'worships', deity.id);
  await rel(lyra.id, 'member-of', civ.id);
  await rel(lyra.id, 'member-of', house.id);
  await rel(aldric.id, 'member-of', house.id);
  await rel(aldric.id, 'parent-of', lyra.id);
  await rel(mira.id, 'member-of', rivals.id);
  await rel(mira.id, 'rival-of', lyra.id);
  await rel(lyra.id, 'participated-in', war.id);
  await rel(aldric.id, 'participated-in', war.id);
  await rel(mira.id, 'participated-in', war.id);
  await rel(lyra.id, 'participated-in', exile.id);
  await rel(war.id, 'located-in', desert.id);
  await rel(leviathan.id, 'lives-in', ocean.id);
  await rel(leviathan.id, 'preys-on', fish.id);
  await rel(fish.id, 'lives-in', reef.id);
  await rel(leviathan.id, 'lives-in', desert.id, { note: 'Exemplo de inconsistência: a ficha diz que o leviatã não sobrevive em desertos.' });
  await rel(sword.id, 'owned-by', aldric.id, { start: d(430), end: d(452) });
  await rel(sword.id, 'owned-by', lyra.id, { start: d(452) });
  await rel(lyra.id, 'uses', tech.id, { start: d(440), note: 'Usa a bússola desde a infância (antes da invenção oficial? decidir).' });
  await rel(magic.id, 'influences', culture.id);
  await rel(lyra.id, 'appears-in', book.id);
  await rel(mira.id, 'appears-in', book.id);
  await rel(city.id, 'appears-in', book.id);
  await rel(fall.id, 'caused', war.id, { note: 'Indiretamente: a escassez de sal começou com a Queda.' });
  await rel(guild.id, 'allied-with', house.id);
  void sun; void peak; void healer;

  await createRule({
    universeId: U,
    title: 'Tecelagem não restaura membros perdidos',
    description: 'A Tecelagem de Ecos não pode restaurar partes do corpo perdidas. Registros que descrevam isso devem ser revistos ou justificados como exceção.',
    keywords: ['restaur|regener|recuper', 'braco|perna|membro|mao'],
    sourceRecordId: magic.id,
  });

  const words: [string, string, string][] = [
    ['thalae', 'maré', '/ˈθa.lae/'],
    ['vesko', 'farol', '/ˈves.ko/'],
    ['ilyr', 'fio, destino', '/iˈlyr/'],
    ['moranth', 'lua caída', '/moˈranθ/'],
  ];
  for (const [w, t, p] of words) await addWord({ universeId: U, languageId: lang.id, word: w, translation: t, pronunciation: p, partOfSpeech: 'substantivo' });

  const map = await createMap(U, { name: 'Valdoria — mapa político', kind: 'political', subjectRecordId: cont.id, description: 'Mapa de demonstração.', date: d(455) });
  const [base, markers] = map.layers;
  await db.maps.update(map.id, {
    elements: [
      { id: shortId(), layerId: base.id, kind: 'area', points: [[180, 220], [520, 140], [880, 200], [1180, 320], [1300, 600], [1020, 820], [600, 860], [260, 700], [140, 460]], label: 'Valdoria', color: '#7a5a2e', fill: '#c9b27a', strokeWidth: 3, smooth: true },
      { id: shortId(), layerId: base.id, kind: 'area', points: [[640, 380], [900, 360], [980, 560], [760, 640], [600, 540]], label: 'Deserto de Sal', color: '#b89f6a', fill: '#efe2bf', strokeWidth: 2, smooth: true, recordId: desert.id },
      { id: shortId(), layerId: base.id, kind: 'line', points: [[300, 600], [460, 520], [640, 470], [820, 470]], label: 'Caminho do Sal', color: '#8b3a2e', strokeWidth: 3, dashed: true, smooth: true },
      { id: shortId(), layerId: markers.id, kind: 'marker', points: [[300, 610]], label: 'Porto Âmbar', color: '#9c2f2f', icon: 'castle', recordId: city.id },
      { id: shortId(), layerId: markers.id, kind: 'symbol', points: [[1040, 300]], label: 'Pico da Coroa', color: '#4a3b2a', icon: 'mountain', recordId: peak.id },
      { id: shortId(), layerId: markers.id, kind: 'text', points: [[1380, 160]], label: 'Mar de Vidro', color: '#1f4e6b', fontSize: 34 },
    ],
  });

  await createIdea({ universeId: U, title: 'Faróis que cantam', text: 'E se os faróis da Guilda emitissem canções em vez de luz, guiando navios pela audição?', tags: ['demonstração'] });
  await createIdea({ universeId: U, text: 'Um mercado flutuante que só aparece na maré mais baixa do ano.', tags: ['demonstração'] });
  return u;
}
