import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { CanonBadge, EmptyState, MediaImage, Spinner, StatusBadge } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Modal';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { IDEA_STATUS, RECORD_STATUS, UNIVERSE_STATUS } from '../../modules/registry/labels';
import { RECORD_MODULES } from '../../modules/registry/modules';
import { ALERT_LEVELS, computeAlerts, type AlertLevel } from '../../services/consistencyService';
import { resolveType, typesOfModule } from '../../services/typeService';
import { updateUniverse } from '../../services/universeService';
import type { RecordStatus } from '../../types';
import { timeAgo, truncate } from '../../utils/text';
import { modulePath } from '../layout/Sidebar';
import { CreateRecordModal } from '../records/CreateRecordModal';

export const DEFAULT_GOAL = 5;

export function OverviewPage() {
  const { universe, types } = useU();
  const navigate = useNavigate();
  const [creating, setCreating] = useState<string | null>(null);
  const [editingGoals, setEditingGoals] = useState(false);
  const records = useLiveQuery(() => db.records.where('universeId').equals(universe.id).toArray(), [universe.id]);
  const ideas = useLiveQuery(() => db.ideas.where('universeId').equals(universe.id).toArray(), [universe.id]);
  const relCount = useLiveQuery(() => db.relations.where('universeId').equals(universe.id).count(), [universe.id]);
  const mapCount = useLiveQuery(() => db.maps.where('universeId').equals(universe.id).count(), [universe.id]);
  const mediaCount = useLiveQuery(() => db.media.where('universeId').equals(universe.id).count(), [universe.id]);
  const alerts = useLiveQuery(async () => {
    const { alerts, resolutions } = await computeAlerts(universe.id);
    return alerts.filter((a) => !resolutions.has(a.id));
  }, [universe.id, records]);

  const modules = RECORD_MODULES.filter((m) => universe.enabledModules.includes(m.id));
  const progress = useMemo(() => {
    if (!records) return [];
    return modules.map((m) => {
      const ids = new Set(typesOfModule(m.id, types).map((t) => t.id));
      const list = records.filter((r) => ids.has(r.typeId));
      const mature = list.filter((r) => r.status === 'approved' || r.status === 'canon').length;
      const goal = universe.progressGoals[m.id] ?? DEFAULT_GOAL;
      return { m, count: list.length, mature, goal, pct: goal > 0 ? Math.min(1, list.length / goal) : 1 };
    });
  }, [records, modules.map((m) => m.id).join(), types, universe.progressGoals]);
  const counted = progress.filter((p) => p.goal > 0);
  const overall = counted.length ? counted.reduce((s, p) => s + p.pct, 0) / counted.length : 0;

  if (!records || !ideas) return <Spinner />;
  const sorted = [...records].sort((a, b) => b.updatedAt - a.updatedAt);
  const last = sorted[0];
  const favorites = records.filter((r) => r.favorite).slice(0, 8);
  const pendingIdeas = ideas.filter((i) => i.status === 'new' || i.status === 'development');
  const byStatus = records.reduce<Record<string, number>>((acc, r) => ((acc[r.status] = (acc[r.status] ?? 0) + 1), acc), {});
  const alertsByLevel = (alerts ?? []).reduce<Record<string, number>>((acc, a) => ((acc[a.level] = (acc[a.level] ?? 0) + 1), acc), {});
  const go = (id: string) => navigate(`/u/${universe.id}/r/${id}`);

  return (
    <div className="page-enter mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Cabeçalho */}
      <section className="surface-card bg-graticule relative overflow-hidden p-6 sm:p-8">
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-line bg-surface-2">
            <MediaImage id={universe.iconMediaId ?? universe.coverMediaId} thumb className="h-full w-full object-cover" fallback={<div className="flex h-full items-center justify-center text-accent"><Icon name="globe" size={34} /></div>} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs tracking-widest text-accent uppercase">
              {universe.genre || 'Universo'} · {UNIVERSE_STATUS[universe.status]}
            </div>
            <h1 className="font-display text-3xl font-semibold sm:text-4xl">{universe.name}</h1>
            {universe.description && <p className="mt-2 max-w-3xl text-sm text-muted">{truncate(universe.description, 260)}</p>}
          </div>
          <div className="text-center">
            <ProgressRing value={overall} />
            <div className="mt-1 text-xs text-muted">progresso</div>
          </div>
        </div>
        {universe.isDemo && (
          <p className="relative mt-4 rounded-lg border border-info/40 bg-info/10 px-3 py-2 text-sm">
            Este é um universo de demonstração. Explore à vontade: ele contém inconsistências propositais para você ver a{' '}
            <Link className="text-accent underline" to={`/u/${universe.id}/consistency`}>
              Central de Consistência
            </Link>{' '}
            em ação.
          </p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Continue de onde parou */}
        <section className="surface-card p-5 lg:col-span-2">
          <h2 className="mb-3 font-display text-lg font-semibold">Continue de onde parou</h2>
          {last ? (
            <button onClick={() => go(last.id)} className="lift flex w-full items-center gap-4 rounded-xl border border-line bg-surface-2 p-3 text-left">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-3">
                <MediaImage id={last.coverMediaId} thumb className="h-full w-full object-cover" fallback={<div className="flex h-full items-center justify-center text-accent/70"><Icon name={resolveType(last.typeId, types).icon} size={24} /></div>} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-lg font-semibold">{last.name}</div>
                <div className="text-xs text-muted">
                  {resolveType(last.typeId, types).label} · editado {timeAgo(last.updatedAt)}
                </div>
                {last.summary && <div className="mt-1 truncate text-sm text-muted">{last.summary}</div>}
              </div>
              <Icon name="arrow-right" className="text-accent" />
            </button>
          ) : (
            <EmptyState icon="feather" title="Comece pelo primeiro registro" text="Um planeta, um povo, uma personagem… qualquer ponto de partida serve. Você pode reorganizar tudo depois." />
          )}
          <h3 className="mt-5 mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Criação rápida</h3>
          <div className="flex flex-wrap gap-2">
            {modules.slice(0, 10).map((m) => (
              <Button key={m.id} size="sm" icon={m.icon} onClick={() => setCreating(m.id)}>
                {m.label}
              </Button>
            ))}
            <Button size="sm" variant="ghost" icon="plus" onClick={() => setCreating('')}>
              Outro tipo
            </Button>
          </div>
        </section>

        {/* Números */}
        <section className="surface-card grid grid-cols-2 gap-3 p-5">
          <Stat n={records.length} label="registros" />
          <Stat n={relCount ?? 0} label="relações" to={`/u/${universe.id}/connections`} />
          <Stat n={mapCount ?? 0} label="mapas" to={`/u/${universe.id}/m/geography/maps`} />
          <Stat n={mediaCount ?? 0} label="arquivos" to={`/u/${universe.id}/media`} />
          <div className="col-span-2 space-y-1.5 border-t border-line pt-3">
            {(Object.keys(RECORD_STATUS) as RecordStatus[]).map((s) =>
              byStatus[s] ? (
                <div key={s} className="flex items-center gap-2 text-sm">
                  <StatusBadge status={s} />
                  <span className="ml-auto tabular-nums text-muted">{byStatus[s]}</span>
                </div>
              ) : null,
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Progresso por módulo */}
        <section className="surface-card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center gap-2">
            <h2 className="flex-1 font-display text-lg font-semibold">Progresso por módulo</h2>
            <Button size="sm" variant="ghost" icon="settings" onClick={() => setEditingGoals(true)}>
              Metas
            </Button>
          </div>
          <p className="mb-4 text-xs text-faint">Conta apenas módulos ativos. A barra clara mostra registros aprovados ou canônicos.</p>
          {progress.length === 0 ? (
            <p className="text-sm text-muted">Nenhum módulo de registros ativo.</p>
          ) : (
            <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {progress.map(({ m, count, mature, goal, pct }) => (
                <li key={m.id}>
                  <Link to={modulePath(universe.id, m)} className="group block">
                    <div className="mb-1 flex items-center gap-2 text-sm">
                      <Icon name={m.icon} size={15} className="text-accent" />
                      <span className="flex-1 group-hover:text-accent">{m.label}</span>
                      <span className="tabular-nums text-xs text-muted">
                        {count}/{goal}
                      </span>
                    </div>
                    <div className="relative h-1.5 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={m.label}>
                      <div className="absolute inset-y-0 left-0 rounded-full bg-accent/45 transition-all" style={{ width: `${pct * 100}%` }} />
                      <div className="absolute inset-y-0 left-0 rounded-full bg-accent transition-all" style={{ width: `${goal ? Math.min(1, mature / goal) * 100 : 0}%` }} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Alertas */}
        <section className="surface-card p-5">
          <h2 className="mb-3 font-display text-lg font-semibold">Consistência</h2>
          {alerts === undefined ? (
            <Spinner />
          ) : alerts.length === 0 ? (
            <p className="text-sm text-muted">Nenhum alerta em aberto. 🎉</p>
          ) : (
            <ul className="space-y-2">
              {(Object.keys(ALERT_LEVELS) as AlertLevel[]).map((l) =>
                alertsByLevel[l] ? (
                  <li key={l} className="flex items-center gap-2 text-sm">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: ALERT_LEVELS[l].color }} />
                    <span className="flex-1">{ALERT_LEVELS[l].label}</span>
                    <span className="tabular-nums text-muted">{alertsByLevel[l]}</span>
                  </li>
                ) : null,
              )}
            </ul>
          )}
          <Button size="sm" className="mt-4 w-full" onClick={() => navigate(`/u/${universe.id}/consistency`)}>
            Abrir central
          </Button>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="surface-card p-5">
          <h2 className="mb-3 font-display text-lg font-semibold">Editados recentemente</h2>
          <RecordList list={sorted.slice(0, 8)} onOpen={go} />
        </section>
        <section className="surface-card p-5">
          <h2 className="mb-3 font-display text-lg font-semibold">Favoritos</h2>
          {favorites.length ? <RecordList list={favorites} onOpen={go} /> : <p className="text-sm text-muted">Marque registros com a estrela para fixá-los aqui.</p>}
        </section>
        <section className="surface-card p-5">
          <div className="mb-3 flex items-center">
            <h2 className="flex-1 font-display text-lg font-semibold">Ideias pendentes</h2>
            <Link to={`/u/${universe.id}/ideas`} className="text-xs text-accent hover:underline">
              ver todas
            </Link>
          </div>
          {pendingIdeas.length ? (
            <ul className="space-y-2">
              {pendingIdeas.slice(0, 6).map((i) => (
                <li key={i.id}>
                  <Link to={`/u/${universe.id}/ideas?focus=${i.id}`} className="block rounded-lg border border-line px-3 py-2 text-sm hover:border-accent/60">
                    <div className="font-medium">{i.title || truncate(i.text, 60)}</div>
                    <div className="text-xs" style={{ color: IDEA_STATUS[i.status].color }}>
                      {IDEA_STATUS[i.status].label}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">
              Nenhuma ideia pendente. Capture uma a qualquer momento com <kbd className="rounded border border-line px-1 text-xs">Ctrl+I</kbd>.
            </p>
          )}
        </section>
      </div>

      <CreateRecordModal open={creating !== null} onClose={() => setCreating(null)} moduleId={creating || undefined} onCreated={(r) => go(r.id)} key={creating ?? 'none'} />
      <GoalsModal open={editingGoals} onClose={() => setEditingGoals(false)} />
    </div>
  );
}

function RecordList({ list, onOpen }: { list: { id: string; name: string; typeId: string; status: RecordStatus; canon: import('../../types').CanonStatus; updatedAt: number }[]; onOpen: (id: string) => void }) {
  const { types } = useU();
  return (
    <ul className="space-y-1">
      {list.map((r) => {
        const t = resolveType(r.typeId, types);
        return (
          <li key={r.id}>
            <button onClick={() => onOpen(r.id)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2">
              <Icon name={t.icon} size={15} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1 truncate">{r.name}</span>
              {r.canon !== 'canon' && <CanonBadge canon={r.canon} />}
              <span className="shrink-0 text-[11px] text-faint">{timeAgo(r.updatedAt)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Stat({ n, label, to }: { n: number; label: string; to?: string }) {
  const inner = (
    <>
      <div className="font-display text-3xl font-semibold tabular-nums">{n}</div>
      <div className="text-xs text-muted">{label}</div>
    </>
  );
  return to ? (
    <Link to={to} className="rounded-xl border border-line p-3 hover:border-accent/60">
      {inner}
    </Link>
  ) : (
    <div className="rounded-xl border border-line p-3">{inner}</div>
  );
}

function ProgressRing({ value }: { value: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <svg width="76" height="76" viewBox="0 0 76 76" role="img" aria-label={`${Math.round(value * 100)}% de progresso`}>
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--c-surface-3)" strokeWidth="6" />
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--c-accent)" strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value)} transform="rotate(-90 38 38)" style={{ transition: 'stroke-dashoffset .6s ease' }} />
      <text x="38" y="43" textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--c-ink)">
        {Math.round(value * 100)}%
      </text>
    </svg>
  );
}

function GoalsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { universe } = useU();
  const modules = RECORD_MODULES.filter((m) => universe.enabledModules.includes(m.id));
  const [goals, setGoals] = useState<Record<string, number>>({});
  const value = (id: string) => goals[id] ?? universe.progressGoals[id] ?? DEFAULT_GOAL;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Metas de progresso"
      description="Quantos registros você considera suficientes em cada módulo? Use 0 para não contar um módulo."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={async () => {
              await updateUniverse(universe.id, { progressGoals: { ...universe.progressGoals, ...goals } });
              setGoals({});
              onClose();
            }}
          >
            Salvar metas
          </Button>
        </>
      }
    >
      <div className="grid gap-2 sm:grid-cols-2">
        {modules.map((m) => (
          <label key={m.id} className="flex items-center gap-2 text-sm">
            <Icon name={m.icon} size={15} className="text-accent" />
            <span className="flex-1">{m.label}</span>
            <input type="number" min={0} max={9999} className="field w-20" value={value(m.id)} onChange={(e) => setGoals((g) => ({ ...g, [m.id]: Math.max(0, Number(e.target.value) || 0) }))} />
          </label>
        ))}
      </div>
    </Modal>
  );
}
