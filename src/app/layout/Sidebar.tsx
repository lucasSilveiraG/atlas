import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronDown, Home, Lightbulb, Search, Settings, Star, X } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { Kbd, MediaImage } from '../../components/ui/Misc';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { MODULE_GROUPS, MODULES, type ModuleDef } from '../../modules/registry/modules';
import { resolveType } from '../../services/typeService';
import { useUI } from '../../stores/uiStore';

export function modulePath(uid: string, m: ModuleDef): string {
  if (m.id === 'overview') return `/u/${uid}`;
  if (m.kind === 'page') return `/u/${uid}/${m.id}`;
  return `/u/${uid}/m/${m.id}`;
}

export function Sidebar() {
  const { universe, types } = useU();
  const navigate = useNavigate();
  const collapsed = useUI((s) => s.collapsedGroups);
  const toggleGroup = useUI((s) => s.toggleGroup);
  const setSidebarOpen = useUI((s) => s.setSidebarOpen);
  const setSearchOpen = useUI((s) => s.setSearchOpen);
  const setQuickIdeaOpen = useUI((s) => s.setQuickIdeaOpen);
  // Booleanos não são chaves válidas no IndexedDB: filtra dentro do universo.
  const favRecords = useLiveQuery(() => db.records.where('universeId').equals(universe.id).filter((r) => r.favorite).limit(12).toArray(), [universe.id]) ?? [];
  const newIdeas = useLiveQuery(() => db.ideas.where('universeId').equals(universe.id).filter((i) => i.status === 'new').count(), [universe.id]) ?? 0;

  const enabled = new Set(universe.enabledModules);
  const favMods = MODULES.filter((m) => universe.favoriteModules.includes(m.id));
  const close = () => setSidebarOpen(false);

  const link = (m: ModuleDef) => (
    <NavLink
      key={m.id}
      to={modulePath(universe.id, m)}
      end={m.id === 'overview'}
      onClick={close}
      className={({ isActive }) =>
        `group relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13.5px] transition-colors ${isActive ? 'bg-accent/12 font-medium text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-accent" />}
          <Icon name={m.icon} size={16} className={isActive ? 'text-accent' : 'text-faint group-hover:text-muted'} />
          <span className="truncate">{m.label}</span>
          {m.id === 'ideas' && newIdeas > 0 && <span className="ml-auto rounded-full bg-warn/20 px-1.5 text-[10px] text-warn">{newIdeas}</span>}
        </>
      )}
    </NavLink>
  );

  return (
    <nav aria-label="Navegação do universo" className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={() => navigate(`/u/${universe.id}`)} className="flex min-w-0 flex-1 items-center gap-3 text-left" title="Painel do universo">
          <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-accent/30 bg-gradient-to-br from-accent/30 to-secondary/20">
            <MediaImage id={universe.iconMediaId ?? universe.coverMediaId} thumb className="h-full w-full object-cover" fallback={<span className="flex h-full w-full items-center justify-center font-display text-lg text-accent">{universe.name.slice(0, 1)}</span>} />
          </div>
          <div className="min-w-0">
            <div className="truncate font-display text-[15px] leading-tight font-semibold">{universe.name}</div>
            <div className="truncate text-xs text-faint">{universe.genre || 'Universo'}{universe.isDemo ? ' · demonstração' : ''}</div>
          </div>
        </button>
        <button className="rounded-lg p-1.5 text-muted hover:bg-surface-2 lg:hidden" onClick={close} aria-label="Fechar menu">
          <X size={18} />
        </button>
      </div>

      <div className="space-y-1 px-3 pb-2">
        <button onClick={() => { setSearchOpen(true); close(); }} className="flex w-full items-center gap-2.5 rounded-lg border border-line bg-surface-2/60 px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:border-line-strong hover:text-ink">
          <Search size={15} /> Buscar no universo <span className="ml-auto"><Kbd>Ctrl K</Kbd></span>
        </button>
        <button onClick={() => { setQuickIdeaOpen(true); close(); }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">
          <Lightbulb size={15} className="text-warn" /> Anotar ideia rápida <span className="ml-auto"><Kbd>Ctrl I</Kbd></span>
        </button>
      </div>

      <div className="scroll-thin min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-4">
        {(favMods.length > 0 || favRecords.length > 0) && (
          <section>
            <div className="flex items-center gap-1.5 px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-faint uppercase">
              <Star size={11} /> Favoritos
            </div>
            {favMods.map(link)}
            {favRecords.map((r) => (
              <NavLink key={r.id} to={`/u/${universe.id}/r/${r.id}`} onClick={close} className={({ isActive }) => `flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] ${isActive ? 'bg-accent/12 text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink'}`}>
                <Icon name={resolveType(r.typeId, types).icon} size={15} className="text-accent/80" />
                <span className="truncate">{r.name}</span>
              </NavLink>
            ))}
          </section>
        )}
        {MODULE_GROUPS.map((g) => {
          const mods = MODULES.filter((m) => m.group === g.id && (enabled.has(m.id) || m.kind === 'page'));
          if (!mods.length) return null;
          const isCollapsed = collapsed.includes(g.id);
          return (
            <section key={g.id}>
              <button onClick={() => toggleGroup(g.id)} aria-expanded={!isCollapsed} className="flex w-full items-center gap-1 px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-faint uppercase hover:text-muted">
                {g.label}
                <ChevronDown size={12} className={`ml-auto transition-transform ${isCollapsed ? '-rotate-90' : ''}`} />
              </button>
              {!isCollapsed && <div className="animate-fade-in space-y-px">{mods.map(link)}</div>}
            </section>
          );
        })}
        {MODULES.some((m) => m.kind === 'records' && !enabled.has(m.id)) && (
          <NavLink to={`/u/${universe.id}/universe#modulos`} onClick={close} className="block px-2.5 pt-1 text-xs text-faint hover:text-accent">
            + Ativar mais módulos
          </NavLink>
        )}
      </div>

      <div className="flex items-center gap-1 border-t border-line px-3 py-2">
        <NavLink to="/" className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-muted hover:bg-surface-2 hover:text-ink" onClick={close}>
          <Home size={15} /> Universos
        </NavLink>
        <NavLink to="/settings" className="ml-auto flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-muted hover:bg-surface-2 hover:text-ink" onClick={close}>
          <Settings size={15} /> Configurações
        </NavLink>
      </div>
    </nav>
  );
}
