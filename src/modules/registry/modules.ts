/**
 * Módulos do ATLAS e agrupamento da navegação lateral.
 * Módulos "de registros" listam registros dos tipos associados e podem ter
 * ferramentas próprias (abas). Módulos "de ferramenta" têm páginas dedicadas.
 */
export type ToolId =
  | 'hierarchy'
  | 'maps'
  | 'foodchain'
  | 'taxonomy'
  | 'politics-graph'
  | 'compare'
  | 'dictionary'
  | 'pantheon'
  | 'family-tree'
  | 'org-chart'
  | 'timeline'
  | 'calendars'
  | 'rules'
  | 'ownership';

export interface ModuleDef {
  id: string;
  label: string;
  icon: string;
  group: string;
  description: string;
  help: string;
  /** Módulo de registros (lista tipos) ou página dedicada. */
  kind: 'records' | 'page';
  tools?: { id: ToolId; label: string }[];
  /** Contado no progresso por padrão. */
  defaultEnabled: boolean;
}

export const MODULE_GROUPS = [
  { id: 'start', label: 'Estúdio' },
  { id: 'cosmos', label: 'Cosmos' },
  { id: 'world', label: 'Mundo natural' },
  { id: 'society', label: 'Sociedades' },
  { id: 'story', label: 'História e narrativa' },
  { id: 'tools', label: 'Ferramentas' },
];

export const MODULES: ModuleDef[] = [
  {
    id: 'overview',
    label: 'Visão geral',
    icon: 'layout-dashboard',
    group: 'start',
    kind: 'page',
    defaultEnabled: true,
    description: 'Painel do universo: progresso, recentes, favoritos e alertas.',
    help: 'Este é o painel do universo. Use os atalhos para criar registros e retome o trabalho em "Continue de onde parou".',
  },
  {
    id: 'ideas',
    label: 'Ideias e anotações',
    icon: 'lightbulb',
    group: 'start',
    kind: 'page',
    defaultEnabled: true,
    description: 'Caixa de entrada rápida para ideias soltas.',
    help: 'Anote qualquer ideia sem decidir onde ela pertence. Depois, transforme-a em um registro de qualquer tipo.',
  },
  {
    id: 'universe',
    label: 'Universo',
    icon: 'sparkle',
    group: 'start',
    kind: 'page',
    defaultEnabled: true,
    description: 'Identidade, módulos ativos, metas de progresso e regras do universo.',
    help: 'Defina nome, gênero, capa e quais módulos fazem sentido para este universo.',
  },
  {
    id: 'cosmology',
    label: 'Cosmologia',
    icon: 'orbit',
    group: 'cosmos',
    kind: 'records',
    defaultEnabled: true,
    tools: [{ id: 'hierarchy', label: 'Hierarquia' }],
    description: 'Origem, estrutura, dimensões e leis do universo.',
    help: 'Registre a origem do universo, planos de existência, entidades cósmicas e leis fundamentais. Use o campo "natureza" para indicar se algo é científico, especulativo ou regra fictícia.',
  },
  {
    id: 'astronomy',
    label: 'Astronomia',
    icon: 'telescope',
    group: 'cosmos',
    kind: 'records',
    defaultEnabled: true,
    tools: [{ id: 'hierarchy', label: 'Hierarquia cósmica' }],
    description: 'Galáxias, sistemas, estrelas, planetas e luas.',
    help: 'Crie a hierarquia astronômica com "Pertence a". Nenhuma estrutura é obrigatória — um mundo-disco pode pertencer diretamente ao cosmos.',
  },
  {
    id: 'geography',
    label: 'Geografia e atlas',
    icon: 'map',
    group: 'world',
    kind: 'records',
    defaultEnabled: true,
    tools: [
      { id: 'maps', label: 'Mapas' },
      { id: 'hierarchy', label: 'Hierarquia' },
    ],
    description: 'Continentes, nações, regiões, cidades, locais — e o editor de mapas.',
    help: 'Organize lugares por pertencimento (planeta → continente → nação → cidade) e desenhe mapas com marcadores ligados às fichas.',
  },
  {
    id: 'nature',
    label: 'Natureza e ecossistemas',
    icon: 'trees',
    group: 'world',
    kind: 'records',
    defaultEnabled: true,
    tools: [{ id: 'foodchain', label: 'Cadeia alimentar' }],
    description: 'Biomas, ecossistemas, clima, geologia e recursos.',
    help: 'Descreva biomas e ecossistemas e use a cadeia alimentar para ligar predadores e presas.',
  },
  {
    id: 'species',
    label: 'Espécies e seres',
    icon: 'paw-print',
    group: 'world',
    kind: 'records',
    defaultEnabled: true,
    tools: [
      { id: 'taxonomy', label: 'Taxonomia' },
      { id: 'foodchain', label: 'Relações entre espécies' },
    ],
    description: 'Fauna, flora, criaturas, seres mágicos e espécies inteligentes.',
    help: 'Crie espécies e, se quiser, uma taxonomia própria com táxons aninhados. Nenhuma classificação científica é obrigatória.',
  },
  {
    id: 'peoples',
    label: 'Povos e civilizações',
    icon: 'users',
    group: 'society',
    kind: 'records',
    defaultEnabled: true,
    tools: [{ id: 'politics-graph', label: 'Relações políticas' }],
    description: 'Povos, nações, impérios, tribos, colônias e sociedades.',
    help: 'Descreva civilizações e registre alianças, rivalidades e guerras na aba de relações políticas.',
  },
  {
    id: 'cultures',
    label: 'Culturas',
    icon: 'drama',
    group: 'society',
    kind: 'records',
    defaultEnabled: true,
    tools: [
      { id: 'compare', label: 'Comparar culturas' },
      { id: 'hierarchy', label: 'Subculturas' },
    ],
    description: 'Valores, rituais, cotidiano, expressões e tradições.',
    help: 'Uma civilização pode ter várias culturas e subculturas. Use "Influencia" para registrar trocas culturais e compare culturas lado a lado.',
  },
  {
    id: 'languages',
    label: 'Idiomas e escritas',
    icon: 'languages',
    group: 'society',
    kind: 'records',
    defaultEnabled: true,
    tools: [
      { id: 'dictionary', label: 'Dicionário e gerador' },
      { id: 'hierarchy', label: 'Árvore linguística' },
    ],
    description: 'Idiomas, fonologia, gramática, dicionário e sistemas de escrita.',
    help: 'Defina fonemas e padrões silábicos para gerar palavras, mantenha um dicionário e registre a evolução de línguas ancestrais em derivadas.',
  },
  {
    id: 'religions',
    label: 'Religiões e mitologias',
    icon: 'church',
    group: 'society',
    kind: 'records',
    defaultEnabled: true,
    tools: [{ id: 'pantheon', label: 'Panteão e genealogia' }],
    description: 'Religiões, divindades, mitos, profecias e textos sagrados.',
    help: 'Construa panteões ligando divindades por parentesco e domínio.',
  },
  {
    id: 'arts',
    label: 'Artes e expressões',
    icon: 'palette',
    group: 'society',
    kind: 'records',
    defaultEnabled: false,
    description: 'Obras fictícias, estilos e movimentos artísticos.',
    help: 'Crie obras individuais (pinturas, músicas, poemas) e relacione-as a culturas e autores.',
  },
  {
    id: 'politics',
    label: 'Sociedade e política',
    icon: 'crown',
    group: 'society',
    kind: 'records',
    defaultEnabled: true,
    description: 'Governos, leis, tratados, instituições e sucessões.',
    help: 'Registre sistemas de governo e leis. Mudanças de governo ao longo do tempo podem ser eventos ligados à civilização.',
  },
  {
    id: 'economy',
    label: 'Economia',
    icon: 'coins',
    group: 'society',
    kind: 'records',
    defaultEnabled: false,
    description: 'Moedas, rotas comerciais e sistemas econômicos.',
    help: 'Descreva moedas, rotas e mercados. Rotas podem ser desenhadas no editor de mapas.',
  },
  {
    id: 'technology',
    label: 'Ciência e tecnologia',
    icon: 'cpu',
    group: 'society',
    kind: 'records',
    defaultEnabled: true,
    description: 'Descobertas, invenções, máquinas, medicina e armas.',
    help: 'Cada tecnologia pode ter data de descoberta — a consistência avisa se alguém a usa antes dela existir.',
  },
  {
    id: 'magic',
    label: 'Magia e poderes',
    icon: 'wand',
    group: 'society',
    kind: 'records',
    defaultEnabled: true,
    tools: [{ id: 'rules', label: 'Regras fundamentais' }],
    description: 'Sistemas de poder, regras, custos, limites e habilidades.',
    help: 'Registre regras explícitas (ex.: "cura não restaura membros perdidos"). A central de consistência aponta registros que possam contradizê-las.',
  },
  {
    id: 'characters',
    label: 'Personagens',
    icon: 'user',
    group: 'story',
    kind: 'records',
    defaultEnabled: true,
    tools: [
      { id: 'family-tree', label: 'Árvore genealógica' },
      { id: 'timeline', label: 'Linha do tempo' },
    ],
    description: 'Fichas completas, relacionamentos, genealogia e linha do tempo.',
    help: 'Use "Genitor de" para montar árvores genealógicas e ligue personagens a eventos para gerar a linha do tempo individual.',
  },
  {
    id: 'organizations',
    label: 'Organizações e famílias',
    icon: 'shield',
    group: 'story',
    kind: 'records',
    defaultEnabled: true,
    tools: [{ id: 'org-chart', label: 'Organograma' }],
    description: 'Casas, guildas, ordens, exércitos, facções e dinastias.',
    help: 'Suborganizações usam "Pertence a"; membros usam a relação "Membro de".',
  },
  {
    id: 'history',
    label: 'História e cronologia',
    icon: 'hourglass',
    group: 'story',
    kind: 'records',
    defaultEnabled: true,
    tools: [
      { id: 'timeline', label: 'Linha do tempo' },
      { id: 'calendars', label: 'Calendários' },
    ],
    description: 'Eventos, eras, calendários fictícios e linhas do tempo.',
    help: 'Crie calendários com meses e eras próprios. Eventos aceitam datas aproximadas e períodos incertos.',
  },
  {
    id: 'objects',
    label: 'Objetos e artefatos',
    icon: 'sword',
    group: 'story',
    kind: 'records',
    defaultEnabled: true,
    tools: [{ id: 'ownership', label: 'Histórico de posse' }],
    description: 'Armas, relíquias, artefatos mágicos, veículos e documentos.',
    help: 'Use a relação "Pertenceu a" com datas para acompanhar a posse de um objeto ao longo da história.',
  },
  {
    id: 'projects',
    label: 'Projetos narrativos',
    icon: 'book-open',
    group: 'story',
    kind: 'records',
    defaultEnabled: true,
    description: 'Livros, séries, HQs, jogos e roteiros que usam este universo.',
    help: 'Relacione personagens, lugares e eventos ao projeto com "Aparece em" — sem duplicar registros.',
  },
  {
    id: 'connections',
    label: 'Conexões',
    icon: 'share-2',
    group: 'tools',
    kind: 'page',
    defaultEnabled: true,
    description: 'Grafo interativo de todas as relações do universo.',
    help: 'Explore vizinhanças, filtre por tipos e encontre registros isolados.',
  },
  {
    id: 'consistency',
    label: 'Consistência e canon',
    icon: 'shield-check',
    group: 'tools',
    kind: 'page',
    defaultEnabled: true,
    description: 'Alertas de coerência, regras, canon, decisões e versões.',
    help: 'O ATLAS nunca corrige contradições sozinho: você decide se é erro, exceção ou intencional.',
  },
  {
    id: 'media',
    label: 'Biblioteca de mídia',
    icon: 'images',
    group: 'tools',
    kind: 'page',
    defaultEnabled: true,
    description: 'Imagens, mapas, PDFs e áudios do universo.',
    help: 'Arquivos ficam no seu navegador (IndexedDB). Uma imagem pode ser usada em vários registros sem duplicação.',
  },
];

const modById = new Map(MODULES.map((m) => [m.id, m]));
export function getModule(id: string): ModuleDef | undefined {
  return modById.get(id);
}

export const RECORD_MODULES = MODULES.filter((m) => m.kind === 'records');
