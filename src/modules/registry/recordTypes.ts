import type { FieldDef, FieldGroup, FieldKind } from '../../types';

/**
 * Catálogo de tipos de registro embutidos.
 * Cada tipo pertence a um módulo e define grupos de campos OPCIONAIS.
 * Nenhum campo é obrigatório além do nome: a criação é progressiva.
 */
export interface RecordTypeDef {
  id: string;
  moduleId: string;
  label: string;
  plural: string;
  icon: string;
  description: string;
  /** Subtipos sugeridos (ex.: cidade, vila, aldeia). Guardados no campo `subtype`. */
  subtypes?: string[];
  /** Tipos que normalmente contêm este (para sugerir o "pertence a"). */
  parentTypes?: string[];
  /** Exemplo para placeholder de nome. */
  example: string;
  groups: FieldGroup[];
  /** Tipo possui data principal (eventos, eras). */
  dated?: boolean;
  /** Campos de data de vida/origem usados pela consistência. */
  lifespan?: { start: string; end?: string };
  custom?: boolean;
}

const f = (key: string, label: string, kind: FieldKind = 'text', extra: Partial<FieldDef> = {}): FieldDef => ({
  key,
  label,
  kind,
  ...extra,
});
const lt = (key: string, label: string, extra: Partial<FieldDef> = {}) => f(key, label, 'longtext', extra);
const ls = (key: string, label: string, extra: Partial<FieldDef> = {}) => f(key, label, 'list', extra);
const nat = { nature: true };
const g = (id: string, label: string, fields: FieldDef[]): FieldGroup => ({ id, label, fields });

export const RECORD_TYPES: RecordTypeDef[] = [
  // ───────────── COSMOLOGIA ─────────────
  {
    id: 'cosmos',
    moduleId: 'cosmology',
    label: 'Estrutura cósmica',
    plural: 'Estruturas cósmicas',
    icon: 'orbit',
    description: 'A origem, a forma e as leis do universo ou multiverso.',
    subtypes: ['Multiverso', 'Universo', 'Plano de existência', 'Bolha cósmica'],
    example: 'O Grande Tear',
    groups: [
      g('origin', 'Origem', [lt('origin', 'Origem', nat), lt('creation', 'Criação / mito de criação'), lt('structure', 'Estrutura', nat)]),
      g('laws', 'Leis e limites', [
        lt('dimensions', 'Dimensões', nat),
        lt('fundamentalLaws', 'Leis fundamentais', nat),
        lt('physicalRules', 'Regras físicas', nat),
        lt('limits', 'Limites conhecidos', nat),
      ]),
      g('mysteries', 'Mistérios', [lt('phenomena', 'Fenômenos'), lt('mysteries', 'Mistérios'), lt('specialRegions', 'Regiões especiais')]),
    ],
  },
  {
    id: 'dimension',
    moduleId: 'cosmology',
    label: 'Plano / dimensão',
    plural: 'Planos e dimensões',
    icon: 'layers',
    description: 'Planos de existência, dimensões paralelas, reinos espirituais.',
    parentTypes: ['cosmos'],
    example: 'O Plano Cinzento',
    groups: [
      g('nature', 'Natureza', [lt('nature', 'Natureza do plano', nat), lt('access', 'Como se acessa'), lt('inhabitants', 'Habitantes'), lt('rules', 'Regras próprias', nat)]),
    ],
  },
  {
    id: 'cosmic-entity',
    moduleId: 'cosmology',
    label: 'Entidade cósmica',
    plural: 'Entidades cósmicas',
    icon: 'sparkles',
    description: 'Seres ou forças de escala cósmica.',
    example: 'A Serpente do Vazio',
    groups: [g('entity', 'Entidade', [lt('nature', 'Natureza'), lt('powers', 'Poderes'), lt('influence', 'Influência no universo'), lt('origin', 'Origem')])],
  },
  {
    id: 'phenomenon',
    moduleId: 'cosmology',
    label: 'Fenômeno',
    plural: 'Fenômenos',
    icon: 'zap',
    description: 'Fenômenos naturais, cósmicos ou sobrenaturais.',
    example: 'Maré Estelar',
    groups: [
      g('phen', 'Fenômeno', [f('frequency', 'Frequência'), lt('cause', 'Causa', nat), lt('effects', 'Efeitos', nat), lt('perception', 'Como os povos o interpretam')]),
    ],
  },
  {
    id: 'physical-law',
    moduleId: 'cosmology',
    label: 'Lei fundamental',
    plural: 'Leis fundamentais',
    icon: 'scale',
    description: 'Regras físicas ou metafísicas que valem para o universo.',
    example: 'Conservação da Essência',
    groups: [g('law', 'Lei', [lt('statement', 'Enunciado', nat), lt('exceptions', 'Exceções conhecidas'), lt('consequences', 'Consequências')])],
  },

  // ───────────── ASTRONOMIA ─────────────
  {
    id: 'galaxy',
    moduleId: 'astronomy',
    label: 'Galáxia',
    plural: 'Galáxias',
    icon: 'galaxy',
    description: 'Galáxias e grandes aglomerados.',
    parentTypes: ['cosmos'],
    subtypes: ['Espiral', 'Elíptica', 'Irregular', 'Anã', 'Fictícia'],
    example: 'Via Cerúlea',
    groups: [
      g('phys', 'Características', [f('dimensions', 'Dimensões', 'text', nat), lt('structure', 'Estrutura', nat), lt('regions', 'Regiões'), lt('phenomena', 'Fenômenos')]),
      g('life', 'Vida e civilizações', [lt('knownSystems', 'Sistemas conhecidos'), lt('civilizations', 'Civilizações associadas')]),
    ],
  },
  {
    id: 'star-system',
    moduleId: 'astronomy',
    label: 'Sistema estelar',
    plural: 'Sistemas estelares',
    icon: 'sun',
    description: 'Sistemas com uma ou mais estrelas e seus corpos.',
    parentTypes: ['galaxy'],
    example: 'Sistema Aurélio',
    groups: [g('sys', 'Sistema', [f('starCount', 'Número de estrelas', 'number'), lt('layout', 'Organização orbital', nat), lt('notable', 'Características notáveis')])],
  },
  {
    id: 'star',
    moduleId: 'astronomy',
    label: 'Estrela',
    plural: 'Estrelas',
    icon: 'star',
    description: 'Estrelas, sóis e corpos luminosos.',
    parentTypes: ['star-system', 'galaxy'],
    example: 'Áurea',
    groups: [
      g('phys', 'Características físicas', [
        f('starType', 'Tipo', 'text', { ...nat, placeholder: 'Anã amarela, gigante vermelha, sol artificial…' }),
        f('size', 'Tamanho', 'text', nat),
        f('color', 'Cor', 'text', nat),
        f('temperature', 'Temperatura', 'text', nat),
        f('age', 'Idade', 'text', nat),
        lt('traits', 'Características', nat),
      ]),
    ],
  },
  {
    id: 'planet',
    moduleId: 'astronomy',
    label: 'Planeta',
    plural: 'Planetas',
    icon: 'globe',
    description: 'Planetas, mundos e corpos habitáveis.',
    parentTypes: ['star-system', 'star', 'galaxy', 'cosmos'],
    subtypes: ['Rochoso', 'Gasoso', 'Oceânico', 'Gelado', 'Mundo-disco', 'Artificial', 'Outro'],
    example: 'Teralis',
    groups: [
      g('phys', 'Características físicas', [
        f('size', 'Tamanho / diâmetro', 'text', nat),
        f('gravity', 'Gravidade', 'text', nat),
        f('atmosphere', 'Atmosfera', 'text', nat),
        f('temperature', 'Temperatura média', 'text', nat),
        lt('composition', 'Composição', nat),
      ]),
      g('motion', 'Movimentos e estações', [f('rotation', 'Rotação (duração do dia)', 'text', nat), f('orbit', 'Translação (duração do ano)', 'text', nat), lt('seasons', 'Estações', nat), lt('satellites', 'Satélites')]),
      g('surface', 'Superfície', [lt('oceans', 'Oceanos'), lt('continents', 'Continentes'), lt('biomes', 'Biomas'), lt('resources', 'Recursos naturais'), lt('phenomena', 'Fenômenos')]),
      g('life', 'Vida e história', [f('population', 'População'), lt('civilizations', 'Civilizações'), lt('history', 'História')]),
    ],
  },
  {
    id: 'moon',
    moduleId: 'astronomy',
    label: 'Lua / satélite',
    plural: 'Luas e satélites',
    icon: 'moon',
    description: 'Luas naturais, satélites artificiais e anéis.',
    parentTypes: ['planet'],
    example: 'Selen Menor',
    groups: [g('phys', 'Características', [f('size', 'Tamanho', 'text', nat), f('orbit', 'Período orbital', 'text', nat), lt('surface', 'Superfície'), lt('influence', 'Influência sobre o planeta', nat)])],
  },
  {
    id: 'celestial-body',
    moduleId: 'astronomy',
    label: 'Outro corpo celeste',
    plural: 'Outros corpos celestes',
    icon: 'circle-dot',
    description: 'Cometas, asteroides, nebulosas, estações, anomalias.',
    parentTypes: ['star-system', 'galaxy'],
    subtypes: ['Cometa', 'Asteroide', 'Nebulosa', 'Buraco negro', 'Estação', 'Anomalia'],
    example: 'Cometa Lâmina',
    groups: [g('phys', 'Características', [lt('description', 'Características', nat), lt('significance', 'Importância cultural')])],
  },

  // ───────────── GEOGRAFIA ─────────────
  {
    id: 'continent',
    moduleId: 'geography',
    label: 'Continente',
    plural: 'Continentes',
    icon: 'mountain',
    description: 'Grandes massas de terra.',
    parentTypes: ['planet', 'moon'],
    example: 'Valdoria',
    groups: [
      g('geo', 'Geografia', [f('area', 'Área'), lt('relief', 'Relevo'), lt('climate', 'Clima'), lt('biomes', 'Biomas')]),
      g('people', 'Povos', [lt('peoples', 'Povos e nações'), lt('history', 'História')]),
    ],
  },
  {
    id: 'ocean',
    moduleId: 'geography',
    label: 'Oceano / mar',
    plural: 'Oceanos e mares',
    icon: 'waves',
    description: 'Oceanos, mares, golfos e baías.',
    parentTypes: ['planet', 'moon'],
    subtypes: ['Oceano', 'Mar', 'Golfo', 'Baía', 'Estreito'],
    example: 'Mar de Vidro',
    groups: [g('geo', 'Características', [f('depth', 'Profundidade'), f('salinity', 'Salinidade / composição'), lt('currents', 'Correntes'), lt('life', 'Vida marinha'), lt('routes', 'Rotas e importância')])],
  },
  {
    id: 'country',
    moduleId: 'geography',
    label: 'Nação / território',
    plural: 'Nações e territórios',
    icon: 'flag',
    description: 'Países, reinos, impérios, estados e outras unidades políticas.',
    parentTypes: ['continent', 'planet'],
    subtypes: ['País', 'Reino', 'Império', 'República', 'Cidade-estado', 'Território', 'Protetorado'],
    example: 'Reino de Asterion',
    groups: [
      g('geo', 'Território', [f('capital', 'Capital'), f('area', 'Área'), f('population', 'População'), lt('borders', 'Fronteiras')]),
      g('gov', 'Governo', [f('government', 'Forma de governo'), f('ruler', 'Governante atual'), lt('laws', 'Leis notáveis')]),
      g('soc', 'Sociedade', [lt('economy', 'Economia'), lt('culture', 'Cultura'), lt('military', 'Forças militares'), lt('history', 'História')]),
    ],
  },
  {
    id: 'region',
    moduleId: 'geography',
    label: 'Região',
    plural: 'Regiões',
    icon: 'map',
    description: 'Províncias, estados, condados, regiões naturais.',
    parentTypes: ['country', 'continent'],
    subtypes: ['Província', 'Estado', 'Condado', 'Ducado', 'Região natural', 'Distrito'],
    example: 'Planícies de Ouro',
    groups: [g('geo', 'Região', [f('population', 'População'), lt('landscape', 'Paisagem'), lt('economy', 'Economia local'), lt('customs', 'Costumes regionais')])],
  },
  {
    id: 'settlement',
    moduleId: 'geography',
    label: 'Assentamento',
    plural: 'Cidades e assentamentos',
    icon: 'castle',
    description: 'Cidades, vilas, aldeias, bairros, colônias e estações.',
    parentTypes: ['region', 'country', 'continent', 'planet'],
    subtypes: ['Metrópole', 'Cidade', 'Vila', 'Aldeia', 'Bairro', 'Fortaleza', 'Colônia', 'Estação'],
    example: 'Porto Âmbar',
    groups: [
      g('basic', 'Visão geral', [f('population', 'População'), f('founded', 'Fundação'), f('ruler', 'Governante / administração')]),
      g('place', 'Lugar', [lt('layout', 'Organização urbana'), lt('architecture', 'Arquitetura'), lt('landmarks', 'Pontos notáveis'), lt('districts', 'Bairros')]),
      g('life', 'Vida', [lt('economy', 'Economia'), lt('culture', 'Cultura local'), lt('defense', 'Defesas'), lt('history', 'História')]),
    ],
  },
  {
    id: 'landmark',
    moduleId: 'geography',
    label: 'Acidente geográfico',
    plural: 'Acidentes geográficos',
    icon: 'mountain-snow',
    description: 'Montanhas, rios, lagos, florestas, desertos, ilhas, cavernas.',
    parentTypes: ['region', 'continent', 'country', 'planet'],
    subtypes: ['Montanha', 'Cordilheira', 'Rio', 'Lago', 'Floresta', 'Deserto', 'Ilha', 'Arquipélago', 'Caverna', 'Vulcão', 'Pântano', 'Cânion'],
    example: 'Pico da Coroa',
    groups: [g('geo', 'Características', [f('size', 'Dimensões'), lt('features', 'Características físicas', nat), lt('life', 'Fauna e flora'), lt('legends', 'Lendas associadas')])],
  },
  {
    id: 'place',
    moduleId: 'geography',
    label: 'Local / estrutura',
    plural: 'Locais e estruturas',
    icon: 'landmark',
    description: 'Construções, ruínas, templos, tavernas, locais especiais.',
    parentTypes: ['settlement', 'region', 'landmark'],
    subtypes: ['Construção', 'Ruína', 'Templo', 'Palácio', 'Taverna', 'Biblioteca', 'Portal', 'Local sagrado'],
    example: 'Biblioteca Afundada',
    groups: [g('place', 'Local', [f('builtBy', 'Construído por'), lt('appearance', 'Aparência'), lt('purpose', 'Função'), lt('secrets', 'Segredos'), lt('history', 'História')])],
  },

  // ───────────── NATUREZA ─────────────
  {
    id: 'biome',
    moduleId: 'nature',
    label: 'Bioma',
    plural: 'Biomas',
    icon: 'trees',
    description: 'Florestas, desertos, tundras, oceanos, ambientes alienígenas ou fictícios.',
    subtypes: ['Floresta', 'Deserto', 'Savana', 'Tundra', 'Glacial', 'Pântano', 'Oceânico', 'Subterrâneo', 'Alienígena', 'Fictício'],
    example: 'Bosque de Cristal',
    groups: [
      g('env', 'Ambiente', [f('temperature', 'Temperatura', 'text', nat), f('precipitation', 'Precipitação', 'text', nat), f('humidity', 'Umidade', 'text', nat), lt('soil', 'Solo')]),
      g('life', 'Vida', [lt('flora', 'Flora predominante'), lt('fauna', 'Fauna predominante'), lt('threats', 'Ameaças')]),
    ],
  },
  {
    id: 'ecosystem',
    moduleId: 'nature',
    label: 'Ecossistema',
    plural: 'Ecossistemas',
    icon: 'leaf',
    description: 'Comunidades de seres vivos e suas relações.',
    parentTypes: ['biome', 'region', 'landmark'],
    example: 'Recifes de Coral-Luz',
    groups: [
      g('web', 'Teia ecológica', [lt('foodChain', 'Cadeia alimentar'), lt('dominant', 'Espécies dominantes'), lt('competition', 'Competição'), lt('symbiosis', 'Simbiose e parasitismo')]),
      g('balance', 'Equilíbrio', [lt('balance', 'Equilíbrio ecológico'), lt('threats', 'Ameaças'), lt('extinctions', 'Extinções')]),
    ],
  },
  {
    id: 'climate',
    moduleId: 'nature',
    label: 'Clima',
    plural: 'Climas',
    icon: 'cloud-sun',
    description: 'Zonas climáticas, estações, ventos e eventos climáticos.',
    example: 'Monção Rubra',
    groups: [
      g('cl', 'Clima', [
        f('temperature', 'Temperatura', 'text', nat),
        f('precipitation', 'Precipitação', 'text', nat),
        f('humidity', 'Umidade', 'text', nat),
        lt('winds', 'Ventos', nat),
        lt('seasons', 'Estações'),
        lt('events', 'Eventos climáticos'),
        lt('supernatural', 'Fenômenos sobrenaturais'),
        lt('variations', 'Variações regionais'),
      ]),
    ],
  },
  {
    id: 'geology',
    moduleId: 'nature',
    label: 'Formação geológica',
    plural: 'Geologia',
    icon: 'gem',
    description: 'Formações, solos, rochas, minerais, placas e vulcões.',
    subtypes: ['Formação', 'Mineral', 'Rocha', 'Solo', 'Placa tectônica', 'Vulcão'],
    example: 'Veio de Lumenita',
    groups: [g('geo', 'Geologia', [lt('formation', 'Formação', nat), lt('composition', 'Composição', nat), lt('properties', 'Propriedades'), lt('uses', 'Usos e valor')])],
  },
  {
    id: 'resource',
    moduleId: 'nature',
    label: 'Recurso natural',
    plural: 'Recursos naturais',
    icon: 'pickaxe',
    description: 'Recursos explorados por povos e civilizações.',
    example: 'Sal-estrela',
    groups: [g('res', 'Recurso', [f('rarity', 'Raridade', 'select', { options: ['Abundante', 'Comum', 'Raro', 'Lendário'] }), lt('extraction', 'Extração'), lt('uses', 'Usos'), lt('economy', 'Impacto econômico')])],
  },

  // ───────────── ESPÉCIES ─────────────
  {
    id: 'species',
    moduleId: 'species',
    label: 'Espécie',
    plural: 'Espécies e seres',
    icon: 'paw-print',
    description: 'Animais, plantas, fungos, criaturas, seres mágicos e espécies inteligentes.',
    parentTypes: ['taxon'],
    subtypes: ['Animal', 'Planta', 'Fungo', 'Microrganismo', 'Criatura fictícia', 'Ser mágico', 'Extraterrestre', 'Espécie inteligente', 'Organismo artificial'],
    example: 'Grifo-das-dunas',
    groups: [
      g('class', 'Classificação', [f('scientificName', 'Nome científico fictício', 'text', { placeholder: 'Gryphus arenarius' }), f('classification', 'Classificação'), f('origin', 'Origem')]),
      g('habitat', 'Habitat', [f('habitat', 'Habitat'), f('biome', 'Bioma'), lt('distribution', 'Distribuição geográfica'), f('conservation', 'Estado de conservação', 'select', { options: ['Abundante', 'Estável', 'Vulnerável', 'Ameaçada', 'Extinta na natureza', 'Extinta', 'Desconhecido'] })]),
      g('body', 'Anatomia', [lt('appearance', 'Aparência'), f('size', 'Tamanho', 'text', nat), lt('anatomy', 'Anatomia', nat)]),
      g('life', 'Vida', [lt('diet', 'Alimentação'), lt('reproduction', 'Reprodução', nat), f('lifespan', 'Expectativa de vida', 'text', nat), lt('lifecycle', 'Ciclo de vida'), lt('behavior', 'Comportamento'), f('intelligence', 'Inteligência', 'select', { options: ['Instintiva', 'Animal', 'Sapiente', 'Superior', 'Coletiva', 'Desconhecida'] })]),
      g('eco', 'Ecologia e uso', [lt('abilities', 'Capacidades'), lt('predators', 'Predadores'), lt('ecology', 'Relações ecológicas'), lt('usefulness', 'Utilidade para civilizações'), lt('trivia', 'Curiosidades')]),
      g('incompat', 'Limites ambientais', [ls('incompatibleBiomes', 'Ambientes incompatíveis', { help: 'Nomes de biomas onde a espécie não sobrevive. A central de consistência usa esta lista.' })]),
    ],
  },
  {
    id: 'taxon',
    moduleId: 'species',
    label: 'Táxon',
    plural: 'Taxonomia',
    icon: 'git-fork',
    description: 'Níveis de classificação personalizados (reino, filo, família…).',
    parentTypes: ['taxon'],
    example: 'Família Gryphidae',
    groups: [g('rank', 'Classificação', [f('rank', 'Nível', 'text', { placeholder: 'Reino, Filo, Classe, Ordem, Família, Gênero… ou outro' }), lt('traits', 'Características compartilhadas')])],
  },

  // ───────────── POVOS E CIVILIZAÇÕES ─────────────
  {
    id: 'civilization',
    moduleId: 'peoples',
    label: 'Civilização / povo',
    plural: 'Povos e civilizações',
    icon: 'users',
    description: 'Povos, nações, impérios, tribos, clãs, colônias e sociedades.',
    subtypes: ['Povo', 'Civilização', 'Nação', 'Reino', 'Império', 'Tribo', 'Clã', 'Comunidade', 'Colônia', 'Sociedade subterrânea', 'Sociedade espacial'],
    example: 'Os Aurelianos',
    groups: [
      g('origin', 'Origem e território', [lt('origin', 'Origem'), lt('location', 'Localização'), lt('territory', 'Território'), f('population', 'População'), f('species', 'Espécies predominantes')]),
      g('power', 'Poder e política', [lt('socialStructure', 'Estrutura social'), f('government', 'Governo'), lt('leaders', 'Lideranças'), lt('politics', 'Organização política'), lt('military', 'Exército'), lt('diplomacy', 'Relações diplomáticas'), lt('internalConflicts', 'Conflitos internos')]),
      g('econ', 'Economia e saber', [lt('economy', 'Economia'), lt('resources', 'Recursos'), f('techLevel', 'Nível tecnológico'), lt('science', 'Ciência'), lt('medicine', 'Medicina'), lt('education', 'Educação')]),
      g('culture', 'Cultura', [f('religion', 'Religião'), f('language', 'Idioma'), lt('culture', 'Cultura'), lt('architecture', 'Arquitetura'), lt('customs', 'Costumes'), lt('food', 'Alimentação'), lt('clothing', 'Vestimentas'), lt('arts', 'Artes e música')]),
    ],
  },

  // ───────────── CULTURAS ─────────────
  {
    id: 'culture',
    moduleId: 'cultures',
    label: 'Cultura',
    plural: 'Culturas',
    icon: 'drama',
    description: 'Identidades culturais, subculturas e tradições regionais.',
    parentTypes: ['culture', 'civilization'],
    subtypes: ['Cultura', 'Subcultura', 'Tradição regional'],
    example: 'Cultura das Marés',
    groups: [
      g('values', 'Valores e crenças', [lt('values', 'Valores'), lt('beliefs', 'Crenças'), lt('taboos', 'Tabus'), lt('superstitions', 'Superstições'), lt('symbols', 'Símbolos')]),
      g('life', 'Ciclo da vida', [lt('family', 'Família'), lt('marriage', 'Casamento'), lt('birth', 'Nascimento'), lt('death', 'Morte e luto'), lt('education', 'Educação')]),
      g('daily', 'Cotidiano', [lt('food', 'Alimentação'), lt('clothing', 'Vestimentas'), lt('hair', 'Penteados'), lt('bodyArt', 'Arte corporal'), lt('etiquette', 'Etiqueta'), lt('gestures', 'Gestos'), lt('hospitality', 'Hospitalidade')]),
      g('society', 'Sociedade', [lt('hierarchy', 'Hierarquia'), lt('socialRelations', 'Relações sociais'), lt('leisure', 'Lazer'), lt('sports', 'Esportes e jogos')]),
      g('rituals', 'Rituais e festas', [lt('traditions', 'Tradições'), lt('rituals', 'Rituais'), lt('festivals', 'Festividades')]),
      g('arts', 'Expressões', [lt('music', 'Música'), lt('dance', 'Dança'), lt('literature', 'Literatura'), lt('visualArts', 'Artes visuais'), lt('crafts', 'Artesanato'), lt('architecture', 'Arquitetura')]),
    ],
  },
  {
    id: 'tradition',
    moduleId: 'cultures',
    label: 'Tradição / festividade',
    plural: 'Tradições e festividades',
    icon: 'party-popper',
    description: 'Rituais, festas, cerimônias e costumes específicos.',
    parentTypes: ['culture', 'religion'],
    subtypes: ['Festividade', 'Ritual', 'Cerimônia', 'Costume', 'Jogo', 'Esporte'],
    example: 'Noite das Mil Lanternas',
    dated: false,
    groups: [g('tr', 'Tradição', [f('when', 'Quando acontece'), lt('practice', 'Como é praticada'), lt('meaning', 'Significado'), lt('origin', 'Origem')])],
  },

  // ───────────── IDIOMAS ─────────────
  {
    id: 'language',
    moduleId: 'languages',
    label: 'Idioma',
    plural: 'Idiomas',
    icon: 'languages',
    description: 'Idiomas, dialetos e famílias linguísticas.',
    parentTypes: ['language'],
    subtypes: ['Língua', 'Dialeto', 'Família linguística', 'Proto-língua', 'Língua franca', 'Língua morta'],
    example: 'Alto Aureliano',
    lifespan: { start: 'originDate', end: 'extinctionDate' },
    groups: [
      g('id', 'Identidade', [f('family', 'Família linguística'), f('speakers', 'Povos falantes'), f('region', 'Região'), f('originDate', 'Surgimento', 'date'), f('extinctionDate', 'Extinção', 'date')]),
      g('history', 'História', [lt('history', 'História'), lt('evolution', 'Evolução'), lt('dialects', 'Dialetos e variações'), lt('influences', 'Influências')]),
      g('sound', 'Fonologia', [f('consonants', 'Consoantes', 'text', { placeholder: 'p t k m n s r l' }), f('vowels', 'Vogais', 'text', { placeholder: 'a e i o u' }), f('syllables', 'Padrões silábicos', 'text', { placeholder: 'CV CVC V', help: 'C = consoante, V = vogal. Usado pelo gerador de palavras.' }), lt('pronunciation', 'Regras de pronúncia'), lt('alphabet', 'Alfabeto / símbolos')]),
      g('grammar', 'Gramática', [f('wordOrder', 'Ordem das palavras', 'select', { options: ['SVO', 'SOV', 'VSO', 'VOS', 'OVS', 'OSV', 'Livre'] }), lt('plural', 'Plural'), lt('gender', 'Gênero gramatical'), lt('tenses', 'Tempos verbais'), lt('pronouns', 'Pronomes'), lt('affixes', 'Prefixos e sufixos'), lt('wordFormation', 'Formação de palavras'), lt('grammar', 'Outras regras gramaticais'), lt('syntax', 'Sintaxe')]),
      g('usage', 'Uso', [lt('expressions', 'Expressões'), lt('greetings', 'Saudações'), lt('names', 'Nomes próprios')]),
    ],
  },
  {
    id: 'writing-system',
    moduleId: 'languages',
    label: 'Sistema de escrita',
    plural: 'Sistemas de escrita',
    icon: 'pen-tool',
    description: 'Alfabetos, silabários, logogramas e escritas fictícias.',
    subtypes: ['Alfabeto', 'Abjad', 'Abugida', 'Silabário', 'Logográfico', 'Outro'],
    example: 'Runas de Maré',
    groups: [g('ws', 'Escrita', [f('direction', 'Direção da escrita'), f('glyphCount', 'Número de símbolos', 'number'), lt('glyphs', 'Símbolos e valores'), lt('materials', 'Materiais e suportes'), lt('history', 'História')])],
  },

  // ───────────── RELIGIÕES E MITOLOGIAS ─────────────
  {
    id: 'religion',
    moduleId: 'religions',
    label: 'Religião / crença',
    plural: 'Religiões e crenças',
    icon: 'church',
    description: 'Religiões, seitas, ordens e sistemas de crença.',
    parentTypes: ['religion'],
    subtypes: ['Religião', 'Seita', 'Culto', 'Filosofia', 'Ordem religiosa', 'Crença popular'],
    example: 'Fé da Chama Serena',
    groups: [
      g('origin', 'Origem', [lt('origin', 'Origem'), f('founders', 'Fundadores'), lt('history', 'História'), lt('originMyth', 'Mito de origem')]),
      g('belief', 'Crenças', [lt('beliefs', 'Crenças'), lt('dogmas', 'Dogmas'), lt('afterlife', 'Vida após a morte'), lt('cosmology', 'Cosmologia religiosa'), lt('prophecies', 'Profecias')]),
      g('practice', 'Prática', [lt('practices', 'Práticas'), lt('rituals', 'Rituais'), lt('festivals', 'Festividades'), lt('symbols', 'Símbolos'), lt('texts', 'Textos sagrados'), lt('sacredPlaces', 'Locais sagrados')]),
      g('inst', 'Instituições', [lt('leadership', 'Liderança'), lt('institutions', 'Instituições'), lt('stateRelation', 'Relação com governos'), lt('otherReligions', 'Relação com outras religiões'), lt('schisms', 'Divergências internas')]),
    ],
  },
  {
    id: 'deity',
    moduleId: 'religions',
    label: 'Divindade / entidade',
    plural: 'Divindades e entidades',
    icon: 'sun-moon',
    description: 'Deuses, espíritos, criadores, heróis míticos e criaturas mitológicas.',
    subtypes: ['Deus', 'Divindade menor', 'Criador', 'Espírito', 'Herói mítico', 'Criatura mitológica', 'Entidade'],
    example: 'Ilyra, a Tecelã',
    groups: [g('deity', 'Divindade', [f('domain', 'Domínios'), f('symbol', 'Símbolo'), lt('appearance', 'Representação'), lt('personality', 'Personalidade'), lt('myths', 'Mitos'), lt('worship', 'Culto e oferendas')])],
  },
  {
    id: 'myth',
    moduleId: 'religions',
    label: 'Mito / lenda / texto',
    plural: 'Mitos, lendas e textos',
    icon: 'scroll',
    description: 'Mitos de origem, lendas, profecias, textos sagrados e histórias.',
    subtypes: ['Mito', 'Lenda', 'Profecia', 'Texto sagrado', 'Conto popular', 'Fábula'],
    example: 'A Queda das Sete Luas',
    groups: [g('myth', 'Narrativa', [lt('story', 'Narrativa'), lt('meaning', 'Significado'), lt('variants', 'Variantes regionais'), f('truth', 'Veracidade no universo', 'select', { options: ['Verdadeiro', 'Parcialmente verdadeiro', 'Falso', 'Desconhecido'] })])],
  },

  // ───────────── ARTES ─────────────
  {
    id: 'artwork',
    moduleId: 'arts',
    label: 'Obra',
    plural: 'Obras e expressões',
    icon: 'palette',
    description: 'Pinturas, esculturas, músicas, poemas, peças, arquitetura, artesanato.',
    subtypes: ['Pintura', 'Escultura', 'Música', 'Dança', 'Teatro', 'Literatura', 'Poesia', 'Arquitetura', 'Artesanato', 'Moda', 'Cerâmica', 'Tatuagem', 'Caligrafia', 'Arte ritual', 'Arte popular', 'Arte contemporânea'],
    example: 'Canção do Farol',
    groups: [g('work', 'Obra', [f('author', 'Autor'), f('period', 'Período'), f('culture', 'Cultura de origem'), f('style', 'Estilo'), f('materials', 'Materiais'), lt('meaning', 'Significado'), f('location', 'Localização'), lt('history', 'História'), lt('influences', 'Influências')])],
  },
  {
    id: 'art-style',
    moduleId: 'arts',
    label: 'Estilo / movimento',
    plural: 'Estilos e movimentos',
    icon: 'brush',
    description: 'Escolas, estilos e movimentos artísticos.',
    example: 'Escola do Vidro Fundido',
    groups: [g('st', 'Estilo', [f('period', 'Período'), lt('characteristics', 'Características'), lt('artists', 'Artistas'), lt('influences', 'Influências')])],
  },

  // ───────────── POLÍTICA ─────────────
  {
    id: 'government',
    moduleId: 'politics',
    label: 'Sistema de governo',
    plural: 'Sistemas de governo',
    icon: 'crown',
    description: 'Monarquias, repúblicas, conselhos, ditaduras, sistemas fictícios.',
    subtypes: ['Monarquia', 'República', 'Império', 'Conselho', 'Parlamento', 'Ditadura', 'Teocracia', 'Tecnocracia', 'Sistema fictício'],
    example: 'Conselho das Nove Torres',
    groups: [g('gov', 'Governo', [lt('structure', 'Estrutura'), lt('succession', 'Sucessão'), lt('powers', 'Poderes e limites'), lt('institutions', 'Instituições'), lt('legitimacy', 'Legitimidade')])],
  },
  {
    id: 'law',
    moduleId: 'politics',
    label: 'Lei / tratado',
    plural: 'Leis e tratados',
    icon: 'gavel',
    description: 'Leis, tratados, acordos, disputas e fronteiras.',
    subtypes: ['Lei', 'Tratado', 'Constituição', 'Acordo', 'Decreto', 'Disputa territorial'],
    example: 'Tratado de Vidro',
    dated: true,
    groups: [g('law', 'Conteúdo', [lt('text', 'Texto / termos'), lt('parties', 'Partes envolvidas'), lt('enforcement', 'Aplicação'), lt('consequences', 'Consequências')])],
  },
  {
    id: 'institution',
    moduleId: 'politics',
    label: 'Instituição',
    plural: 'Instituições',
    icon: 'building-2',
    description: 'Tribunais, academias, ministérios, cortes.',
    example: 'Alta Corte de Asterion',
    groups: [g('inst', 'Instituição', [lt('purpose', 'Função'), lt('structure', 'Estrutura'), lt('members', 'Membros')])],
  },

  // ───────────── ECONOMIA ─────────────
  {
    id: 'currency',
    moduleId: 'economy',
    label: 'Moeda',
    plural: 'Moedas',
    icon: 'coins',
    description: 'Moedas, sistemas monetários e meios de troca.',
    example: 'Coroa de Prata',
    groups: [g('cur', 'Moeda', [f('material', 'Material'), lt('denominations', 'Denominações'), lt('value', 'Valor e câmbio'), f('issuer', 'Emissor')])],
  },
  {
    id: 'trade-route',
    moduleId: 'economy',
    label: 'Rota comercial',
    plural: 'Rotas comerciais',
    icon: 'route',
    description: 'Rotas, mercados, portos e fluxos de comércio.',
    subtypes: ['Rota terrestre', 'Rota marítima', 'Rota espacial', 'Mercado', 'Porto'],
    example: 'Caminho do Sal',
    groups: [g('route', 'Rota', [lt('stops', 'Paradas'), lt('goods', 'Mercadorias'), lt('dangers', 'Perigos'), lt('control', 'Quem controla')])],
  },
  {
    id: 'economic-system',
    moduleId: 'economy',
    label: 'Sistema econômico',
    plural: 'Sistemas econômicos',
    icon: 'scale',
    description: 'Produção, agricultura, indústria, impostos, classes e escassez.',
    example: 'Economia de Guildas',
    groups: [g('eco', 'Economia', [lt('production', 'Produção'), lt('agriculture', 'Agricultura'), lt('industry', 'Indústria e serviços'), lt('taxes', 'Impostos'), lt('classes', 'Classes econômicas'), lt('wealth', 'Riqueza e distribuição'), lt('scarcity', 'Escassez')])],
  },

  // ───────────── TECNOLOGIA ─────────────
  {
    id: 'technology',
    moduleId: 'technology',
    label: 'Tecnologia',
    plural: 'Tecnologias',
    icon: 'cpu',
    description: 'Descobertas, invenções, máquinas, transportes, energia, medicina, armas.',
    subtypes: ['Descoberta', 'Invenção', 'Equipamento', 'Máquina', 'Transporte', 'Energia', 'Medicina', 'Comunicação', 'Computação', 'Engenharia', 'Arma', 'Tecnologia espacial', 'Tecnologia ancestral'],
    example: 'Motor de Éter',
    lifespan: { start: 'discoveryDate' },
    groups: [
      g('tech', 'Tecnologia', [f('discoveryDate', 'Data de descoberta', 'date'), f('inventor', 'Inventor / origem'), f('level', 'Nível tecnológico')]),
      g('how', 'Funcionamento', [lt('functioning', 'Funcionamento', nat), lt('limitations', 'Limitações', nat), lt('requirements', 'Requisitos')]),
      g('impact', 'Impacto', [lt('socialImpact', 'Impacto social'), lt('spread', 'Difusão')]),
    ],
  },

  // ───────────── MAGIA ─────────────
  {
    id: 'magic-system',
    moduleId: 'magic',
    label: 'Sistema de magia / poder',
    plural: 'Sistemas de poder',
    icon: 'wand',
    description: 'Fontes, regras, custos e limites de magias e poderes.',
    example: 'Tecelagem de Ecos',
    groups: [
      g('source', 'Origem e fontes', [lt('origin', 'Origem do poder'), lt('sources', 'Fontes')]),
      g('rules', 'Regras', [lt('rules', 'Regras'), lt('limits', 'Limitações'), lt('costs', 'Custos'), lt('consequences', 'Consequências')]),
      g('practice', 'Prática', [lt('learning', 'Formas de aprendizado'), lt('users', 'Usuários'), lt('categories', 'Categorias'), lt('schools', 'Escolas e ordens')]),
      g('relations', 'Relações', [lt('science', 'Relação com a ciência'), lt('religion', 'Relação com a religião'), lt('phenomena', 'Fenômenos')]),
    ],
  },
  {
    id: 'ability',
    moduleId: 'magic',
    label: 'Habilidade / feitiço',
    plural: 'Habilidades e feitiços',
    icon: 'flame',
    description: 'Feitiços, técnicas, dons e poderes específicos.',
    parentTypes: ['magic-system'],
    example: 'Eco Restaurador',
    groups: [g('ab', 'Habilidade', [f('school', 'Escola / categoria'), lt('effect', 'Efeito'), lt('cost', 'Custo'), lt('requirements', 'Requisitos'), lt('limits', 'Limites')])],
  },

  // ───────────── PERSONAGENS ─────────────
  {
    id: 'character',
    moduleId: 'characters',
    label: 'Personagem',
    plural: 'Personagens',
    icon: 'user',
    description: 'Pessoas, heróis, vilões, figuras históricas.',
    example: 'Lyra Vasconde',
    lifespan: { start: 'birthDate', end: 'deathDate' },
    groups: [
      g('identity', 'Identidade', [
        f('nicknames', 'Apelidos'),
        f('age', 'Idade'),
        f('birthDate', 'Nascimento', 'date'),
        f('deathDate', 'Morte', 'date'),
        f('species', 'Espécie'),
        f('gender', 'Gênero'),
        f('origin', 'Origem'),
        f('nationality', 'Nacionalidade'),
        f('culture', 'Cultura'),
        f('languages', 'Idiomas'),
      ]),
      g('appearance', 'Aparência', [f('height', 'Altura'), f('build', 'Estrutura física'), lt('face', 'Rosto'), f('hair', 'Cabelo'), f('eyes', 'Olhos'), f('skin', 'Pele, escamas, pelos…'), lt('clothing', 'Vestimentas'), lt('accessories', 'Acessórios'), lt('marks', 'Marcas'), lt('special', 'Características especiais'), lt('appearanceByPeriod', 'Aparências em diferentes períodos')]),
      g('personality', 'Personalidade', [f('temperament', 'Temperamento'), lt('values', 'Valores'), lt('beliefs', 'Crenças'), lt('fears', 'Medos'), lt('desires', 'Desejos'), lt('goals', 'Objetivos'), lt('flaws', 'Defeitos'), lt('virtues', 'Virtudes'), lt('contradictions', 'Contradições'), lt('skills', 'Habilidades'), lt('limitations', 'Limitações')]),
      g('backstory', 'História', [lt('childhood', 'Infância'), lt('family', 'Família'), lt('education', 'Formação'), lt('experiences', 'Experiências'), lt('traumas', 'Traumas'), lt('achievements', 'Conquistas'), lt('secrets', 'Segredos')]),
      g('narrative', 'Desenvolvimento narrativo', [f('role', 'Papel na história', 'select', { options: ['Protagonista', 'Antagonista', 'Deuteragonista', 'Coadjuvante', 'Mentor', 'Figura histórica', 'Menção'] }), lt('motivation', 'Motivação'), lt('conflict', 'Conflito'), lt('arc', 'Arco de personagem'), lt('transformations', 'Transformações'), lt('fate', 'Destino')]),
    ],
  },

  // ───────────── ORGANIZAÇÕES ─────────────
  {
    id: 'organization',
    moduleId: 'organizations',
    label: 'Organização',
    plural: 'Organizações e facções',
    icon: 'shield',
    description: 'Famílias, dinastias, casas, guildas, ordens, exércitos, empresas, facções.',
    parentTypes: ['organization'],
    subtypes: ['Família', 'Dinastia', 'Clã', 'Casa', 'Guilda', 'Ordem', 'Exército', 'Empresa', 'Governo', 'Religião organizada', 'Sociedade secreta', 'Facção política', 'Grupo criminoso', 'Organização científica', 'Instituição'],
    example: 'Casa Vasconde',
    lifespan: { start: 'foundedDate', end: 'dissolvedDate' },
    groups: [
      g('id', 'Identidade', [lt('goal', 'Objetivo'), lt('ideology', 'Ideologia'), f('foundedDate', 'Fundação', 'date'), f('dissolvedDate', 'Dissolução', 'date'), lt('origin', 'Origem')]),
      g('structure', 'Estrutura', [lt('structure', 'Estrutura'), lt('hierarchy', 'Hierarquia'), lt('leadership', 'Liderança'), f('memberCount', 'Número de membros'), lt('territories', 'Territórios'), lt('resources', 'Recursos')]),
      g('symbols', 'Símbolos', [lt('symbols', 'Símbolos'), lt('coatOfArms', 'Brasão'), f('colors', 'Cores'), f('motto', 'Lema')]),
      g('history', 'História', [lt('history', 'História'), lt('allies', 'Aliados'), lt('rivals', 'Rivais')]),
    ],
  },

  // ───────────── HISTÓRIA ─────────────
  {
    id: 'event',
    moduleId: 'history',
    label: 'Evento',
    plural: 'Eventos históricos',
    icon: 'calendar-clock',
    description: 'Guerras, batalhas, descobertas, fundações, catástrofes, nascimentos.',
    subtypes: ['Guerra', 'Batalha', 'Revolução', 'Tratado', 'Descoberta', 'Fundação', 'Catástrofe', 'Coroação', 'Nascimento', 'Morte', 'Migração', 'Outro'],
    example: 'A Guerra das Marés',
    dated: true,
    groups: [
      g('ev', 'Evento', [f('importance', 'Importância', 'select', { options: ['Menor', 'Regional', 'Nacional', 'Mundial', 'Cósmica'] }), f('location', 'Local'), lt('participants', 'Participantes')]),
      g('cause', 'Causas e efeitos', [lt('causes', 'Causas'), lt('consequences', 'Consequências')]),
    ],
  },
  {
    id: 'era',
    moduleId: 'history',
    label: 'Era / período',
    plural: 'Eras e períodos',
    icon: 'hourglass',
    description: 'Eras, épocas, dinastias e períodos históricos.',
    parentTypes: ['era'],
    example: 'Era do Vidro',
    dated: true,
    groups: [g('era', 'Período', [lt('characteristics', 'Características'), lt('keyEvents', 'Eventos marcantes'), lt('legacy', 'Legado')])],
  },

  // ───────────── OBJETOS ─────────────
  {
    id: 'object',
    moduleId: 'objects',
    label: 'Objeto / artefato',
    plural: 'Objetos e artefatos',
    icon: 'sword',
    description: 'Armas, ferramentas, relíquias, artefatos mágicos, veículos, documentos.',
    subtypes: ['Arma', 'Ferramenta', 'Roupa', 'Relíquia', 'Artefato mágico', 'Tecnologia', 'Objeto histórico', 'Veículo', 'Construção móvel', 'Item cultural', 'Documento', 'Obra de arte'],
    example: 'Lâmina do Crepúsculo',
    lifespan: { start: 'creationDate', end: 'destructionDate' },
    groups: [
      g('origin', 'Origem', [f('creator', 'Criador'), f('creationDate', 'Criação', 'date'), f('destructionDate', 'Destruição', 'date'), f('material', 'Material')]),
      g('nature', 'Natureza', [lt('function', 'Função'), lt('appearance', 'Aparência'), lt('properties', 'Propriedades', nat), lt('limitations', 'Limitações', nat)]),
      g('history', 'Trajetória', [lt('history', 'História'), f('currentLocation', 'Localização atual')]),
    ],
  },

  // ───────────── PROJETOS NARRATIVOS ─────────────
  {
    id: 'narrative-project',
    moduleId: 'projects',
    label: 'Projeto narrativo',
    plural: 'Projetos narrativos',
    icon: 'book-open',
    description: 'Romances, séries, HQs, contos, jogos e roteiros ambientados no universo.',
    subtypes: ['Romance', 'Série de livros', 'HQ', 'Conto', 'Jogo', 'Roteiro', 'História paralela', 'Projeto futuro'],
    example: 'Crônicas de Teralis — Livro I',
    groups: [
      g('proj', 'Projeto', [lt('synopsis', 'Sinopse'), f('period', 'Período em que se passa'), lt('conflicts', 'Conflitos centrais'), f('progress', 'Andamento', 'select', { options: ['Planejamento', 'Escrita', 'Revisão', 'Publicado', 'Pausado'] })]),
      g('canon', 'Relação com o canon', [f('canonRelation', 'Relação com o canon', 'select', { options: ['Canon principal', 'Versão alternativa', 'Não-canônico', 'Indefinido'] }), f('alternativeVersion', 'Versão alternativa usada', 'text', { help: 'Rótulo de versão alternativa usado pelos registros desta história.' })]),
    ],
  },
];

const byId = new Map(RECORD_TYPES.map((t) => [t.id, t]));

export function getBuiltinType(id: string): RecordTypeDef | undefined {
  return byId.get(id);
}

export function typesForModule(moduleId: string): RecordTypeDef[] {
  return RECORD_TYPES.filter((t) => t.moduleId === moduleId);
}
