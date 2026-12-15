import { Menu as MenuIcon, Moon, Search, Sun } from 'lucide-react';
import { useEffect } from 'react';
import { Outlet, useLocation, useNavigate, useParams } from 'react-router';
import { IconButton } from '../../components/ui/Button';
import { EmptyState, Kbd, SaveIndicator, Spinner } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { UniverseProvider, useUniverseData } from '../../hooks/useUniverse';
import { touchUniverse } from '../../services/universeService';
import { useUI } from '../../stores/uiStore';
import { GlobalSearch } from './GlobalSearch';
import { QuickIdea } from './QuickIdea';
import { Sidebar } from './Sidebar';

export function UniverseLayout() {
  const { uid } = useParams();
  const data = useUniverseData(uid);
  const navigate = useNavigate();
  const location = useLocation();
  const sidebarOpen = useUI((s) => s.sidebarOpen);
  const setSidebarOpen = useUI((s) => s.setSidebarOpen);
  const setSearchOpen = useUI((s) => s.setSearchOpen);
  const setQuickIdeaOpen = useUI((s) => s.setQuickIdeaOpen);
  const theme = useUI((s) => s.theme);
  const setTheme = useUI((s) => s.setTheme);

  useEffect(() => {
    if (uid) touchUniverse(uid).catch(() => {});
    if (uid) localStorage.setItem('atlas-last-universe', uid);
  }, [uid]);

  // Atalhos de teclado globais dentro do universo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (mod && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setQuickIdeaOpen(true);
      } else if (e.key === '/' && !(e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setSearchOpen, setQuickIdeaOpen]);

  if (data === undefined) return <Spinner label="Abrindo universo…" />;
  if (data === null)
    return (
      <div className="mx-auto max-w-lg p-10">
        <EmptyState icon="compass" title="Universo não encontrado" text="Ele pode ter sido excluído ou o endereço está incorreto.">
          <Button variant="primary" onClick={() => navigate('/')}>
            Voltar aos universos
          </Button>
        </EmptyState>
      </div>
    );

  return (
    <UniverseProvider value={data}>
      <div className="flex h-full">
        {/* Navegação lateral: fixa no desktop, gaveta no celular */}
        <aside className="no-print hidden w-64 shrink-0 border-r border-line bg-surface/70 lg:block">
          <Sidebar />
        </aside>
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 animate-fade-in bg-black/50" onClick={() => setSidebarOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-[85vw] max-w-72 animate-slide-in border-r border-line bg-surface">
              <Sidebar />
            </aside>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-bg/85 px-3 backdrop-blur-md sm:px-5">
            <IconButton label="Abrir menu" className="lg:hidden" onClick={() => setSidebarOpen(true)}>
              <MenuIcon size={19} />
            </IconButton>
            <button onClick={() => setSearchOpen(true)} className="flex h-9 max-w-md flex-1 items-center gap-2 rounded-xl border border-line bg-surface/60 px-3 text-sm text-faint transition-colors hover:border-line-strong hover:text-muted">
              <Search size={15} />
              <span className="truncate">Buscar registros, ideias, mapas…</span>
              <span className="ml-auto hidden sm:block">
                <Kbd>Ctrl K</Kbd>
              </span>
            </button>
            <div className="ml-auto flex items-center gap-2">
              <SaveIndicator />
              <IconButton label={theme === 'dark' ? 'Tema claro' : 'Tema escuro'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </IconButton>
            </div>
          </header>
          <main id="main" className="scroll-thin min-h-0 flex-1 overflow-y-auto">
            <div key={location.pathname} className="page-enter">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
      <GlobalSearch />
      <QuickIdea />
    </UniverseProvider>
  );
}
