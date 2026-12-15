import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { RecordPicker } from '../../components/RecordPicker';
import { Button } from '../../components/ui/Button';
import { FieldWrap } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { RECORD_MODULES } from '../../modules/registry/modules';
import { createFromTemplate, createRecord } from '../../services/recordService';
import { allTypes, createCustomType, typesOfModule } from '../../services/typeService';
import { askText, errorToast, toast } from '../../stores/uiStore';
import type { WorldRecord } from '../../types';

export function CreateRecordModal({
  open,
  onClose,
  moduleId,
  defaultTypeId,
  defaultParentId,
  initialName = '',
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  moduleId?: string;
  defaultTypeId?: string;
  defaultParentId?: string;
  initialName?: string;
  onCreated: (r: WorldRecord) => void;
}) {
  const { universe, types } = useU();
  const options = useMemo(() => (moduleId ? typesOfModule(moduleId, types) : allTypes(types)), [moduleId, types]);
  const [typeId, setTypeId] = useState(defaultTypeId ?? options[0]?.id);
  const [name, setName] = useState(initialName);
  const [subtype, setSubtype] = useState('');
  const [parentId, setParentId] = useState<string | undefined>(defaultParentId);
  const [templateId, setTemplateId] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setTypeId(defaultTypeId ?? options[0]?.id);
      setName(initialName);
      setParentId(defaultParentId);
      setSubtype('');
      setTemplateId('');
    }
  }, [open, defaultTypeId, defaultParentId, initialName, options]);
  const type = options.find((t) => t.id === typeId) ?? options[0];
  const parent = useLiveQuery(() => (parentId ? db.records.get(parentId) : undefined), [parentId]);
  const templates = useLiveQuery(() => db.templates.filter((t) => t.typeId === typeId && (!t.universeId || t.universeId === universe.id)).toArray(), [typeId, universe.id]) ?? [];

  const submit = async () => {
    if (!name.trim() || !type) return;
    setBusy(true);
    try {
      const r = templateId
        ? await createFromTemplate(templateId, universe.id, name)
        : await createRecord({ universeId: universe.id, typeId: type.id, name, parentId, fields: subtype ? { subtype } : {} });
      if (templateId && (parentId || subtype)) {
        await db.records.update(r.id, { parentId, fields: { ...r.fields, ...(subtype ? { subtype } : {}) } });
      }
      toast(`${type.label} "${r.name}" criado.`);
      onCreated(r);
    } catch (e) {
      errorToast(e);
    } finally {
      setBusy(false);
    }
  };

  const newCustomType = async () => {
    const label = await askText({ title: 'Novo tipo de registro', label: 'Nome do tipo (singular)', placeholder: 'Ex.: Nave estelar, Constelação, Profissão…' });
    if (!label) return;
    const ct = await createCustomType(universe.id, moduleId ?? 'cosmology', label);
    setTypeId(ct.id);
    toast(`Tipo "${label}" criado. Adicione campos a ele em Universo → Tipos e campos.`);
  };

  const grouped = moduleId ? [{ id: moduleId, label: '', types: options }] : RECORD_MODULES.map((m) => ({ id: m.id, label: m.label, types: options.filter((t) => t.moduleId === m.id) })).filter((g) => g.types.length);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Novo registro"
      description="Comece pelo nome. Todos os outros campos são opcionais e podem ser preenchidos aos poucos."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" icon="plus" disabled={!name.trim() || busy} onClick={submit}>
            Criar {type?.label.toLowerCase()}
          </Button>
        </>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <FieldWrap label="Tipo">
          <div className="max-h-56 space-y-3 overflow-y-auto pr-1">
            {grouped.map((g) => (
              <div key={g.id}>
                {g.label && <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-faint uppercase">{g.label}</div>}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {g.types.map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => {
                        setTypeId(t.id);
                        setSubtype('');
                      }}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-all ${t.id === type?.id ? 'border-accent bg-accent/10 text-ink' : 'border-line text-muted hover:border-line-strong hover:text-ink'}`}
                      title={t.description}
                    >
                      <Icon name={t.icon} size={16} className={t.id === type?.id ? 'text-accent' : ''} />
                      <span className="truncate">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button type="button" onClick={newCustomType} className="mt-2 text-xs text-muted hover:text-accent">
            + Criar um tipo personalizado
          </button>
        </FieldWrap>
        {type && <p className="-mt-2 text-xs text-faint">{type.description}</p>}
        <FieldWrap label="Nome" htmlFor="rec-name">
          <input id="rec-name" autoFocus className="field font-display text-lg" placeholder={type?.example ? `Ex.: ${type.example}` : 'Nome'} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && name.trim() && submit()} />
        </FieldWrap>
        <div className="grid gap-4 sm:grid-cols-2">
          {type?.subtypes && (
            <FieldWrap label="Subtipo" htmlFor="rec-sub">
              <input id="rec-sub" list="rec-subtypes" className="field" placeholder={type.subtypes.slice(0, 3).join(', ') + '…'} value={subtype} onChange={(e) => setSubtype(e.target.value)} />
              <datalist id="rec-subtypes">
                {type.subtypes.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </FieldWrap>
          )}
          <FieldWrap label="Pertence a (opcional)" help="Hierarquia: uma cidade pertence a uma região, um planeta a um sistema… Você pode mudar depois.">
            <div className="flex gap-2">
              <button type="button" onClick={() => setPicking(true)} className="field truncate text-left">
                {parent ? parent.name : <span className="text-faint">Nenhum</span>}
              </button>
              {parentId && (
                <Button size="sm" variant="ghost" onClick={() => setParentId(undefined)}>
                  ✕
                </Button>
              )}
            </div>
          </FieldWrap>
          {templates.length > 0 && (
            <FieldWrap label="A partir de um modelo">
              <select className="field" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                <option value="">Em branco</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </FieldWrap>
          )}
        </div>
      </form>
      <RecordPicker
        open={picking}
        onClose={() => setPicking(false)}
        title="Pertence a…"
        preferTypeIds={type?.parentTypes}
        onPick={(r) => {
          setParentId(r.id);
          setPicking(false);
        }}
      />
    </Modal>
  );
}
