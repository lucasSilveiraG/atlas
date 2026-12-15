/**
 * Modelo de dados do ATLAS.
 * Documentação completa em docs/modelo-de-dados.md.
 * Todos os IDs são strings únicas (crypto.randomUUID ou fallback).
 */

export type ID = string;

/** Status editorial de um registro. */
export type RecordStatus = 'idea' | 'development' | 'review' | 'approved' | 'canon' | 'archived';

/** Classificação de canon (independente do status editorial). */
export type CanonStatus = 'canon' | 'provisional' | 'alternative' | 'unapproved' | 'discarded';

/** Natureza de uma informação: científica, especulativa ou regra fictícia do universo. */
export type InfoNature = 'scientific' | 'speculative' | 'fictional';

/**
 * Data fictícia. `year` é o ano absoluto no eixo do calendário (pode ser negativo).
 * Mês e dia são opcionais; `approx` indica data aproximada e `uncertainty` a margem em anos.
 */
export interface FictDate {
  calendarId?: ID;
  year: number;
  month?: number; // 1-based
  day?: number; // 1-based
  approx?: boolean;
  uncertainty?: number;
}

export type UniverseStatus = 'seed' | 'growing' | 'mature' | 'paused';

export interface Universe {
  id: ID;
  name: string;
  description: string;
  coverMediaId?: ID;
  iconMediaId?: ID;
  genre: string;
  style: string;
  categories: string[];
  status: UniverseStatus;
  tags: string[];
  notes: string;
  /** IDs de módulos relevantes; usados na navegação e no indicador de progresso. */
  enabledModules: string[];
  /** Módulos marcados como favoritos na navegação. */
  favoriteModules: string[];
  /** Metas de progresso: módulo -> quantidade desejada de registros. */
  progressGoals: Record<string, number>;
  archived: boolean;
  isDemo?: boolean;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt?: number;
}

export type FieldKind =
  | 'text'
  | 'longtext'
  | 'number'
  | 'select'
  | 'list'
  | 'date'
  | 'boolean'
  | 'color';

export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  options?: string[];
  placeholder?: string;
  help?: string;
  unit?: string;
  /** Campo pode ter natureza científica/especulativa/fictícia. */
  nature?: boolean;
}

export interface FieldGroup {
  id: string;
  label: string;
  fields: FieldDef[];
}

/** Valor de campo armazenado em um registro. */
export type FieldValue = string | number | boolean | string[] | FictDate | null;

export interface SourceReference {
  id: ID;
  title: string;
  detail?: string;
  url?: string;
}

export interface CustomFieldValue {
  key: string;
  label: string;
  kind: FieldKind;
  value: FieldValue;
}

/** Registro: qualquer elemento do universo (planeta, personagem, idioma, evento...). */
export interface WorldRecord {
  id: ID;
  universeId: ID;
  typeId: string;
  name: string;
  aliases: string[];
  summary: string;
  content: string; // Markdown simples, suporta [[links]] para outros registros
  coverMediaId?: ID;
  gallery: ID[];
  tags: string[];
  status: RecordStatus;
  canon: CanonStatus;
  /** Rótulo da versão alternativa (ex.: "Rascunho sombrio"). Só quando canon === 'alternative'. */
  altVersion?: string;
  /** Hierarquia de pertencimento (planeta > continente > país...). */
  parentId?: ID;
  /** Valores dos campos da categoria. */
  fields: Record<string, FieldValue>;
  /** Natureza por campo. */
  fieldNature: Record<string, InfoNature>;
  /** Campos personalizados livres (por registro). */
  customFields: CustomFieldValue[];
  notes: string;
  sources: SourceReference[];
  favorite: boolean;
  /** Para eventos: data/período. Para outros registros: origem/criação opcional. */
  date?: FictDate;
  endDate?: FictDate;
  createdAt: number;
  updatedAt: number;
}

/** Tipo de relação (embutido ou personalizado). */
export interface RelationType {
  id: string;
  universeId?: ID; // ausente = embutido
  label: string; // "Faz parte de"
  inverse: string; // "Contém"
  color?: string;
  /** Relações que expressam pertencimento hierárquico. */
  hierarchical?: boolean;
}

export interface Relationship {
  id: ID;
  universeId: ID;
  sourceId: ID;
  targetId: ID;
  typeId: string;
  note: string;
  start?: FictDate;
  end?: FictDate;
  canon: CanonStatus;
  createdAt: number;
}

export interface MediaAsset {
  id: ID;
  universeId: ID;
  name: string;
  mime: string;
  size: number;
  blob: Blob;
  thumb?: Blob;
  width?: number;
  height?: number;
  folder: string;
  tags: string[];
  description: string;
  credits: string;
  origin: string;
  createdAt: number;
}

export type IdeaStatus = 'new' | 'development' | 'approved' | 'incorporated' | 'discarded' | 'archived';

export interface Idea {
  id: ID;
  universeId?: ID; // ausente = caixa de entrada geral
  title: string;
  text: string;
  tags: string[];
  suggestedTypeId?: string;
  status: IdeaStatus;
  mediaIds: ID[];
  relatedRecordIds: ID[];
  convertedRecordId?: ID;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface CalendarMonth {
  name: string;
  days: number;
}

export interface CalendarEra {
  id: string;
  name: string;
  abbr: string;
  /** Ano absoluto em que a era começa. Anos da era contam a partir daqui (ano 1). */
  startYear: number;
}

export interface FictCalendar {
  id: ID;
  universeId: ID;
  name: string;
  months: CalendarMonth[];
  weekdays: string[];
  eras: CalendarEra[];
  isDefault: boolean;
  notes: string;
  createdAt: number;
}

export type MapKind =
  | 'political'
  | 'physical'
  | 'climate'
  | 'historical'
  | 'resources'
  | 'military'
  | 'routes'
  | 'biomes'
  | 'other';

export interface MapLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
}

export type MapElementKind = 'marker' | 'text' | 'line' | 'area' | 'symbol';

export interface MapElement {
  id: string;
  layerId: string;
  kind: MapElementKind;
  /** Pontos em coordenadas do mapa. marker/text/symbol usam 1 ponto. */
  points: [number, number][];
  label: string;
  color: string;
  fill?: string;
  strokeWidth?: number;
  fontSize?: number;
  icon?: string; // símbolo (castle, city, mountain...)
  recordId?: ID;
  dashed?: boolean;
  smooth?: boolean;
}

export interface WorldMap {
  id: ID;
  universeId: ID;
  name: string;
  kind: MapKind;
  description: string;
  width: number;
  height: number;
  background: string;
  baseMediaId?: ID;
  /** Registro que o mapa representa (planeta, continente...). */
  subjectRecordId?: ID;
  /** Momento histórico representado. */
  date?: FictDate;
  layers: MapLayer[];
  elements: MapElement[];
  showLegend: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface RecordVersion {
  id: ID;
  universeId: ID;
  recordId: ID;
  snapshot: WorldRecord;
  reason: string;
  createdAt: number;
}

export interface Word {
  id: ID;
  universeId: ID;
  languageId: ID;
  word: string;
  translation: string;
  pronunciation: string;
  partOfSpeech: string;
  examples: string;
  notes: string;
  /** Palavras relacionadas (cognatos, étimos) em qualquer idioma. */
  relatedWordIds: ID[];
  createdAt: number;
}

/** Regra fundamental do universo, usada pela central de consistência. */
export interface WorldRule {
  id: ID;
  universeId: ID;
  title: string;
  description: string;
  /** Termos que, se aparecerem juntos em um registro, indicam possível violação. */
  keywords: string[];
  /** Tipos de registro aos quais a regra se aplica (vazio = todos). */
  typeIds: string[];
  /** Registro que define a regra (ex.: sistema de magia). */
  sourceRecordId?: ID;
  canon: CanonStatus;
  createdAt: number;
}

export type AlertResolution = 'accepted' | 'intentional' | 'exception' | 'ignored';

export interface AlertResolutionEntry {
  id: string; // chave determinística do alerta
  universeId: ID;
  resolution: AlertResolution;
  justification: string;
  createdAt: number;
}

export interface Decision {
  id: ID;
  universeId: ID;
  title: string;
  text: string;
  recordIds: ID[];
  createdAt: number;
}

export interface RecordTemplate {
  id: ID;
  universeId?: ID; // ausente = global
  typeId: string;
  name: string;
  data: Partial<WorldRecord>;
  createdAt: number;
}

/** Definição de tipo personalizado criado pelo usuário em um universo. */
export interface CustomType {
  id: string;
  universeId: ID;
  moduleId: string;
  label: string;
  plural: string;
  icon: string;
  groups: FieldGroup[];
  createdAt: number;
}

/** Campos adicionados pelo usuário a um tipo existente, dentro de um universo. */
export interface TypeFieldExtension {
  id: string; // `${universeId}:${typeId}`
  universeId: ID;
  typeId: string;
  fields: FieldDef[];
}

export interface SettingEntry {
  key: string;
  value: unknown;
}
