import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/Misc';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { CANON_STATUS, RECORD_STATUS } from '../../modules/registry/labels';
import { fieldValueToText } from '../../services/markdownService';
import { restoreVersion, updateRecord } from '../../services/recordService';
import { resolveType } from '../../services/typeService';
import { askText, confirmAction, errorToast, toast } from '../../stores/uiStore';
import type { RecordVersion, WorldRecord } from '../../types';
import { formatDateTime } from '../../utils/text';

/** Linhas comparáveis de um registro (rótulo → texto). */
function flatten(r: WorldRecord, labels: Map<string, string>, cal?: Parameters<typeof fieldValueToText>[1]): Map<string, string> {
  const m = new Map<string, string>();
  m.set('Nome', r.name);
  m.set('Status', RECORD_STATUS[r.status]?.label ?? r.status);
  m.set('Canon', CANON_STATUS[r.canon]?.label ?? r.canon);
  m.set('Resumo', r.summary);
  m.set('Descrição completa', r.content);
  m.set('Tags', r.tags.join(', '));
  m.set('Observações', r.notes);
  for (const [k, v] of Object.entries(r.fields)) m.set(labels.get(k) ?? k, fieldValueToText(v, cal));
  for (const c of r.customFields) m.set(c.label, fieldValueToText(c.value, cal));
  return m;
}

/** Histórico de versões com comparação lado a lado e restauração. */
export function VersionsPanel({ record }: { record: WorldRecord }) {
  const { types, calendar } = useU();
  const versions = useLiveQuery(() => db.versions.where('recordId').equals(record.id).reverse().sortBy('createdAt'), [record.id]);
  const [selected, setSelected] = useState<RecordVersion | null>(null);
  const labels = useMemo(() => {
    const t = resolveType(record.typeId, types);
    const m = new Map<string, string>([['subtype', 'Subtipo']]);
    t.groups.forEach((g) => g.fields.forEach((f) => m.set(f.key, f.label)));
    return m;
  }, [record.typeId, types]);
  const diff = useMemo(() => {
    if (!selected) return [];
    const a = flatten(selected.snapshot, labels, calendar);
    const b = flatten(record, labels, calendar);
    const keys = [...new Set([...a.keys(), ...b.keys()])];
    return keys.map((k) => ({ k, before: a.get(k) ?? '', after: b.get(k) ?? '' })).filter((x) => x.before !== x.after);
  }, [selected, record, labels, calendar]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-display text-lg font-semibold">Histórico de versões</h3>
        <span className="text-xs text-faint">Uma versão é guardada automaticamente a cada 10 minutos de edição (máx. 50).</span>
        <Button
          size="sm"
          icon="save"
          className="ml-auto"
          onClick={async () => {
            const reason = await askText({ title: 'Salvar versão nomeada', label: 'Descrição da versão', placeholder: 'Ex.: Antes de reescrever a origem' });
            if (!reason) return;
            await updateRecord(record.id, {}, { forceVersion: true, reason });
            toast('Versão salva.');
          }}
        >
          Salvar versão agora
        </Button>
      </div>
      {versions && versions.length === 0 ? (
        <EmptyState icon="history" title="Ainda sem versões anteriores" text="Assim que você editar este registro, as versões anteriores aparecerão aqui para comparação e restauração." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <ul className="surface-card max-h-[60vh] divide-y divide-line overflow-y-auto">
            {versions?.map((v) => (
              <li key={v.id}>
                <button onClick={() => setSelected(v)} className={`w-full px-4 py-2.5 text-left text-sm ${selected?.id === v.id ? 'bg-accent/10' : 'hover:bg-surface-2'}`}>
                  <div className="font-medium">{formatDateTime(v.createdAt)}</div>
                  <div className="truncate text-xs text-faint">{v.reason}</div>
                </button>
              </li>
            ))}
          </ul>
          <div className="surface-card p-4">
            {!selected ? (
              <p className="py-10 text-center text-sm text-muted">Selecione uma versão para comparar com o estado atual.</p>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <div className="text-sm">
                    Diferenças entre <strong>{formatDateTime(selected.createdAt)}</strong> e a versão atual
                  </div>
                  <Button
                    size="sm"
                    icon="history"
                    className="ml-auto"
                    onClick={async () => {
                      if (!(await confirmAction({ title: 'Restaurar esta versão?', message: 'O estado atual será guardado como uma nova versão antes da restauração, então nada se perde.', confirmLabel: 'Restaurar' }))) return;
                      try {
                        await restoreVersion(selected.id);
                        toast('Versão restaurada.');
                        setSelected(null);
                      } catch (e) {
                        errorToast(e);
                      }
                    }}
                  >
                    Restaurar
                  </Button>
                </div>
                {diff.length === 0 ? (
                  <p className="text-sm text-muted">Sem diferenças de conteúdo (apenas metadados).</p>
                ) : (
                  <div className="space-y-3">
                    {diff.map((d) => (
                      <div key={d.k} className="text-sm">
                        <div className="mb-1 text-xs font-semibold text-muted uppercase">{d.k}</div>
                        <div className="grid gap-2 md:grid-cols-2">
                          <div className="rounded-lg border border-danger/25 bg-danger/5 p-2 whitespace-pre-wrap">{d.before || <em className="text-faint">vazio</em>}</div>
                          <div className="rounded-lg border border-success/25 bg-success/5 p-2 whitespace-pre-wrap">{d.after || <em className="text-faint">vazio</em>}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
