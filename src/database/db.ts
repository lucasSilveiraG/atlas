import Dexie, { type EntityTable } from 'dexie';
import type {
  AlertResolutionEntry,
  CustomType,
  Decision,
  FictCalendar,
  Idea,
  MediaAsset,
  RecordTemplate,
  RecordVersion,
  RelationType,
  Relationship,
  SettingEntry,
  TypeFieldExtension,
  Universe,
  Word,
  WorldMap,
  WorldRecord,
  WorldRule,
} from '../types';

/** Versão do formato de dados exportado. Incrementar quando o formato mudar. */
export const DATA_FORMAT_VERSION = 1;
export const DB_NAME = 'atlas';

/**
 * Banco IndexedDB do ATLAS (via Dexie).
 * Cada `version(n)` descreve o esquema; migrações futuras devem adicionar
 * `this.version(n+1).stores({...}).upgrade(tx => ...)` sem remover as anteriores.
 */
export class AtlasDB extends Dexie {
  universes!: EntityTable<Universe, 'id'>;
  records!: EntityTable<WorldRecord, 'id'>;
  relations!: EntityTable<Relationship, 'id'>;
  relationTypes!: EntityTable<RelationType, 'id'>;
  media!: EntityTable<MediaAsset, 'id'>;
  ideas!: EntityTable<Idea, 'id'>;
  calendars!: EntityTable<FictCalendar, 'id'>;
  maps!: EntityTable<WorldMap, 'id'>;
  versions!: EntityTable<RecordVersion, 'id'>;
  words!: EntityTable<Word, 'id'>;
  rules!: EntityTable<WorldRule, 'id'>;
  alertResolutions!: EntityTable<AlertResolutionEntry, 'id'>;
  decisions!: EntityTable<Decision, 'id'>;
  templates!: EntityTable<RecordTemplate, 'id'>;
  customTypes!: EntityTable<CustomType, 'id'>;
  fieldExtensions!: EntityTable<TypeFieldExtension, 'id'>;
  settings!: EntityTable<SettingEntry, 'key'>;

  constructor(name = DB_NAME) {
    super(name);
    this.version(1).stores({
      universes: 'id, name, archived, updatedAt, lastOpenedAt',
      records:
        'id, universeId, [universeId+typeId], [universeId+updatedAt], parentId, name, *tags, status, canon',
      relations: 'id, universeId, sourceId, targetId, typeId, [universeId+typeId]',
      relationTypes: 'id, universeId',
      media: 'id, universeId, [universeId+folder], createdAt',
      ideas: 'id, universeId, status, createdAt',
      calendars: 'id, universeId',
      maps: 'id, universeId, subjectRecordId, updatedAt',
      versions: 'id, recordId, universeId, createdAt',
      words: 'id, universeId, languageId, word',
      rules: 'id, universeId',
      alertResolutions: 'id, universeId',
      decisions: 'id, universeId, createdAt',
      templates: 'id, universeId, typeId',
      customTypes: 'id, universeId',
      fieldExtensions: 'id, universeId',
      settings: 'key',
    });
  }
}

export let db = new AtlasDB();

/** Usado por testes para isolar o banco. */
export function resetDatabase(name = DB_NAME): AtlasDB {
  db.close();
  db = new AtlasDB(name);
  return db;
}

/** Tabelas que pertencem a um universo (possuem universeId). Usado em exportação, duplicação e exclusão. */
export const UNIVERSE_TABLES = [
  'records',
  'relations',
  'relationTypes',
  'media',
  'ideas',
  'calendars',
  'maps',
  'versions',
  'words',
  'rules',
  'alertResolutions',
  'decisions',
  'templates',
  'customTypes',
  'fieldExtensions',
] as const;

export type UniverseTable = (typeof UNIVERSE_TABLES)[number];
