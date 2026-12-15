import type { AlertResolution, CanonStatus, IdeaStatus, InfoNature, MapKind, RecordStatus, UniverseStatus } from '../../types';

export const RECORD_STATUS: Record<RecordStatus, { label: string; color: string; hint: string }> = {
  idea: { label: 'Ideia inicial', color: 'var(--c-muted)', hint: 'Apenas uma semente; ainda não é fato.' },
  development: { label: 'Em desenvolvimento', color: 'var(--c-info)', hint: 'Sendo trabalhado.' },
  review: { label: 'Em revisão', color: 'var(--c-warn)', hint: 'Pronto para revisar.' },
  approved: { label: 'Aprovado', color: 'var(--c-success)', hint: 'Aprovado, mas ainda não marcado como canon.' },
  canon: { label: 'Canon', color: 'var(--c-accent)', hint: 'Fato oficial do universo.' },
  archived: { label: 'Arquivado', color: 'var(--c-faint)', hint: 'Fora de uso, preservado.' },
};

export const CANON_STATUS: Record<CanonStatus, { label: string; color: string; hint: string }> = {
  canon: { label: 'Canon', color: 'var(--c-accent)', hint: 'Faz parte da versão oficial.' },
  provisional: { label: 'Provisória', color: 'var(--c-info)', hint: 'Válida por enquanto, pode mudar.' },
  alternative: { label: 'Alternativa', color: 'var(--c-secondary)', hint: 'Pertence a uma versão alternativa; não se mistura ao canon.' },
  unapproved: { label: 'Não aprovada', color: 'var(--c-warn)', hint: 'Ainda não deve ser tratada como fato.' },
  discarded: { label: 'Descartada', color: 'var(--c-faint)', hint: 'Descartada, mantida para referência.' },
};

export const INFO_NATURE: Record<InfoNature, { label: string; short: string }> = {
  scientific: { label: 'Científica (segue a ciência real)', short: 'Científica' },
  speculative: { label: 'Especulativa (plausível, não comprovada)', short: 'Especulativa' },
  fictional: { label: 'Regra fictícia do universo', short: 'Fictícia' },
};

export const IDEA_STATUS: Record<IdeaStatus, { label: string; color: string }> = {
  new: { label: 'Não analisada', color: 'var(--c-warn)' },
  development: { label: 'Em desenvolvimento', color: 'var(--c-info)' },
  approved: { label: 'Aprovada', color: 'var(--c-success)' },
  incorporated: { label: 'Incorporada', color: 'var(--c-accent)' },
  discarded: { label: 'Descartada', color: 'var(--c-faint)' },
  archived: { label: 'Arquivada', color: 'var(--c-faint)' },
};

export const UNIVERSE_STATUS: Record<UniverseStatus, string> = {
  seed: 'Semente',
  growing: 'Em expansão',
  mature: 'Maduro',
  paused: 'Pausado',
};

export const MAP_KINDS: Record<MapKind, string> = {
  political: 'Político',
  physical: 'Físico',
  climate: 'Climático',
  historical: 'Histórico',
  resources: 'Recursos',
  military: 'Militar',
  routes: 'Rotas',
  biomes: 'Biomas',
  other: 'Outro',
};

export const ALERT_RESOLUTIONS: Record<AlertResolution, string> = {
  accepted: 'Aceito (a corrigir)',
  intentional: 'Intencional',
  exception: 'Exceção justificada',
  ignored: 'Ignorado',
};

export const GENRES = [
  'Fantasia',
  'Alta fantasia',
  'Fantasia sombria',
  'Fantasia urbana',
  'Ficção científica',
  'Space opera',
  'Cyberpunk',
  'Steampunk',
  'Pós-apocalíptico',
  'Terror',
  'História alternativa',
  'Mitológico',
  'Realismo mágico',
  'Outro',
];
