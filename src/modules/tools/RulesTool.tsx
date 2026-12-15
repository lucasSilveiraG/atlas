import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router';
import { RecordPicker } from '../../components/RecordPicker';
import { Button } from '../../components/ui/Button';
import { AutoInput, FieldWrap, TagInput } from '../../components/ui/Field';
import { EmptyState } from '../../components/ui/Misc';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { CANON_STATUS } from '../../modules/registry/labels';
import { allTypes } from '../../services/typeService';
import { createRule, deleteRule, updateRule } from '../../services/worldService';
import { askText, confirmAction, toast } from '../../stores/uiStore';
import type { CanonStatus, WorldRule } from '../../types';

/**
 * Regras fundamentais do universo. Cada regra tem grupos de palavras-chave:
 * um registro que contenha TODOS os grupos é apontado como possível contradição
 * na central de consistência. Alternativas dentro de um grupo usam "|".
 */
export function RulesTool() {
  const { universe } = useU();
  const rules = useLiveQuery(() => db.rules.where('universeId').equals(universe.id).toArray(), [universe.id]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <p className="max-w-2xl flex-1 text-sm text-muted">
          Escreva regras explícitas (ex.: <em>“magia de cura não restaura membros perdidos”</em>) e as palavras que indicariam uma violação. O ATLAS apenas <strong>aponta</strong> registros suspeitos na{' '}
          <Link to={`/u/${universe.id}/consistency`} className="text-accent underline">
            central de consistência
          </Link>
          ; você decide se é erro, exceção justificada ou intencional.
        </p>
        <Button
          variant="primary"
          icon="plus"
          onClick={async () => {
            const title = await askText({ title: 'Nova regra', label: 'Enunciado da regra', placeholder: 'Ex.: Ninguém pode viajar entre planos sem um portal' });
            if (title) await createRule({ universeId: universe.id, title });
          }}
        >
          Nova regra
        </Button>
      </div>
      {rules && rules.length === 0 && <EmptyState icon="scale" title="Nenhuma regra registrada" text="Regras explícitas ajudam a manter a coerência do universo, especialmente em sistemas de magia e tecnologia." />}
      <div className="grid gap-4 xl:grid-cols-2">
        {rules?.map((r) => (
          <RuleCard key={r.id} rule={r} />
        ))}
      </div>
    </div>
  );
}

function RuleCard({ rule }: { rule: WorldRule }) {
  const { universe, types } = useU();
  const [picking, setPicking] = useState(false);
  const source = useLiveQuery(() => (rule.sourceRecordId ? db.records.get(rule.sourceRecordId) : undefined), [rule.sourceRecordId]);
  const up = (patch: Partial<WorldRule>) => updateRule(rule.id, patch);
  const typeList = allTypes(types);
  return (
    <div className="surface-card space-y-3 p-4">
      <AutoInput value={rule.title} onCommit={(v) => v.trim() && up({ title: v.trim() })} className="font-display text-lg font-semibold" aria-label="Enunciado" />
      <FieldWrap label="Explicação">
        <AutoInput multiline value={rule.description} onCommit={(v) => up({ description: v })} placeholder="Por que a regra existe, exceções conhecidas…" />
      </FieldWrap>
      <FieldWrap label="Grupos de palavras que indicam violação" help='Cada item é um grupo; TODOS os grupos precisam aparecer no registro. Use "|" para alternativas. Ex.: "restaur|regener" e "braço|perna|membro". Acentos são ignorados.'>
        <TagInput value={rule.keywords} onChange={(keywords) => up({ keywords })} placeholder="restaur|regener + Enter" />
      </FieldWrap>
      <div className="grid gap-3 sm:grid-cols-2">
        <FieldWrap label="Aplica-se a">
          <select className="field" value={rule.typeIds[0] ?? ''} onChange={(e) => up({ typeIds: e.target.value ? [e.target.value] : [] })}>
            <option value="">Todos os tipos</option>
            {typeList.map((t) => (
              <option key={t.id} value={t.id}>
                {t.plural}
              </option>
            ))}
          </select>
        </FieldWrap>
        <FieldWrap label="Status da regra">
          <select className="field" value={rule.canon} onChange={(e) => up({ canon: e.target.value as CanonStatus })}>
            {Object.entries(CANON_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </FieldWrap>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">Definida em:</span>
        {source ? (
          <Link to={`/u/${universe.id}/r/${source.id}`} className="text-accent hover:underline">
            {source.name}
          </Link>
        ) : (
          <span className="text-faint">nenhum registro</span>
        )}
        <Button size="sm" variant="ghost" onClick={() => setPicking(true)}>
          {source ? 'Trocar' : 'Vincular'}
        </Button>
        <Button
          size="sm"
          variant="danger"
          icon="trash"
          className="ml-auto"
          onClick={async () => {
            if (await confirmAction({ title: 'Excluir regra?', message: `"${rule.title}" e as resoluções de alertas ligadas a ela serão removidas.`, danger: true, confirmLabel: 'Excluir' })) {
              await deleteRule(rule.id);
              toast('Regra excluída.');
            }
          }}
        >
          Excluir
        </Button>
      </div>
      <RecordPicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(r) => {
          up({ sourceRecordId: r.id });
          setPicking(false);
        }}
        preferTypeIds={['magic-system', 'physical-law', 'technology']}
      />
    </div>
  );
}
