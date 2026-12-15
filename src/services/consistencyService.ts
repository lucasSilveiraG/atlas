import { db } from '../database/db';
import type { RecordTypeDef } from '../modules/registry/recordTypes';
import type { AlertResolution, AlertResolutionEntry, FictCalendar, FictDate, ID, Relationship, WorldRecord, WorldRule } from '../types';
import { definitelyBefore, formatFictDate, isValidDate } from '../utils/fictDate';
import { normalize } from '../utils/text';
import { fieldValueToText } from './markdownService';
import { track } from './saveStatus';
import { loadTypeContext, resolveType, type TypeContext } from './typeService';

/**
 * Central de consistência: validações baseadas SOMENTE em regras explícitas e
 * relações registradas. Nenhuma correção é feita automaticamente.
 */
export type AlertLevel = 'incomplete' | 'possible' | 'conflict' | 'pending';

export interface ConsistencyAlert {
  id: string; // determinístico: permite lembrar a resolução do usuário
  level: AlertLevel;
  check: string;
  title: string;
  detail: string;
  recordIds: ID[];
  ruleId?: ID;
}

export const ALERT_LEVELS: Record<AlertLevel, { label: string; color: string; order: number }> = {
  conflict: { label: 'Conflito com regra registrada', color: 'var(--c-danger)', order: 0 },
  possible: { label: 'Possível inconsistência', color: 'var(--c-warn)', order: 1 },
  pending: { label: 'Pendente de decisão', color: 'var(--c-info)', order: 2 },
  incomplete: { label: 'Informação incompleta', color: 'var(--c-muted)', order: 3 },
};

interface Input {
  records: WorldRecord[];
  relations: Relationship[];
  rules: WorldRule[];
  ctx: TypeContext;
  calendar?: FictCalendar;
}

function lifespanOf(r: WorldRecord, type: RecordTypeDef): { start?: FictDate; end?: FictDate } {
  if (type.dated) return { start: r.date, end: r.endDate ?? r.date };
  const ls = type.lifespan;
  const start = ls ? r.fields[ls.start] : undefined;
  const end = ls?.end ? r.fields[ls.end] : undefined;
  return {
    start: isValidDate(start) ? start : r.date,
    end: isValidDate(end) ? end : r.endDate,
  };
}

/** Verifica se o texto satisfaz todos os grupos de palavras-chave (alternativas separadas por "|"). */
export function matchesRule(text: string, keywords: string[]): boolean {
  const groups = keywords.map((k) => k.split('|').map((x) => normalize(x)).filter(Boolean)).filter((g) => g.length);
  if (!groups.length) return false;
  return groups.every((alts) => alts.some((a) => text.includes(a)));
}

export function runChecks({ records, relations, rules, ctx, calendar }: Input): ConsistencyAlert[] {
  const alerts: ConsistencyAlert[] = [];
  const byId = new Map(records.map((r) => [r.id, r]));
  const types = new Map<string, RecordTypeDef>();
  const typeOf = (r: WorldRecord) => {
    let t = types.get(r.typeId);
    if (!t) {
      t = resolveType(r.typeId, ctx);
      types.set(r.typeId, t);
    }
    return t;
  };
  const fmt = (d?: FictDate) => formatFictDate(d, calendar);
  const active = records.filter((r) => r.status !== 'archived' && r.canon !== 'discarded');

  // 1. Informação incompleta
  for (const r of active) {
    const t = typeOf(r);
    if ((r.status === 'canon' || r.status === 'approved' || r.canon === 'canon') && !r.summary.trim() && !r.content.trim()) {
      alerts.push({ id: `incomplete-desc:${r.id}`, level: 'incomplete', check: 'Descrição', title: `"${r.name}" é canon mas não tem descrição`, detail: 'Registros aprovados ou canon devem ter ao menos uma descrição curta.', recordIds: [r.id] });
    }
    if (t.dated && !isValidDate(r.date)) {
      alerts.push({ id: `incomplete-date:${r.id}`, level: 'incomplete', check: 'Data', title: `${t.label} "${r.name}" não tem data`, detail: 'Sem data, o registro não aparece nas linhas do tempo. Datas aproximadas são aceitas.', recordIds: [r.id] });
    }
  }

  // 2. Datas de vida invertidas
  for (const r of active) {
    const { start, end } = lifespanOf(r, typeOf(r));
    if (start && end && definitelyBefore(end, start)) {
      alerts.push({ id: `inverted-life:${r.id}`, level: 'conflict', check: 'Cronologia', title: `"${r.name}" termina antes de começar`, detail: `Início em ${fmt(start)}, fim em ${fmt(end)}.`, recordIds: [r.id] });
    }
  }

  // 3. Relações fora do período de existência de seus participantes
  for (const rel of relations) {
    if (rel.canon === 'discarded') continue;
    const a = byId.get(rel.sourceId);
    const b = byId.get(rel.targetId);
    if (!a || !b) continue;
    if (rel.start && rel.end && definitelyBefore(rel.end, rel.start)) {
      alerts.push({ id: `rel-inverted:${rel.id}`, level: 'conflict', check: 'Cronologia', title: `Relação entre "${a.name}" e "${b.name}" termina antes de começar`, detail: `${fmt(rel.start)} → ${fmt(rel.end)}`, recordIds: [a.id, b.id] });
    }
    const ta = typeOf(a);
    const tb = typeOf(b);
    // Data de referência da relação: a própria data ou a data do evento envolvido.
    const pairs: [WorldRecord, RecordTypeDef, WorldRecord, RecordTypeDef][] = [
      [a, ta, b, tb],
      [b, tb, a, ta],
    ];
    for (const [subject, st, other, ot] of pairs) {
      if (st.dated) continue; // eventos são a referência, não o sujeito
      const refDate = rel.start ?? (ot.dated ? other.date : undefined);
      const refEnd = rel.start ?? (ot.dated ? other.endDate ?? other.date : undefined);
      if (!refDate) continue;
      const life = lifespanOf(subject, st);
      if (life.start && definitelyBefore(refDate, life.start)) {
        alerts.push({
          id: `before-origin:${rel.id}:${subject.id}`,
          level: 'possible',
          check: 'Cronologia',
          title: `"${subject.name}" aparece antes de existir`,
          detail: `${st.label} com início em ${fmt(life.start)}, mas está ligado a "${other.name}" em ${fmt(refDate)}.`,
          recordIds: [subject.id, other.id],
        });
      }
      if (refEnd && life.end && !st.dated && definitelyBefore(life.end, refEnd) && ot.dated) {
        alerts.push({
          id: `after-end:${rel.id}:${subject.id}`,
          level: 'possible',
          check: 'Cronologia',
          title: `"${subject.name}" aparece depois de seu fim`,
          detail: `Fim registrado em ${fmt(life.end)}, mas participa de "${other.name}" em ${fmt(refEnd)}.`,
          recordIds: [subject.id, other.id],
        });
      }
    }
  }

  // 4. Pertencimento a dois lugares do mesmo tipo (ex.: cidade em dois planetas)
  const containers = new Map<ID, Set<ID>>();
  const addContainer = (child: ID, parent: ID) => {
    if (!containers.has(child)) containers.set(child, new Set());
    containers.get(child)!.add(parent);
  };
  for (const r of active) if (r.parentId) addContainer(r.id, r.parentId);
  for (const rel of relations) if ((rel.typeId === 'part-of' || rel.typeId === 'located-in') && rel.canon !== 'discarded' && !rel.end) addContainer(rel.sourceId, rel.targetId);
  // inclui ancestrais herdados para detectar "cidade em dois planetas" através da hierarquia
  const ancestorsOf = (id: ID): ID[] => {
    const out: ID[] = [];
    const seen = new Set<ID>([id]);
    const queue = [...(containers.get(id) ?? [])];
    while (queue.length) {
      const c = queue.shift()!;
      if (seen.has(c)) continue;
      seen.add(c);
      out.push(c);
      queue.push(...(containers.get(c) ?? []));
    }
    return out;
  };
  for (const [child] of containers) {
    const r = byId.get(child);
    if (!r) continue;
    const anc = ancestorsOf(child).map((id) => byId.get(id)).filter(Boolean) as WorldRecord[];
    const byType = new Map<string, WorldRecord[]>();
    for (const x of anc) byType.set(x.typeId, [...(byType.get(x.typeId) ?? []), x]);
    for (const [typeId, list] of byType) {
      if (list.length < 2) continue;
      // Ignora casos em que um é ancestral do outro (ex.: região dentro de região).
      const independent = list.filter((x) => !list.some((y) => y.id !== x.id && ancestorsOf(y.id).includes(x.id)));
      if (independent.length < 2) continue;
      const t = resolveType(typeId, ctx);
      alerts.push({
        id: `multi-parent:${child}:${typeId}`,
        level: 'possible',
        check: 'Geografia',
        title: `"${r.name}" está associado a mais de um ${t.label.toLowerCase()}`,
        detail: `Pertence a: ${independent.map((x) => x.name).join(', ')}. Se for intencional (fronteira, portal, mudança histórica), marque como intencional ou adicione datas à relação.`,
        recordIds: [child, ...independent.map((x) => x.id)],
      });
    }
  }

  // 5. Idade divergente das datas de nascimento/morte
  for (const r of active) {
    const t = typeOf(r);
    if (!t.lifespan || t.lifespan.start !== 'birthDate') continue;
    const age = Number(String(r.fields.age ?? '').replace(/[^\d.-]/g, ''));
    const b = r.fields.birthDate;
    const d = r.fields.deathDate;
    if (!age || !isValidDate(b) || !isValidDate(d)) continue;
    const span = d.year - b.year;
    const tol = (b.uncertainty ?? 0) + (d.uncertainty ?? 0) + 1;
    if (Math.abs(span - age) > tol) {
      alerts.push({ id: `age:${r.id}`, level: 'possible', check: 'Personagens', title: `Idade de "${r.name}" diverge das datas`, detail: `Idade registrada: ${age}. Entre nascimento e morte: ${span} anos.`, recordIds: [r.id] });
    }
  }

  // 6. Espécies em ambientes incompatíveis (regra explícita na ficha da espécie)
  for (const r of active) {
    const incompat = r.fields.incompatibleBiomes;
    if (!Array.isArray(incompat) || !incompat.length) continue;
    const bad = incompat.map(normalize).filter(Boolean);
    for (const rel of relations) {
      if (rel.sourceId !== r.id || rel.typeId !== 'lives-in') continue;
      const place = byId.get(rel.targetId);
      if (!place) continue;
      const placeTexts = [place.name, fieldValueToText(place.fields.subtype), fieldValueToText(place.fields.biome), fieldValueToText(place.fields.biomes)].map(normalize);
      const hit = bad.find((b) => placeTexts.some((p) => p && p.includes(b)));
      if (hit) {
        alerts.push({ id: `biome:${r.id}:${place.id}`, level: 'conflict', check: 'Ecologia', title: `"${r.name}" vive em ambiente incompatível`, detail: `A ficha da espécie lista "${hit}" como ambiente incompatível, mas ela vive em "${place.name}".`, recordIds: [r.id, place.id] });
      }
    }
  }

  // 7. Regras fundamentais (palavras-chave)
  for (const rule of rules) {
    if (rule.canon === 'discarded' || !rule.keywords.length) continue;
    for (const r of active) {
      if (r.id === rule.sourceRecordId) continue;
      if (rule.typeIds.length && !rule.typeIds.includes(r.typeId)) continue;
      const text = normalize([r.name, r.summary, r.content, r.notes, ...Object.values(r.fields).map((v) => fieldValueToText(v))].join(' '));
      if (matchesRule(text, rule.keywords)) {
        alerts.push({
          id: `rule:${rule.id}:${r.id}`,
          level: 'conflict',
          check: 'Regras',
          title: `"${r.name}" pode contradizer a regra "${rule.title}"`,
          detail: rule.description || `Termos encontrados: ${rule.keywords.join(' + ')}`,
          recordIds: rule.sourceRecordId ? [r.id, rule.sourceRecordId] : [r.id],
          ruleId: rule.id,
        });
      }
    }
  }

  // 8. Canon apoiado em material descartado ou alternativo
  for (const r of active) {
    if (r.canon !== 'canon') continue;
    const parent = r.parentId ? byId.get(r.parentId) : undefined;
    if (parent && (parent.canon === 'discarded' || parent.canon === 'alternative')) {
      alerts.push({ id: `canon-parent:${r.id}`, level: 'pending', check: 'Canon', title: `"${r.name}" (canon) pertence a um registro ${parent.canon === 'discarded' ? 'descartado' : 'alternativo'}`, detail: `"${parent.name}" não faz parte do canon principal. Decida qual versão vale.`, recordIds: [r.id, parent.id] });
    }
  }
  for (const rel of relations) {
    const a = byId.get(rel.sourceId);
    const b = byId.get(rel.targetId);
    if (!a || !b) continue;
    const pair = [a, b];
    const canonOne = pair.find((x) => x.canon === 'canon');
    const other = pair.find((x) => x !== canonOne && (x.canon === 'discarded' || x.canon === 'alternative'));
    if (canonOne && other && rel.canon !== 'alternative' && rel.canon !== 'discarded') {
      alerts.push({ id: `canon-rel:${rel.id}`, level: 'pending', check: 'Canon', title: `Relação canon liga "${canonOne.name}" a material ${other.canon === 'discarded' ? 'descartado' : 'alternativo'}`, detail: `"${other.name}" está marcado como ${other.canon === 'discarded' ? 'descartado' : 'versão alternativa'}. Marque a relação como alternativa ou revise.`, recordIds: [canonOne.id, other.id] });
    }
  }

  // 9. Registros aguardando revisão
  for (const r of active) {
    if (r.status === 'review') {
      alerts.push({ id: `review:${r.id}`, level: 'pending', check: 'Revisão', title: `"${r.name}" aguarda revisão`, detail: 'Aprove, marque como canon ou devolva para desenvolvimento.', recordIds: [r.id] });
    }
  }

  return alerts.sort((x, y) => ALERT_LEVELS[x.level].order - ALERT_LEVELS[y.level].order);
}

export async function computeAlerts(universeId: ID): Promise<{ alerts: ConsistencyAlert[]; resolutions: Map<string, AlertResolutionEntry> }> {
  const [records, relations, rules, ctx, calendars, res] = await Promise.all([
    db.records.where('universeId').equals(universeId).toArray(),
    db.relations.where('universeId').equals(universeId).toArray(),
    db.rules.where('universeId').equals(universeId).toArray(),
    loadTypeContext(universeId),
    db.calendars.where('universeId').equals(universeId).toArray(),
    db.alertResolutions.where('universeId').equals(universeId).toArray(),
  ]);
  const calendar = calendars.find((c) => c.isDefault) ?? calendars[0];
  return { alerts: runChecks({ records, relations, rules, ctx, calendar }), resolutions: new Map(res.map((r) => [r.id, r])) };
}

export async function resolveAlert(universeId: ID, alertId: string, resolution: AlertResolution, justification = ''): Promise<void> {
  await track(db.alertResolutions.put({ id: alertId, universeId, resolution, justification, createdAt: Date.now() }));
}

export async function reopenAlert(alertId: string): Promise<void> {
  await track(db.alertResolutions.delete(alertId));
}
