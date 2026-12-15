import { useLiveQuery } from 'dexie-react-hooks';
import { HardDrive, Moon, Settings, Sun, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { AtlasHero } from '../../components/AtlasHero';
import { Button, IconButton } from '../../components/ui/Button';
import { Badge, EmptyState, MediaImage, Menu } from '../../components/ui/Misc';
import { db } from '../../database/db';
import { UNIVERSE_STATUS } from '../../modules/registry/labels';
import { createDemoUniverse } from '../../services/demoService';
import { downloadBlob, exportFilename, exportUniverseZip, importUniverseFile } from '../../services/exportService';
import { archiveUniverse, deleteUniverse, duplicateUniverse } from '../../services/universeService';
import { getSetting, setSetting } from '../../services/worldService';
import { askText, confirmAction, errorToast, toast, useUI } from '../../stores/uiStore';
import type { Universe } from '../../types';
import { plural, timeAgo } from '../../utils/text';
import { Onboarding } from './Onboarding';
import { UniverseForm } from './UniverseForm';

function UniverseCard({ u, count, onOpen }: { u: Universe; count: number; onOpen: () => void }) {
  const actions = [
    { label: 'Abrir', icon: 'arrow-right', onClick: onOpen },
    {
      label: 'Duplicar (versão alternativa)',
      icon: 'copy',
      onClick: async () => {
        const name = await askText({ title: 'Duplicar universo', label: 'Nome da cópia', initial: `${u.name} — versão alternativa` });
        if (!name) return;
        try {
          await duplicateUniverse(u.id, name);
          toast('Universo duplicado com todas as relações e mídias.');
        } catch (e) {
          errorToast(e);
        }
      },
    },
    {
      label: 'Exportar pacote ZIP',
      icon: 'download',
      onClick: async () => {
        try {
          downloadBlob(await exportUniverseZip(u.id), exportFilename(u.name, 'zip'));
          toast('Pacote exportado.');
        } catch (e) {
          errorToast(e);
        }
      },
    },
    { label: u.archived ? 'Restaurar do arquivo' : 'Arquivar', icon: u.archived ? 'archive-restore' : 'archive', onClick: () => archiveUniverse(u.id, !u.archived).then(() => toast(u.archived ? 'Universo restaurado.' : 'Universo arquivado.')) },
    'sep' as const,
    {
      label: 'Excluir permanentemente',
      icon: 'trash',
      danger: true,
      onClick: async () => {
        const ok = await confirmAction({
          title: `Excluir "${u.name}"?`,
          message: `Todos os ${count} registros, relações, mapas, ideias e mídias deste universo serão removidos do armazenamento local deste navegador.\n\nEsta ação não pode ser desfeita. Se tiver dúvida, exporte um pacote ZIP antes.`,
          confirmLabel: 'Excluir universo',
          danger: true,
          typeToConfirm: u.isDemo ? undefined : u.name,
        });
        if (!ok) return;
        try {
          await deleteUniverse(u.id);
          toast('Universo excluído.');
        } catch (e) {
          errorToast(e);
        }
      },
    },
  ];
  return (
    <article className="surface-card lift group relative flex animate-fade-up flex-col overflow-hidden">
      <button onClick={onOpen} className="relative block h-36 overflow-hidden text-left" aria-label={`Abrir ${u.name}`}>
        <MediaImage
          id={u.coverMediaId}
          thumb
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          fallback={
            <div className="bg-graticule relative h-full w-full bg-gradient-to-br from-accent/20 via-surface-2 to-secondary/15">
              <span className="absolute right-4 bottom-2 font-display text-7xl text-accent/25 select-none">{u.name.slice(0, 1)}</span>
            </div>
          }
        />
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-transparent to-transparent" />
        <div className="absolute top-3 left-3 flex gap-1.5">
          {u.isDemo && <Badge color="var(--c-secondary)">Demonstração</Badge>}
          {u.archived && <Badge color="var(--c-faint)">Arquivado</Badge>}
        </div>
      </button>
      <div className="flex flex-1 flex-col p-4 pt-2">
        <div className="flex items-start gap-2">
          <button onClick={onOpen} className="min-w-0 flex-1 text-left">
            <h3 className="truncate font-display text-xl font-semibold">{u.name}</h3>
            <p className="text-xs text-faint">
              {[u.genre, UNIVERSE_STATUS[u.status]].filter(Boolean).join(' · ')}
            </p>
          </button>
          <Menu trigger={(p) => <IconButton label="Ações do universo" {...p}>⋯</IconButton>} items={actions} />
        </div>
        {u.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{u.description}</p>}
        <div className="mt-auto flex items-center gap-3 pt-4 text-xs text-faint">
          <span>{plural(count, 'registro', 'registros')}</span>
          <span>·</span>
          <span>editado {timeAgo(u.updatedAt)}</span>
        </div>
      </div>
    </article>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const universes = useLiveQuery(() => db.universes.toArray(), []);
  const counts = useLiveQuery(async () => {
    const out: Record<string, number> = {};
    for (const u of await db.universes.toArray()) out[u.id] = await db.records.where('universeId').equals(u.id).count();
    return out;
  }, []);
  const lastBackup = useLiveQuery(() => getSetting<number | null>('lastBackupAt', null), []);
  const [creating, setCreating] = useState(false);
  const [onboarding, setOnboarding] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const theme = useUI((s) => s.theme);
  const setTheme = useUI((s) => s.setTheme);

  useEffect(() => {
    getSetting('onboardingDone', false).then((done) => {
      if (!done) setOnboarding(true);
    });
  }, []);

  const finishOnboarding = () => {
    setOnboarding(false);
    setSetting('onboardingDone', true);
  };
  const openDemo = async () => {
    finishOnboarding();
    const existing = (await db.universes.toArray()).find((u) => u.isDemo);
    if (existing) return navigate(`/u/${existing.id}`);
    setBusy(true);
    try {
      const u = await createDemoUniverse();
      toast('Universo de demonstração criado. Apague-o quando quiser.');
      navigate(`/u/${u.id}`);
    } catch (e) {
      errorToast(e);
    } finally {
      setBusy(false);
    }
  };
  const doImport = async (f: File) => {
    setBusy(true);
    try {
      const u = await importUniverseFile(f);
      toast(`"${u.name}" importado com sucesso.`);
    } catch (e) {
      errorToast(e);
    } finally {
      setBusy(false);
    }
  };

  const list = (universes ?? []).filter((u) => u.archived === showArchived).sort((a, b) => (b.lastOpenedAt ?? b.updatedAt) - (a.lastOpenedAt ?? a.updatedAt));
  const archivedCount = (universes ?? []).filter((u) => u.archived).length;
  const backupOld = universes && universes.length > 0 && (!lastBackup || Date.now() - lastBackup > 7 * 86400000);

  return (
    <div className="bg-graticule min-h-full">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-5 pt-5">
        <div className="flex items-center gap-2.5">
          <img src="./icon.svg" alt="" className="h-8 w-8" />
          <span className="font-display text-xl font-semibold tracking-[0.18em]">ATLAS</span>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <IconButton label="Ajuda e tour" onClick={() => setOnboarding(true)}>
            ?
          </IconButton>
          <IconButton label={theme === 'dark' ? 'Tema claro' : 'Tema escuro'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </IconButton>
          <IconButton label="Configurações" onClick={() => navigate('/settings')}>
            <Settings size={18} />
          </IconButton>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-8 px-5 pt-8 pb-10 md:grid-cols-[1.2fr_1fr] md:pt-14">
        <div className="animate-fade-up">
          <p className="mb-3 text-xs font-semibold tracking-[0.25em] text-accent uppercase">Estúdio de universos</p>
          <h1 className="font-display text-4xl leading-[1.08] font-semibold sm:text-5xl lg:text-6xl">
            Cada mundo começa
            <br />
            com <em className="text-accent">uma ideia</em>.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
            Construa cosmologias, mapas, povos, idiomas, personagens e cronologias — tudo conectado, tudo seu. Funciona offline, sem conta e sem custo.
          </p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            <Button variant="primary" size="lg" icon="sparkles" onClick={() => setCreating(true)}>
              Novo universo
            </Button>
            <Button size="lg" icon="compass" onClick={openDemo} disabled={busy}>
              Ver demonstração
            </Button>
            <Button size="lg" variant="ghost" icon="upload" onClick={() => fileRef.current?.click()} disabled={busy}>
              Importar
            </Button>
            <input ref={fileRef} type="file" accept=".zip,.json,application/zip,application/json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
          </div>
        </div>
        <AtlasHero className="mx-auto hidden w-full max-w-sm md:block" />
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        {backupOld && (
          <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm">
            <HardDrive size={18} className="text-warn" />
            <span className="flex-1">
              Seus universos vivem apenas neste navegador. {lastBackup ? `Último backup ${timeAgo(lastBackup)}.` : 'Você ainda não fez nenhum backup.'} Limpar os dados do navegador apagaria tudo.
            </span>
            <Button size="sm" variant="secondary" icon="download" onClick={() => navigate('/settings#backup')}>
              Fazer backup
            </Button>
          </div>
        )}
        <div className="mb-4 flex items-end gap-3">
          <h2 className="font-display text-2xl font-semibold">{showArchived ? 'Universos arquivados' : 'Seus universos'}</h2>
          {archivedCount > 0 && (
            <button className="mb-1 text-sm text-muted hover:text-accent" onClick={() => setShowArchived(!showArchived)}>
              {showArchived ? '← Ativos' : `Arquivados (${archivedCount})`}
            </button>
          )}
        </div>
        {universes === undefined ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-64" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <EmptyState
            icon={showArchived ? 'archive' : 'globe'}
            title={showArchived ? 'Nenhum universo arquivado' : 'Nenhum universo ainda'}
            text={showArchived ? undefined : 'Crie seu primeiro universo, explore a demonstração ou importe um pacote exportado do ATLAS.'}
          >
            {!showArchived && (
              <>
                <Button variant="primary" icon="sparkles" onClick={() => setCreating(true)}>
                  Criar universo
                </Button>
                <Button icon="compass" onClick={openDemo}>
                  Explorar demonstração
                </Button>
              </>
            )}
          </EmptyState>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((u) => (
              <UniverseCard key={u.id} u={u} count={counts?.[u.id] ?? 0} onOpen={() => navigate(`/u/${u.id}`)} />
            ))}
            {!showArchived && (
              <button onClick={() => setCreating(true)} className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-line text-muted transition-colors hover:border-accent hover:text-accent">
                <span className="text-3xl">+</span>
                <span className="text-sm">Novo universo</span>
              </button>
            )}
          </div>
        )}
        <p className="mt-10 flex items-center justify-center gap-2 text-center text-xs text-faint">
          <Upload size={12} className="hidden" />
          Seus dados ficam no armazenamento local deste navegador (IndexedDB). Nada é enviado para servidores.
        </p>
      </section>

      <UniverseForm
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(u) => {
          setCreating(false);
          toast(`Universo "${u.name}" criado.`);
          navigate(`/u/${u.id}`);
        }}
      />
      <Onboarding
        open={onboarding}
        onClose={finishOnboarding}
        onDemo={openDemo}
        onNew={() => {
          finishOnboarding();
          setCreating(true);
        }}
      />
    </div>
  );
}
