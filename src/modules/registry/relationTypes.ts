import type { RelationType } from '../../types';

/** Tipos de relação embutidos. O usuário pode criar outros por universo. */
export const BUILTIN_RELATION_TYPES: RelationType[] = [
  { id: 'part-of', label: 'Faz parte de', inverse: 'Contém', color: '#d4a256', hierarchical: true },
  { id: 'located-in', label: 'Localizado em', inverse: 'Abriga', color: '#c99a4d' },
  { id: 'lives-in', label: 'Vive em', inverse: 'Habitat de', color: '#6fbf73' },
  { id: 'member-of', label: 'Membro de', inverse: 'Tem como membro', color: '#5aa9e6' },
  { id: 'rules', label: 'Governa', inverse: 'Governado por', color: '#e0b84f' },
  { id: 'created-by', label: 'Criado por', inverse: 'Criou', color: '#b78be0' },
  { id: 'parent-of', label: 'Genitor de', inverse: 'Filho(a) de', color: '#e68a5a' },
  { id: 'descends-from', label: 'Descende de', inverse: 'Ancestral de', color: '#d9775b' },
  { id: 'sibling-of', label: 'Irmão(ã) de', inverse: 'Irmão(ã) de', color: '#e6a35a' },
  { id: 'spouse-of', label: 'Cônjuge de', inverse: 'Cônjuge de', color: '#e66a8a' },
  { id: 'mentor-of', label: 'Mentor de', inverse: 'Aprendiz de', color: '#8ab4f8' },
  { id: 'friend-of', label: 'Amigo de', inverse: 'Amigo de', color: '#7fd1b9' },
  { id: 'enemy-of', label: 'Inimigo de', inverse: 'Inimigo de', color: '#e05a5a' },
  { id: 'allied-with', label: 'Aliado de', inverse: 'Aliado de', color: '#4fb3a9' },
  { id: 'rival-of', label: 'Rival de', inverse: 'Rival de', color: '#e0875a' },
  { id: 'at-war-with', label: 'Em guerra com', inverse: 'Em guerra com', color: '#d0403f' },
  { id: 'dominates', label: 'Domina', inverse: 'Sob domínio de', color: '#a86bd1' },
  { id: 'depends-on', label: 'Depende de', inverse: 'Sustenta', color: '#9aa5b1' },
  { id: 'colonized', label: 'Colonizou', inverse: 'Colonizado por', color: '#b0703f' },
  { id: 'trades-with', label: 'Parceiro comercial de', inverse: 'Parceiro comercial de', color: '#d6c15a' },
  { id: 'former-enemy', label: 'Antigo inimigo de', inverse: 'Antigo inimigo de', color: '#9c6b6b' },
  { id: 'influences', label: 'Influencia', inverse: 'Influenciado por', color: '#7aa2f7' },
  { id: 'conflicts-with', label: 'Conflita com', inverse: 'Conflita com', color: '#e06c75' },
  { id: 'participated-in', label: 'Participou de', inverse: 'Teve a participação de', color: '#61afef' },
  { id: 'caused', label: 'Causou', inverse: 'Causado por', color: '#e5c07b' },
  { id: 'changed', label: 'Alterou', inverse: 'Alterado por', color: '#c678dd' },
  { id: 'speaks', label: 'Fala', inverse: 'Falado por', color: '#56b6c2' },
  { id: 'practices', label: 'Pratica', inverse: 'Praticada por', color: '#d19a66' },
  { id: 'worships', label: 'Cultua', inverse: 'Cultuado por', color: '#e8c26a' },
  { id: 'owned-by', label: 'Pertenceu a', inverse: 'Possuiu', color: '#c0a060' },
  { id: 'uses', label: 'Utiliza', inverse: 'Utilizado por', color: '#88c0d0' },
  { id: 'derived-from', label: 'É derivado de', inverse: 'Originou', color: '#a3be8c' },
  { id: 'created-in', label: 'Foi criado em', inverse: 'Local de criação de', color: '#b48ead' },
  { id: 'preys-on', label: 'Preda', inverse: 'Predado por', color: '#bf616a' },
  { id: 'symbiosis', label: 'Simbiose com', inverse: 'Simbiose com', color: '#8fbcbb' },
  { id: 'parasite-of', label: 'Parasita de', inverse: 'Hospedeiro de', color: '#9e7b5b' },
  { id: 'appears-in', label: 'Aparece em', inverse: 'Inclui', color: '#ebcb8b' },
  { id: 'related-to', label: 'Relacionado a', inverse: 'Relacionado a', color: '#8a93a6' },
];

/** Relações simétricas (inverso igual ao rótulo). */
export function isSymmetric(t: RelationType): boolean {
  return t.label === t.inverse;
}

/** Relações diplomáticas usadas na visualização política. */
export const DIPLOMATIC_RELATIONS = ['allied-with', 'rival-of', 'at-war-with', 'dominates', 'depends-on', 'colonized', 'trades-with', 'former-enemy'];
export const FAMILY_RELATIONS = ['parent-of', 'descends-from', 'sibling-of', 'spouse-of'];
export const ECOLOGY_RELATIONS = ['preys-on', 'symbiosis', 'parasite-of', 'lives-in'];
