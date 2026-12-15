import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button, IconButton } from '../../components/ui/Button';
import { FieldWrap } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { CanonBadge, EmptyState, Spinner, Tabs } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Modal';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { ALERT_RESOLUTIONS, CANON_STATUS } from '../../modules/registry/labels';
import { ALERT_LEVELS, reopenAlert, resolveAlert, runChecks, type AlertLevel, type ConsistencyAlert } from '../../services/consistencyService';
import { resolveType } from '../../services/typeService';
import { addDecision, deleteDecision } from '../../services/worldService';
import { confirmAction, errorToast, toast } from '../../stores/uiStore';
import type { AlertResolution, CanonStatus } from '../../types';
import { formatDateTime } from '../../utils/text';

type Tab = 'open' | 'resolved' | 'canon' | 'decisions';

export function ConsistencyPage() {
  const { universe, types, calendar } = useU();
  const [tab, setTab] = useState<Tab>('open');
  const [level, setLevel] = useState<AlertLevel | ''>('');
  const [resolving, setResolving] = useState<ConsistencyAlert | null>(null);
  const data = useLiveQuery(async () => {
    const [records, relations, rules, res, decisions] = await Promise.all([
      db.records.where('universeId').equals(universe.id).toArray(),
      db.relations.where('universeId').equals(universe.id).toArray(),
      db.rules.where('universeId').equals(universe.id).toArray(),
      db.alertResolutions.where('universeId').equals(universe.id).toArray(),
      db.decisions.where('universeId').equals(universe.id).reverse().sortBy('createdAt'),
    ]);
    return { records, relations, rules, resolutions: new Map(res.map((r) => [r.id, r])), decisions };
  }, [universe.id]);
  const alerts = useMemo(() => (data ? runChecks({ records: data.records, relations: data.relations, rules: data.rules, ctx: types, calendar }) : []), [data, types, calendar]);

  if (!data) return <Spinner label="Analisando o universo…" />;
  const open = alerts.filter((a) => !data.resolutions.has(a.id)).sort((a, b) => ALERT_LEVELS[a.level].order - ALERT_LEVELS[b.level].order);
  const resolved = alerts.filter((a) => data.resolutions.has(a.id));
  const shown = open.filter((a) => !level || a.level === level);
  const recName = (id: string) => data.records.find((r) => r.id === id)?.name ?? '(removido)';
  const counts = open.reduce<Record<string, number>>((acc, a) => ((acc[a.level] = (acc[a.level] ?? 0) + 1), acc), {});

  return (
    <div className="page-enter mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <header className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <h1 className="font-display text-3xl font-semibold">Central de consistência</h1>
          <p className="mt-1 text-sm text-muted">
            O ATLAS cruza datas, relações, hierarquias e as{' '}
            <Link className="text-accent underline" to={`/u/${universe.id}/m/magic/rules`}>
              regras do universo
            </Link>{' '}
            para apontar possíveis contradições. Nada é alterado automaticamente: você decide o que fazer com cada alerta.
          </p>
        </div>
      </header>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'open', label: 'Em aberto', count: open.length },
          { id: 'resolved', label: 'Resolvidos', count: resolved.length },
          { id: 'canon', label: 'Canon e versões' },
          { id: 'decisions', label: 'Decisões', count: data.decisions.length },
        ]}
      />
      <div className="mt-5">
        {tab === 'open' && (
          <>
            <div className="mb-4 flex flex-wrap gap-2">
              <button onClick={() => setLevel('')} className={`rounded-full border px-3 py-1 text-xs ${!level ? 'border-accent bg-accent/15' : 'border-line text-muted'}`}>
                Todos ({open.length})
              </button>
              {(Object.keys(ALERT_LEVELS) as AlertLevel[]).map((l) => (
                <button key={l} onClick={() => setLevel(l)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${level === l ? 'border-accent bg-accent/15' : 'border-line text-muted'}`}>
                  <span className="h-2 w-2 rounded-full" style={{ background: ALERT_LEVELS[l].color }} />
                  {ALERT_LEVELS[l].label} ({counts[l] ?? 0})
                </button>
              ))}
            </div>
            {shown.length === 0 ? (
              <EmptyState icon="shield-check" title="Nenhum alerta em aberto" text="Continue criando — a central reanalisa o universo a cada alteração." />
            ) : (
              <ul className="space-y-3">
                {shown.map((a) => (
                  <AlertCard key={a.id} a={a} recName={recName} uid={universe.id} actions={
                    <>
                      <Button size="sm" variant="primary" onClick={() => setResolving(a)}>
                        Resolver…
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => resolveAlert(universe.id, a.id, 'ignored').then(() => toast('Alerta ignorado. Ele fica na aba “Resolvidos”.'))}>
                        Ignorar
                      </Button>
                    </>
                  } />
                ))}
              </ul>
            )}
          </>
        )}
        {tab === 'resolved' &&
          (resolved.length === 0 ? (
            <EmptyState icon="check" title="Nada resolvido ainda" text="Alertas aceitos, intencionais, exceções e ignorados aparecem aqui com sua justificativa." />
          ) : (
            <ul className="space-y-3">
              {resolved.map((a) => {
                const r = data.resolutions.get(a.id)!;
                return (
                  <AlertCard key={a.id} a={a} recName={recName} uid={universe.id} muted actions={
                    <>
                      <span className="text-xs">
                        <strong>{ALERT_RESOLUTIONS[r.resolution]}</strong> · {formatDateTime(r.createdAt)}
                        {r.justification && <span className="block text-muted italic">“{r.justification}”</span>}
                      </span>
                      <Button size="sm" variant="ghost" onClick={() => reopenAlert(a.id)}>
                        Reabrir
                      </Button>
                    </>
                  } />
                );
              })}
            </ul>
          ))}
        {tab === 'canon' && <CanonOverview records={data.records} />}
        {tab === 'decisions' && <Decisions decisions={data.decisions} />}
      </div>
      {resolving && <ResolveModal alert={resolving} onClose={() => setResolving(null)} />}
    </div>
  );
}

function AlertCard({ a, recName, uid, actions, muted }: { a: ConsistencyAlert; recName: (id: string) => string; uid: string; actions: React.ReactNode; muted?: boolean }) {
  const lvl = ALERT_LEVELS[a.level];
  return (
    <li className={`surface-card border-l-4 p-4 ${muted ? 'opacity-75' : ''}`} style={{ borderLeftColor: lvl.color }}>
      <div className="text-[11px] font-semibold tracking-wide uppercase" style={{ color: lvl.color }}>
        {lvl.label}
      </div>
      <div className="mt-0.5 font-medium">{a.title}</div>
      <p className="mt-1 text-sm text-muted">{a.detail}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {a.recordIds.map((id) => (
          <Link key={id} to={`/u/${uid}/r/${id}`} className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-0.5 text-xs hover:border-accent hover:text-accent">
            <Icon name="pencil" size={11} /> Corrigir em {recName(id)}
          </Link>
        ))}
        <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>
      </div>
    </li>
  );
}

function ResolveModal({ alert, onClose }: { alert: ConsistencyAlert; onClose: () => void }) {
  const { universe } = useU();
  const [res, setRes] = useState<AlertResolution>('intentional');
  const [why, setWhy] = useState('');
  const [log, setLog] = useState(false);
  const hints: Record<AlertResolution, string> = {
    accepted: 'É um erro real; você vai corrigir depois. O alerta sai da lista de pendentes.',
    intentional: 'A contradição é proposital (mistério, mentira de personagem, reviravolta).',
    exception: 'Existe uma exceção dentro do universo que explica o caso.',
    ignored: 'Não é relevante.',
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title="Resolver alerta"
      description={alert.title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={(res === 'exception' || res === 'intentional') && !why.trim()}
            onClick={async () => {
              try {
                await resolveAlert(universe.id, alert.id, res, why.trim());
                if (log) await addDecision({ universeId: universe.id, title: `${ALERT_RESOLUTIONS[res]}: ${alert.title}`, text: why.trim(), recordIds: alert.recordIds });
                toast('Alerta resolvido.');
                onClose();
              } catch (e) {
                errorToast(e);
              }
            }}
          >
            Confirmar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {(Object.keys(ALERT_RESOLUTIONS) as AlertResolution[]).map((k) => (
          <label key={k} className={`flex cursor-pointer gap-2 rounded-xl border p-3 text-sm ${res === k ? 'border-accent bg-accent/10' : 'border-line'}`}>
            <input type="radio" checked={res === k} onChange={() => setRes(k)} className="mt-0.5" />
            <span>
              <strong>{ALERT_RESOLUTIONS[k]}</strong>
              <span className="block text-xs text-muted">{hints[k]}</span>
            </span>
          </label>
        ))}
        <FieldWrap label={res === 'exception' || res === 'intentional' ? 'Justificativa (obrigatória)' : 'Justificativa (opcional)'} htmlFor="why">
          <textarea id="why" className="field min-h-20" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Ex.: Lyra recebeu o artefato de um viajante do futuro." />
        </FieldWrap>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={log} onChange={(e) => setLog(e.target.checked)} /> Registrar no histórico de decisões
        </label>
      </div>
    </Modal>
  );
}

function CanonOverview({ records }: { records: import('../../types').WorldRecord[] }) {
  const { universe, types } = useU();
  const by = (c: CanonStatus) => records.filter((r) => r.canon === c);
  const alternatives = by('alternative');
  const groups = new Map<string, typeof records>();
  for (const r of alternatives) {
    const k = r.altVersion?.trim() || 'Sem nome de versão';
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(Object.keys(CANON_STATUS) as CanonStatus[]).map((c) => (
          <div key={c} className="surface-card p-4" title={CANON_STATUS[c].hint}>
            <div className="font-display text-3xl font-semibold" style={{ color: CANON_STATUS[c].color }}>
              {by(c).length}
            </div>
            <div className="text-xs text-muted">{CANON_STATUS[c].label}</div>
          </div>
        ))}
      </div>
      <section>
        <h2 className="mb-2 font-display text-lg font-semibold">Versões alternativas</h2>
        <p className="mb-3 text-sm text-muted">Registros marcados como “Alternativa” ficam separados do canon. Agrupe-os pelo campo “Versão alternativa” na ficha (ex.: “Final B”, “Rascunho 2023”).</p>
        {groups.size === 0 ? (
          <p className="text-sm text-faint">Nenhuma versão alternativa registrada.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {[...groups].map(([name, list]) => (
              <div key={name} className="surface-card p-4">
                <div className="mb-2 font-medium">{name}</div>
                <ul className="space-y-1 text-sm">
                  {list.map((r) => (
                    <li key={r.id}>
                      <Link to={`/u/${universe.id}/r/${r.id}`} className="hover:text-accent">
                        {r.name}
                      </Link>{' '}
                      <span className="text-xs text-faint">{resolveType(r.typeId, types).label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
      <section>
        <h2 className="mb-2 font-display text-lg font-semibold">Aguardando aprovação</h2>
        <ul className="flex flex-wrap gap-2">
          {[...by('unapproved'), ...by('provisional')].slice(0, 60).map((r) => (
            <li key={r.id}>
              <Link to={`/u/${universe.id}/r/${r.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs hover:border-accent">
                {r.name} <CanonBadge canon={r.canon} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Decisions({ decisions }: { decisions: import('../../types').Decision[] }) {
  const { universe } = useU();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  return (
    <div className="space-y-4">
      <div className="surface-card space-y-2 p-4">
        <p className="text-sm text-muted">Registre decisões criativas importantes — “a magia não pode ressuscitar mortos”, “o império caiu por fome, não por guerra” — para lembrar o porquê de cada escolha.</p>
        <input className="field" placeholder="Decisão" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="field min-h-16" placeholder="Motivo e contexto (opcional)" value={text} onChange={(e) => setText(e.target.value)} />
        <Button
          variant="primary"
          icon="plus"
          disabled={!title.trim()}
          onClick={async () => {
            await addDecision({ universeId: universe.id, title: title.trim(), text: text.trim() });
            setTitle('');
            setText('');
          }}
        >
          Registrar decisão
        </Button>
      </div>
      {decisions.length === 0 ? (
        <p className="text-sm text-faint">Nenhuma decisão registrada.</p>
      ) : (
        <ol className="relative space-y-3 border-l border-line pl-5">
          {decisions.map((d) => (
            <li key={d.id} className="group relative">
              <span className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full bg-accent" />
              <div className="text-xs text-faint">{formatDateTime(d.createdAt)}</div>
              <div className="font-medium">{d.title}</div>
              {d.text && <p className="text-sm whitespace-pre-line text-muted">{d.text}</p>}
              <IconButton
                label="Excluir decisão"
                className="absolute top-0 right-0 h-7 w-7 opacity-0 group-hover:opacity-100 focus:opacity-100"
                onClick={async () => {
                  if (await confirmAction({ title: 'Excluir decisão?', message: d.title, danger: true, confirmLabel: 'Excluir' })) await deleteDecision(d.id);
                }}
              >
                <Icon name="trash" size={14} />
              </IconButton>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
