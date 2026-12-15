import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeftRight, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { RecordPicker } from '../../components/RecordPicker';
import { Button } from '../../components/ui/Button';
import { FictDateInput, FieldWrap } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Badge, EmptyState } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Modal';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { CANON_STATUS } from '../../modules/registry/labels';
import { isSymmetric } from '../../modules/registry/relationTypes';
import { createRecord } from '../../services/recordService';
import { createRelation, deleteRelation, relationLabel, updateRelation } from '../../services/relationService';
import { resolveType } from '../../services/typeService';
import { confirmAction, errorToast, toast } from '../../stores/uiStore';
import type { CanonStatus, FictDate, Relationship, WorldRecord } from '../../types';
import { formatRange } from '../../utils/fictDate';

export function useRecordRelations(recordId: string) {
  return useLiveQuery(async () => {
    const [out, inc] = await Promise.all([db.relations.where('sourceId').equals(recordId).toArray(), db.relations.where('targetId').equals(recordId).toArray()]);
    const rels = [...out, ...inc];
    const others = await db.records.bulkGet(rels.map((r) => (r.sourceId === recordId ? r.targetId : r.sourceId)));
    const map = new Map<string, WorldRecord>();
    others.forEach((o) => o && map.set(o.id, o));
    return { rels, others: map };
  }, [recordId]);
}

export function RelationsPanel({ record }: { record: WorldRecord }) {
  const { universe, relationTypes, types, calendar } = useU();
  const data = useRecordRelations(record.id);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Relationship | null>(null);
  const grouped = useMemo(() => {
    const g = new Map<string, Relationship[]>();
    for (const r of data?.rels ?? []) {
      const label = relationLabel(r, record.id, relationTypes);
      g.set(label, [...(g.get(label) ?? []), r]);
    }
    return [...g.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [data, record.id, relationTypes]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h3 className="font-display text-lg font-semibold">Relações</h3>
        <span className="text-xs text-faint">{data?.rels.length ?? 0}</span>
        <Button size="sm" variant="primary" icon="link" className="ml-auto" onClick={() => setAdding(true)}>
          Nova relação
        </Button>
      </div>
      {data && data.rels.length === 0 ? (
        <EmptyState icon="share-2" title="Sem relações ainda" text={`Conecte "${record.name}" a lugares, povos, eventos ou personagens. Ex.: "vive em", "membro de", "participou de".`}>
          <Button icon="link" onClick={() => setAdding(true)}>
            Criar relação
          </Button>
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {grouped.map(([label, rels]) => (
            <div key={label} className="surface-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-line px-4 py-2 text-xs font-semibold tracking-wide text-muted uppercase">
                <span className="h-2 w-2 rounded-full" style={{ background: relationTypes.get(rels[0].typeId)?.color }} />
                {label}
              </div>
              <ul className="divide-y divide-line">
                {rels.map((rel) => {
                  const otherId = rel.sourceId === record.id ? rel.targetId : rel.sourceId;
                  const other = data!.others.get(otherId);
                  const when = formatRange(rel.start, rel.end, calendar);
                  return (
                    <li key={rel.id} className="group flex items-center gap-3 px-4 py-2.5">
                      <Icon name={other ? resolveType(other.typeId, types).icon : 'circle-help'} size={16} className="text-accent" />
                      <div className="min-w-0 flex-1">
                        {other ? (
                          <Link to={`/u/${universe.id}/r/${other.id}`} className="font-medium hover:text-accent">
                            {other.name}
                          </Link>
                        ) : (
                          <span className="text-danger">(registro removido)</span>
                        )}
                        <div className="text-xs text-faint">
                          {[when, rel.note].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      {rel.canon !== 'provisional' && <Badge color={CANON_STATUS[rel.canon].color}>{CANON_STATUS[rel.canon].label}</Badge>}
                      <button className="text-faint opacity-60 hover:text-ink group-hover:opacity-100" aria-label="Editar relação" onClick={() => setEditing(rel)}>
                        <Pencil size={15} />
                      </button>
                      <button
                        className="text-faint opacity-60 hover:text-danger group-hover:opacity-100"
                        aria-label="Excluir relação"
                        onClick={async () => {
                          if (await confirmAction({ title: 'Excluir relação?', message: `"${record.name}" — ${label} — "${other?.name ?? '?'}" será removida. Os registros não são afetados.`, danger: true, confirmLabel: 'Excluir' })) {
                            await deleteRelation(rel.id);
                            toast('Relação excluída.');
                          }
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
      <RelationModal open={adding || !!editing} relation={editing} record={record} onClose={() => { setAdding(false); setEditing(null); }} />
    </div>
  );
}

/** Criação/edição de uma relação a partir de um registro. */
export function RelationModal({ open, onClose, record, relation, presetTypeId, presetTargetId }: { open: boolean; onClose: () => void; record: WorldRecord; relation?: Relationship | null; presetTypeId?: string; presetTargetId?: string }) {
  const { universe, relationTypes, calendar, types } = useU();
  const [typeId, setTypeId] = useState('related-to');
  const [reverse, setReverse] = useState(false);
  const [targetId, setTargetId] = useState<string>();
  const [note, setNote] = useState('');
  const [start, setStart] = useState<FictDate>();
  const [end, setEnd] = useState<FictDate>();
  const [canon, setCanon] = useState<CanonStatus>('provisional');
  const [picking, setPicking] = useState(false);
  const target = useLiveQuery(() => (targetId ? db.records.get(targetId) : undefined), [targetId]);

  useEffect(() => {
    if (!open) return;
    if (relation) {
      setTypeId(relation.typeId);
      setReverse(relation.targetId === record.id);
      setTargetId(relation.sourceId === record.id ? relation.targetId : relation.sourceId);
      setNote(relation.note);
      setStart(relation.start);
      setEnd(relation.end);
      setCanon(relation.canon);
    } else {
      setTypeId(presetTypeId ?? 'related-to');
      setReverse(false);
      setTargetId(presetTargetId);
      setNote('');
      setStart(undefined);
      setEnd(undefined);
      setCanon(record.canon === 'alternative' ? 'alternative' : 'provisional');
    }
  }, [open, relation, record, presetTypeId, presetTargetId]);

  const t = relationTypes.get(typeId);
  const typesList = [...relationTypes.values()];
  const save = async () => {
    if (!targetId) return;
    const sourceId = reverse ? targetId : record.id;
    const tgt = reverse ? record.id : targetId;
    try {
      if (relation) await updateRelation(relation.id, { typeId, sourceId, targetId: tgt, note, start, end, canon });
      else await createRelation({ universeId: universe.id, sourceId, targetId: tgt, typeId, note, start, end, canon });
      toast(relation ? 'Relação atualizada.' : 'Relação criada.');
      onClose();
    } catch (e) {
      errorToast(e);
    }
  };
  const sentence = (
    <span>
      <strong>{reverse ? target?.name ?? '…' : record.name}</strong> <span className="text-accent">{t?.label.toLowerCase()}</span> <strong>{reverse ? record.name : target?.name ?? '…'}</strong>
    </span>
  );
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={relation ? 'Editar relação' : 'Nova relação'}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!targetId} onClick={save}>
            {relation ? 'Salvar' : 'Criar relação'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-accent/25 bg-accent/5 px-4 py-3 text-sm">{sentence}</div>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <FieldWrap label="Tipo de relação" htmlFor="rel-type">
            <select id="rel-type" className="field" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
              {typesList.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.label}
                  {!isSymmetric(rt) ? ` ↔ ${rt.inverse}` : ''}
                </option>
              ))}
            </select>
          </FieldWrap>
          {t && !isSymmetric(t) && (
            <div className="flex items-end">
              <Button onClick={() => setReverse(!reverse)} title="Inverter direção">
                <ArrowLeftRight size={16} /> Inverter
              </Button>
            </div>
          )}
        </div>
        <FieldWrap label="Registro relacionado">
          <button type="button" className="field flex items-center gap-2 text-left" onClick={() => setPicking(true)}>
            {target ? (
              <>
                <Icon name={resolveType(target.typeId, types).icon} size={15} className="text-accent" /> {target.name}
              </>
            ) : (
              <span className="text-faint">Escolher registro…</span>
            )}
          </button>
        </FieldWrap>
        <FieldWrap label="Nota" htmlFor="rel-note">
          <input id="rel-note" className="field" placeholder="Contexto, condições, observações…" value={note} onChange={(e) => setNote(e.target.value)} />
        </FieldWrap>
        <FieldWrap label="Início (opcional)" help="Use datas para relações que mudam com o tempo: posse de objetos, alianças, fronteiras. A central de consistência compara essas datas.">
          <FictDateInput value={start} onChange={setStart} calendar={calendar} />
        </FieldWrap>
        <FieldWrap label="Fim (opcional)">
          <FictDateInput value={end} onChange={setEnd} calendar={calendar} />
        </FieldWrap>
        <FieldWrap label="Canon da relação">
          <select className="field" value={canon} onChange={(e) => setCanon(e.target.value as CanonStatus)}>
            {Object.entries(CANON_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </FieldWrap>
      </div>
      <RecordPicker
        open={picking}
        onClose={() => setPicking(false)}
        excludeIds={[record.id]}
        onPick={(r) => {
          setTargetId(r.id);
          setPicking(false);
        }}
        onCreate={async (name) => {
          const typeIdNew = await chooseTypeForNew();
          const r = await createRecord({ universeId: universe.id, typeId: typeIdNew, name });
          setTargetId(r.id);
          setPicking(false);
          toast(`Registro "${name}" criado como ideia inicial. Defina o tipo correto na ficha, se necessário.`, 'info');
        }}
      />
    </Modal>
  );
  async function chooseTypeForNew() {
    // Sugere o tipo mais comum como destino deste tipo de relação; padrão: mesmo tipo do registro.
    const sample = await db.relations.where('[universeId+typeId]').equals([universe.id, typeId]).first();
    if (sample) {
      const other = await db.records.get(sample.targetId === record.id ? sample.sourceId : sample.targetId);
      if (other) return other.typeId;
    }
    return record.typeId;
  }
}
