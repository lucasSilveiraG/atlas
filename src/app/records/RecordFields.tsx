import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { AutoInput, FictDateInput, FieldWrap, Switch, TagInput } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Modal';
import { useU } from '../../hooks/useUniverse';
import { INFO_NATURE } from '../../modules/registry/labels';
import type { RecordTypeDef } from '../../modules/registry/recordTypes';
import { setFieldNature, setRecordField, updateRecord } from '../../services/recordService';
import { addTypeField, removeTypeField } from '../../services/typeService';
import { confirmAction, errorToast, toast } from '../../stores/uiStore';
import type { CustomFieldValue, FieldDef, FieldKind, FieldValue, FictDate, InfoNature, WorldRecord } from '../../types';
import { isValidDate } from '../../utils/fictDate';

export const KIND_LABELS: Record<FieldKind, string> = {
  text: 'Texto curto',
  longtext: 'Texto longo',
  number: 'Número',
  select: 'Lista de opções',
  list: 'Lista de itens',
  date: 'Data fictícia',
  boolean: 'Sim / não',
  color: 'Cor',
};

function isFilled(v: FieldValue | undefined): boolean {
  if (v === undefined || v === null || v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') return isValidDate(v);
  return true;
}

export function FieldEditor({ def, value, onChange }: { def: FieldDef; value: FieldValue | undefined; onChange: (v: FieldValue | undefined) => void }) {
  const { calendar } = useU();
  const id = `f-${def.key}`;
  switch (def.kind) {
    case 'longtext':
      return <AutoInput id={id} multiline value={(value as string) ?? ''} onCommit={(v) => onChange(v)} placeholder={def.placeholder ?? '…'} />;
    case 'number':
      return <AutoInput id={id} value={value === undefined || value === null ? '' : String(value)} onCommit={(v) => onChange(v === '' ? undefined : Number.isNaN(Number(v)) ? v : Number(v))} placeholder={def.placeholder} />;
    case 'select':
      return (
        <>
          <input id={id} list={`${id}-opts`} className="field" defaultValue={(value as string) ?? ''} key={String(value ?? '')} onBlur={(e) => e.target.value !== (value ?? '') && onChange(e.target.value)} placeholder="Escolha ou digite…" />
          <datalist id={`${id}-opts`}>
            {def.options?.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </>
      );
    case 'list':
      return <TagInput value={Array.isArray(value) ? value : []} onChange={(v) => onChange(v)} placeholder="Adicionar item e Enter…" />;
    case 'date':
      return <FictDateInput value={isValidDate(value) ? value : undefined} onChange={(v) => onChange(v as FictDate | undefined)} calendar={calendar} />;
    case 'boolean':
      return <Switch checked={!!value} onChange={(v) => onChange(v)} label={value ? 'Sim' : 'Não'} />;
    case 'color':
      return (
        <div className="flex items-center gap-2">
          <input type="color" aria-label={def.label} value={(value as string) || '#d4a256'} onChange={(e) => onChange(e.target.value)} className="h-9 w-12 rounded-lg border border-line bg-transparent" />
          <span className="text-xs text-faint">{(value as string) || 'sem cor'}</span>
        </div>
      );
    default:
      return <AutoInput id={id} value={(value as string) ?? ''} onCommit={(v) => onChange(v)} placeholder={def.placeholder ?? '…'} />;
  }
}

function NaturePicker({ record, fieldKey }: { record: WorldRecord; fieldKey: string }) {
  const v = record.fieldNature[fieldKey];
  return (
    <select
      aria-label="Natureza da informação"
      title="Natureza: científica, especulativa ou regra fictícia do universo"
      className={`rounded-md border border-line bg-transparent px-1.5 py-0.5 text-[10px] ${v ? 'text-secondary' : 'text-faint'}`}
      value={v ?? ''}
      onChange={(e) => setFieldNature(record.id, fieldKey, (e.target.value || undefined) as InfoNature | undefined)}
    >
      <option value="">natureza —</option>
      {Object.entries(INFO_NATURE).map(([k, n]) => (
        <option key={k} value={k}>
          {n.short}
        </option>
      ))}
    </select>
  );
}

/** Grupos de campos da categoria (todos opcionais), campos do tipo e campos livres do registro. */
export function RecordFields({ record, type }: { record: WorldRecord; type: RecordTypeDef }) {
  const { universe } = useU();
  const [showEmpty, setShowEmpty] = useState(() => Object.keys(record.fields).length < 3);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState(false);

  const groups = type.groups;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-display text-lg font-semibold">Ficha de {type.label.toLowerCase()}</h3>
        <span className="text-xs text-faint">Todos os campos são opcionais.</span>
        <div className="ml-auto flex gap-2">
          <Switch checked={showEmpty} onChange={setShowEmpty} label="Mostrar campos vazios" />
          <Button size="sm" icon="plus" onClick={() => setAdding(true)}>
            Campo
          </Button>
        </div>
      </div>
      {type.subtypes && (
        <FieldWrap label="Subtipo" htmlFor="f-subtype">
          <FieldEditor def={{ key: 'subtype', label: 'Subtipo', kind: 'select', options: type.subtypes }} value={record.fields.subtype} onChange={(v) => setRecordField(record.id, 'subtype', v)} />
        </FieldWrap>
      )}
      {groups.map((g) => {
        const filled = g.fields.filter((f) => isFilled(record.fields[f.key]));
        if (!showEmpty && filled.length === 0) return null;
        const isOpen = openGroups[g.id] ?? (filled.length > 0 || showEmpty);
        const visible = showEmpty ? g.fields : filled;
        return (
          <section key={g.id} className="surface-card overflow-hidden">
            <button className="flex w-full items-center gap-2 px-4 py-3 text-left" onClick={() => setOpenGroups({ ...openGroups, [g.id]: !isOpen })} aria-expanded={isOpen}>
              <span className="font-medium">{g.label}</span>
              <span className="text-xs text-faint">
                {filled.length}/{g.fields.length}
              </span>
              <ChevronDown size={16} className={`ml-auto text-faint transition-transform ${isOpen ? '' : '-rotate-90'}`} />
            </button>
            {isOpen && (
              <div className="grid animate-fade-in gap-4 border-t border-line px-4 py-4 md:grid-cols-2">
                {visible.map((f) => (
                  <div key={f.key} className={f.kind === 'longtext' || f.kind === 'date' || f.kind === 'list' ? 'md:col-span-2' : ''}>
                    <FieldWrap
                      label={f.label}
                      help={f.help}
                      htmlFor={`f-${f.key}`}
                      extra={
                        <span className="flex items-center gap-1">
                          {f.nature && <NaturePicker record={record} fieldKey={f.key} />}
                          {g.id === 'custom' && (
                            <button
                              className="text-faint hover:text-danger"
                              title="Remover campo do tipo"
                              aria-label="Remover campo do tipo"
                              onClick={async () => {
                                if (await confirmAction({ title: `Remover o campo "${f.label}"?`, message: `O campo deixará de aparecer em todos os registros do tipo ${type.label} neste universo. Valores já preenchidos são mantidos nos registros e voltam se o campo for recriado com a mesma chave.`, danger: true, confirmLabel: 'Remover' }))
                                  removeTypeField(universe.id, type.id, f.key);
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </span>
                      }
                    >
                      <FieldEditor def={f} value={record.fields[f.key]} onChange={(v) => setRecordField(record.id, f.key, v)} />
                    </FieldWrap>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
      {!showEmpty && groups.every((g) => g.fields.every((f) => !isFilled(record.fields[f.key]))) && (
        <button onClick={() => setShowEmpty(true)} className="w-full rounded-xl border border-dashed border-line py-6 text-sm text-muted hover:border-accent hover:text-accent">
          Nenhum campo preenchido. Mostrar os {groups.reduce((n, g) => n + g.fields.length, 0)} campos sugeridos para {type.label.toLowerCase()}.
        </button>
      )}
      <CustomFieldsSection record={record} />
      <AddFieldModal open={adding} onClose={() => setAdding(false)} record={record} type={type} />
    </div>
  );
}

function CustomFieldsSection({ record }: { record: WorldRecord }) {
  if (!record.customFields.length) return null;
  const update = (i: number, patch: Partial<CustomFieldValue>) => updateRecord(record.id, (cur) => ({ customFields: cur.customFields.map((c, k) => (k === i ? { ...c, ...patch } : c)) }));
  return (
    <section className="surface-card px-4 py-4">
      <div className="mb-3 font-medium">Campos deste registro</div>
      <div className="grid gap-4 md:grid-cols-2">
        {record.customFields.map((c, i) => (
          <div key={c.key} className={c.kind === 'longtext' || c.kind === 'date' ? 'md:col-span-2' : ''}>
            <FieldWrap
              label={c.label}
              extra={
                <button className="text-faint hover:text-danger" aria-label="Remover campo" onClick={() => updateRecord(record.id, (cur) => ({ customFields: cur.customFields.filter((x) => x.key !== c.key) }))}>
                  <Trash2 size={13} />
                </button>
              }
            >
              <FieldEditor def={{ key: c.key, label: c.label, kind: c.kind }} value={c.value} onChange={(v) => update(i, { value: v ?? null })} />
            </FieldWrap>
          </div>
        ))}
      </div>
    </section>
  );
}

function AddFieldModal({ open, onClose, record, type }: { open: boolean; onClose: () => void; record: WorldRecord; type: RecordTypeDef }) {
  const { universe } = useU();
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<FieldKind>('text');
  const [options, setOptions] = useState('');
  const [scope, setScope] = useState<'record' | 'type'>('record');
  const submit = async () => {
    if (!label.trim()) return;
    try {
      if (scope === 'type') {
        await addTypeField(universe.id, type.id, { label: label.trim(), kind, options: kind === 'select' ? options.split(',').map((o) => o.trim()).filter(Boolean) : undefined });
        toast(`Campo "${label}" adicionado a todos os registros do tipo ${type.label}.`);
      } else {
        const key = `rf_${Date.now().toString(36)}`;
        await updateRecord(record.id, (cur) => ({ customFields: [...cur.customFields, { key, label: label.trim(), kind, value: kind === 'boolean' ? false : null }] }));
      }
      setLabel('');
      setOptions('');
      onClose();
    } catch (e) {
      errorToast(e);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo campo personalizado"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" icon="plus" disabled={!label.trim()} onClick={submit}>
            Adicionar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FieldWrap label="Nome do campo" htmlFor="cf-label">
          <input id="cf-label" autoFocus className="field" placeholder="Ex.: Signo de nascimento, Velocidade máxima…" value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
        </FieldWrap>
        <FieldWrap label="Tipo de dado">
          <select className="field" value={kind} onChange={(e) => setKind(e.target.value as FieldKind)}>
            {Object.entries(KIND_LABELS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </FieldWrap>
        {kind === 'select' && (
          <FieldWrap label="Opções (separadas por vírgula)">
            <input className="field" value={options} onChange={(e) => setOptions(e.target.value)} placeholder="Baixo, Médio, Alto" />
          </FieldWrap>
        )}
        <FieldWrap label="Onde usar">
          <div className="space-y-2 text-sm">
            <label className="flex items-start gap-2">
              <input type="radio" checked={scope === 'record'} onChange={() => setScope('record')} className="mt-1" />
              <span>
                Só neste registro <span className="block text-xs text-faint">Ideal para um detalhe único.</span>
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="radio" checked={scope === 'type'} onChange={() => setScope('type')} className="mt-1" />
              <span>
                Em todos os registros do tipo “{type.label}” <span className="block text-xs text-faint">Aparece na ficha de todos, neste universo.</span>
              </span>
            </label>
          </div>
        </FieldWrap>
        <p className="flex items-center gap-1 text-xs text-faint">
          <Plus size={12} /> Os campos personalizados são exportados junto com o universo.
        </p>
      </div>
    </Modal>
  );
}
