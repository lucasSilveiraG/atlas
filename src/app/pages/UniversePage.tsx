import { useLiveQuery } from 'dexie-react-hooks';
import { Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { MediaPicker } from '../../components/MediaPicker';
import { Button, IconButton } from '../../components/ui/Button';
import { AutoInput, FieldWrap, TagInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { MediaImage } from '../../components/ui/Misc';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { GENRES, UNIVERSE_STATUS } from '../../modules/registry/labels';
import { MODULE_GROUPS, MODULES, RECORD_MODULES } from '../../modules/registry/modules';
import { BUILTIN_RELATION_TYPES } from '../../modules/registry/relationTypes';
import { downloadBlob, exportFilename, exportUniverseJson, exportUniverseZip } from '../../services/exportService';
import { createRelationType, deleteRelationType, updateRelationType } from '../../services/relationService';
import { addTypeField, allTypes, createCustomType, deleteCustomType, removeTypeField, resolveType } from '../../services/typeService';
import { archiveUniverse, deleteUniverse, duplicateUniverse, updateUniverse } from '../../services/universeService';
import { askText, confirmAction, errorToast, toast } from '../../stores/uiStore';
import type { FieldKind, Universe, UniverseStatus } from '../../types';
import { KIND_LABELS } from '../records/RecordFields';

function Section({ id, title, text, children }: { id?: string; title: string; text?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="surface-card scroll-mt-20 p-5 sm:p-6">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {text && <p className="mt-1 mb-4 text-sm text-muted">{text}</p>}
      <div className={text ? '' : 'mt-4'}>{children}</div>
    </section>
  );
}

export function UniversePage() {
  const { universe } = useU();
  const location = useLocation();
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [location.hash]);
  return (
    <div className="page-enter mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <header>
        <h1 className="font-display text-3xl font-semibold">Universo</h1>
        <p className="mt-1 text-sm text-muted">Identidade, módulos, tipos e campos personalizados de “{universe.name}”. As alterações são salvas automaticamente.</p>
      </header>
      <IdentitySection u={universe} />
      <ModulesSection u={universe} />
      <CustomTypesSection />
      <CustomFieldsSection />
      <RelationTypesSection />
      <ActionsSection u={universe} />
    </div>
  );
}

function IdentitySection({ u }: { u: Universe }) {
  const [picking, setPicking] = useState<null | 'cover' | 'icon'>(null);
  const up = (patch: Partial<Universe>) => updateUniverse(u.id, patch).catch(errorToast);
  return (
    <Section title="Identidade">
      <div className="grid gap-5 md:grid-cols-[1fr_220px]">
        <div className="space-y-4">
          <FieldWrap label="Nome" htmlFor="u-name">
            <AutoInput id="u-name" value={u.name} onCommit={(name) => name.trim() && up({ name: name.trim() })} />
          </FieldWrap>
          <FieldWrap label="Descrição" htmlFor="u-desc">
            <AutoInput id="u-desc" multiline value={u.description} onCommit={(description) => up({ description })} placeholder="Em poucas linhas, do que trata este universo?" />
          </FieldWrap>
          <div className="grid gap-4 sm:grid-cols-3">
            <FieldWrap label="Gênero">
              <select className="field" value={GENRES.includes(u.genre) ? u.genre : u.genre ? '__custom' : ''} onChange={(e) => up({ genre: e.target.value === '__custom' ? u.genre : e.target.value })}>
                <option value="">—</option>
                {GENRES.map((g) => (
                  <option key={g}>{g}</option>
                ))}
                {u.genre && !GENRES.includes(u.genre) && <option value="__custom">{u.genre}</option>}
              </select>
            </FieldWrap>
            <FieldWrap label="Estilo" htmlFor="u-style">
              <AutoInput id="u-style" value={u.style} onCommit={(style) => up({ style })} placeholder="Ex.: épico, contemplativo" />
            </FieldWrap>
            <FieldWrap label="Status">
              <select className="field" value={u.status} onChange={(e) => up({ status: e.target.value as UniverseStatus })}>
                {Object.entries(UNIVERSE_STATUS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </FieldWrap>
          </div>
          <FieldWrap label="Categorias principais">
            <TagInput value={u.categories} onChange={(categories) => up({ categories })} placeholder="Ex.: romance, política…" />
          </FieldWrap>
          <FieldWrap label="Tags">
            <TagInput value={u.tags} onChange={(tags) => up({ tags })} />
          </FieldWrap>
          <FieldWrap label="Notas gerais" htmlFor="u-notes">
            <AutoInput id="u-notes" multiline value={u.notes} onCommit={(notes) => up({ notes })} />
          </FieldWrap>
        </div>
        <div className="space-y-4">
          {(['cover', 'icon'] as const).map((k) => {
            const id = k === 'cover' ? u.coverMediaId : u.iconMediaId;
            return (
              <div key={k}>
                <div className="mb-1.5 text-sm font-medium">{k === 'cover' ? 'Capa' : 'Ícone'}</div>
                <button onClick={() => setPicking(k)} className={`block w-full overflow-hidden rounded-xl border border-dashed border-line-strong bg-surface-2 hover:border-accent ${k === 'cover' ? 'aspect-video' : 'aspect-square w-24'}`} aria-label={`Escolher ${k === 'cover' ? 'capa' : 'ícone'}`}>
                  <MediaImage id={id} thumb className="h-full w-full object-cover" fallback={<div className="flex h-full items-center justify-center text-faint"><Icon name="image" /></div>} />
                </button>
                {id && (
                  <button className="mt-1 text-xs text-muted hover:text-danger" onClick={() => up(k === 'cover' ? { coverMediaId: undefined } : { iconMediaId: undefined })}>
                    Remover
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <MediaPicker
        open={picking !== null}
        onClose={() => setPicking(null)}
        title={picking === 'icon' ? 'Ícone do universo' : 'Capa do universo'}
        onPick={([id]) => {
          if (id) up(picking === 'icon' ? { iconMediaId: id } : { coverMediaId: id });
          setPicking(null);
        }}
      />
    </Section>
  );
}

function ModulesSection({ u }: { u: Universe }) {
  const toggle = (id: string) => updateUniverse(u.id, { enabledModules: u.enabledModules.includes(id) ? u.enabledModules.filter((m) => m !== id) : [...u.enabledModules, id] });
  const fav = (id: string) => updateUniverse(u.id, { favoriteModules: u.favoriteModules.includes(id) ? u.favoriteModules.filter((m) => m !== id) : [...u.favoriteModules, id] });
  return (
    <Section id="modules" title="Módulos" text="Ative apenas o que faz sentido para este universo — os módulos desativados somem do menu e não contam no progresso. Nenhum dado é apagado ao desativar. A estrela fixa o módulo no topo do menu.">
      <div className="space-y-5">
        {MODULE_GROUPS.map((g) => {
          const mods = MODULES.filter((m) => m.group === g.id && m.id !== 'overview');
          if (!mods.length) return null;
          return (
            <div key={g.id}>
              <div className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">{g.label}</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {mods.map((m) => {
                  const on = u.enabledModules.includes(m.id);
                  return (
                    <div key={m.id} className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${on ? 'border-accent/50 bg-accent/5' : 'border-line'}`}>
                      <input type="checkbox" checked={on} onChange={() => toggle(m.id)} id={`mod-${m.id}`} className="h-4 w-4 accent-[var(--c-accent)]" />
                      <label htmlFor={`mod-${m.id}`} className="min-w-0 flex-1 cursor-pointer">
                        <div className="flex items-center gap-1.5 text-sm font-medium">
                          <Icon name={m.icon} size={15} className="text-accent" /> {m.label}
                        </div>
                        <div className="truncate text-xs text-faint">{m.description}</div>
                      </label>
                      <IconButton label={u.favoriteModules.includes(m.id) ? 'Remover dos favoritos' : 'Favoritar módulo'} active={u.favoriteModules.includes(m.id)} onClick={() => fav(m.id)} className="h-8 w-8">
                        <Star size={15} fill={u.favoriteModules.includes(m.id) ? 'currentColor' : 'none'} />
                      </IconButton>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function CustomTypesSection() {
  const { universe, types } = useU();
  const [moduleId, setModuleId] = useState(RECORD_MODULES[0].id);
  const [label, setLabel] = useState('');
  const counts = useLiveQuery(async () => {
    const m = new Map<string, number>();
    for (const t of types.customTypes) m.set(t.id, await db.records.where('[universeId+typeId]').equals([universe.id, t.id]).count());
    return m;
  }, [types.customTypes, universe.id]);
  return (
    <Section id="types" title="Tipos personalizados" text="Crie categorias próprias — ex.: “Dragão”, “Nave estelar”, “Ordem de cavalaria” — dentro de qualquer módulo. Depois adicione campos a eles na seção abaixo.">
      <div className="flex flex-wrap gap-2">
        <input className="field min-w-48 flex-1" placeholder="Nome do novo tipo" value={label} onChange={(e) => setLabel(e.target.value)} />
        <select className="field w-auto" value={moduleId} onChange={(e) => setModuleId(e.target.value)} aria-label="Módulo">
          {RECORD_MODULES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <Button
          variant="primary"
          icon="plus"
          disabled={!label.trim()}
          onClick={async () => {
            await createCustomType(universe.id, moduleId, label);
            setLabel('');
            toast('Tipo criado.');
          }}
        >
          Criar tipo
        </Button>
      </div>
      {types.customTypes.length > 0 && (
        <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
          {types.customTypes.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <Icon name={t.icon} size={16} className="text-accent" />
              <span className="flex-1 font-medium">{t.label}</span>
              <span className="text-xs text-muted">{MODULES.find((m) => m.id === t.moduleId)?.label}</span>
              <span className="text-xs text-faint">{counts?.get(t.id) ?? 0} registros</span>
              <IconButton
                label="Renomear"
                className="h-8 w-8"
                onClick={async () => {
                  const n = await askText({ title: 'Renomear tipo', label: 'Nome', initial: t.label });
                  if (n?.trim()) await db.customTypes.update(t.id, { label: n.trim(), plural: n.trim() });
                }}
              >
                <Icon name="pencil" size={15} />
              </IconButton>
              <IconButton
                label="Excluir tipo"
                className="h-8 w-8"
                onClick={async () => {
                  if (!(await confirmAction({ title: `Excluir o tipo "${t.label}"?`, message: 'Só é possível excluir tipos sem registros.', danger: true, confirmLabel: 'Excluir' }))) return;
                  await deleteCustomType(t.id).catch(errorToast);
                }}
              >
                <Icon name="trash" size={15} />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function CustomFieldsSection() {
  const { universe, types } = useU();
  const all = allTypes(types);
  const [typeId, setTypeId] = useState(all[0]?.id ?? '');
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<FieldKind>('text');
  const [options, setOptions] = useState('');
  const ext = types.extensions.find((e) => e.typeId === typeId);
  const type = typeId ? resolveType(typeId, types) : undefined;
  return (
    <Section id="fields" title="Campos personalizados" text="Adicione campos a qualquer tipo (embutido ou personalizado). Eles aparecem na ficha de todos os registros do tipo, num grupo próprio, e entram em buscas e exportações.">
      <FieldWrap label="Tipo">
        <select className="field" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
          {RECORD_MODULES.map((m) => (
            <optgroup key={m.id} label={m.label}>
              {all
                .filter((t) => t.moduleId === m.id)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </FieldWrap>
      {type && (
        <p className="mt-2 text-xs text-faint">
          Campos padrão de {type.label}: {type.groups.flatMap((g) => g.fields).filter((f) => !ext?.fields.some((x) => x.key === f.key)).map((f) => f.label).join(', ') || '—'}
        </p>
      )}
      <ul className="mt-3 space-y-1.5">
        {(ext?.fields ?? []).map((f) => (
          <li key={f.key} className="flex items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-sm">
            <span className="flex-1">{f.label}</span>
            <span className="text-xs text-muted">{KIND_LABELS[f.kind]}</span>
            <IconButton
              label="Remover campo"
              className="h-8 w-8"
              onClick={async () => {
                if (!(await confirmAction({ title: `Remover o campo "${f.label}"?`, message: 'O campo deixa de aparecer nas fichas. Valores já preenchidos continuam guardados nos registros e voltam se você recriar o campo com a mesma chave.', confirmLabel: 'Remover' }))) return;
                await removeTypeField(universe.id, typeId, f.key);
              }}
            >
              <Icon name="x" size={15} />
            </IconButton>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <input className="field min-w-40 flex-1" placeholder="Nome do campo" value={label} onChange={(e) => setLabel(e.target.value)} />
        <select className="field w-auto" value={kind} onChange={(e) => setKind(e.target.value as FieldKind)} aria-label="Tipo de dado">
          {Object.entries(KIND_LABELS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        {kind === 'select' && <input className="field min-w-40 flex-1" placeholder="Opções separadas por vírgula" value={options} onChange={(e) => setOptions(e.target.value)} />}
        <Button
          icon="plus"
          disabled={!label.trim() || !typeId}
          onClick={async () => {
            await addTypeField(universe.id, typeId, { label: label.trim(), kind, options: kind === 'select' ? options.split(',').map((o) => o.trim()).filter(Boolean) : undefined });
            setLabel('');
            setOptions('');
            toast('Campo adicionado.');
          }}
        >
          Adicionar campo
        </Button>
      </div>
    </Section>
  );
}

function RelationTypesSection() {
  const { universe, customRelationTypes } = useU();
  const [label, setLabel] = useState('');
  const [inverse, setInverse] = useState('');
  const [color, setColor] = useState('#8a93a6');
  return (
    <Section id="relations" title="Tipos de relação" text={`O ATLAS já traz ${BUILTIN_RELATION_TYPES.length} tipos (pertence a, aliado de, descende de…). Crie os seus: informe o nome nos dois sentidos — ex.: “é vassalo de” / “é suserano de”.`}>
      <div className="flex flex-wrap gap-2">
        <input className="field min-w-40 flex-1" placeholder="Sentido direto (A … B)" value={label} onChange={(e) => setLabel(e.target.value)} />
        <input className="field min-w-40 flex-1" placeholder="Sentido inverso (B … A)" value={inverse} onChange={(e) => setInverse(e.target.value)} />
        <input type="color" className="h-10 w-12 rounded-lg border border-line bg-transparent" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Cor" />
        <Button
          icon="plus"
          disabled={!label.trim()}
          onClick={async () => {
            await createRelationType(universe.id, label, inverse, color);
            setLabel('');
            setInverse('');
          }}
        >
          Criar
        </Button>
      </div>
      {customRelationTypes.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {customRelationTypes.map((t) => (
            <li key={t.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-sm">
              <input type="color" value={t.color ?? '#8a93a6'} onChange={(e) => updateRelationType(t.id, { color: e.target.value })} className="h-6 w-6 rounded border-0 bg-transparent" aria-label="Cor" />
              <span className="flex-1">
                {t.label} <span className="text-faint">/ {t.inverse}</span>
              </span>
              <IconButton
                label="Excluir tipo de relação"
                className="h-8 w-8"
                onClick={async () => {
                  if (!(await confirmAction({ title: `Excluir "${t.label}"?`, message: 'Só é possível excluir tipos sem relações em uso.', danger: true, confirmLabel: 'Excluir' }))) return;
                  await deleteRelationType(t.id).catch(errorToast);
                }}
              >
                <Icon name="trash" size={15} />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function ActionsSection({ u }: { u: Universe }) {
  const navigate = useNavigate();
  const run = (fn: () => Promise<unknown>) => () => fn().catch(errorToast);
  return (
    <Section id="actions" title="Exportar e gerenciar" text="O pacote ZIP inclui todos os dados, relações, mapas e mídias, além de uma versão em Markdown legível. O JSON é um arquivo único (com mídias embutidas).">
      <div className="flex flex-wrap gap-2">
        <Button icon="package" onClick={run(async () => downloadBlob(await exportUniverseZip(u.id), exportFilename(u.name, 'zip')))}>
          Exportar ZIP
        </Button>
        <Button icon="file-json" onClick={run(async () => downloadBlob(await exportUniverseJson(u.id), exportFilename(u.name, 'json')))}>
          Exportar JSON
        </Button>
        <Button
          icon="copy"
          onClick={run(async () => {
            const name = await askText({ title: 'Duplicar universo', label: 'Nome da cópia', initial: `${u.name} — versão alternativa` });
            if (!name) return;
            const copy = await duplicateUniverse(u.id, name);
            toast('Universo duplicado.');
            navigate(`/u/${copy.id}`);
          })}
        >
          Duplicar
        </Button>
        <Button icon="archive" onClick={run(async () => {
          await archiveUniverse(u.id, !u.archived);
          toast(u.archived ? 'Universo restaurado.' : 'Universo arquivado. Ele continua acessível na tela inicial, em “Arquivados”.');
        })}>
          {u.archived ? 'Restaurar do arquivo' : 'Arquivar'}
        </Button>
        <Button
          variant="danger"
          icon="trash"
          onClick={run(async () => {
            const ok = await confirmAction({
              title: `Excluir "${u.name}"?`,
              message: 'Todos os registros, relações, mapas, ideias e mídias deste universo serão removidos deste navegador. Esta ação não pode ser desfeita — exporte um ZIP antes se tiver dúvida.',
              danger: true,
              confirmLabel: 'Excluir universo',
              typeToConfirm: u.isDemo ? undefined : u.name,
            });
            if (!ok) return;
            await deleteUniverse(u.id);
            toast('Universo excluído.');
            navigate('/');
          })}
        >
          Excluir universo
        </Button>
      </div>
    </Section>
  );
}
