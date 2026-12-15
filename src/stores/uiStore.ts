import { create } from 'zustand';

export type Theme = 'dark' | 'light';
export type Motion = 'system' | 'full' | 'reduced';

export interface Toast {
  id: number;
  kind: 'success' | 'error' | 'info';
  text: string;
  action?: { label: string; run: () => void };
}

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  /** Exige digitar este texto para confirmar (ações irreversíveis). */
  typeToConfirm?: string;
  resolve: (ok: boolean) => void;
}

export interface PromptRequest {
  title: string;
  label: string;
  initial?: string;
  placeholder?: string;
  multiline?: boolean;
  resolve: (value: string | null) => void;
}

interface UIState {
  theme: Theme;
  motion: Motion;
  fontScale: 'normal' | 'large';
  sidebarOpen: boolean; // mobile drawer
  collapsedGroups: string[];
  searchOpen: boolean;
  quickIdeaOpen: boolean;
  toasts: Toast[];
  confirm: ConfirmRequest | null;
  prompt: PromptRequest | null;
  setTheme: (t: Theme) => void;
  setMotion: (m: Motion) => void;
  setFontScale: (f: 'normal' | 'large') => void;
  setSidebarOpen: (o: boolean) => void;
  toggleGroup: (g: string) => void;
  setSearchOpen: (o: boolean) => void;
  setQuickIdeaOpen: (o: boolean) => void;
  toast: (text: string, kind?: Toast['kind'], action?: Toast['action']) => void;
  dismissToast: (id: number) => void;
}

const read = <T,>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  } catch {
    /* modo privado */
  }
};

function readTheme(): Theme {
  try {
    const t = localStorage.getItem('atlas-theme');
    if (t === 'light' || t === 'dark') return t;
  } catch {
    /* ignore */
  }
  return 'dark';
}

let toastSeq = 1;

// Preferências de interface ficam no localStorage (pequenas e síncronas, evitam flash);
// os DADOS dos universos ficam exclusivamente no IndexedDB.
export const useUI = create<UIState>((set, get) => ({
  theme: readTheme(),
  motion: read<Motion>('atlas-motion', 'system'),
  fontScale: read<'normal' | 'large'>('atlas-font', 'normal'),
  sidebarOpen: false,
  collapsedGroups: read<string[]>('atlas-collapsed', []),
  searchOpen: false,
  quickIdeaOpen: false,
  toasts: [],
  confirm: null,
  prompt: null,
  setTheme: (theme) => {
    write('atlas-theme', theme);
    set({ theme });
  },
  setMotion: (motion) => {
    write('atlas-motion', motion);
    set({ motion });
  },
  setFontScale: (fontScale) => {
    write('atlas-font', fontScale);
    set({ fontScale });
  },
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  toggleGroup: (g) => {
    const cur = get().collapsedGroups;
    const next = cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g];
    write('atlas-collapsed', next);
    set({ collapsedGroups: next });
  },
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setQuickIdeaOpen: (quickIdeaOpen) => set({ quickIdeaOpen }),
  toast: (text, kind = 'success', action) => {
    const id = toastSeq++;
    set({ toasts: [...get().toasts, { id, text, kind, action }] });
    setTimeout(() => get().dismissToast(id), kind === 'error' ? 7000 : 4000);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

/** Confirmação assíncrona: `if (await confirmAction({...})) ...` */
export function confirmAction(req: Omit<ConfirmRequest, 'resolve'>): Promise<boolean> {
  return new Promise((resolve) => useUI.setState({ confirm: { ...req, resolve } }));
}

/** Pergunta um texto ao usuário (substitui window.prompt com UI acessível). */
export function askText(req: Omit<PromptRequest, 'resolve'>): Promise<string | null> {
  return new Promise((resolve) => useUI.setState({ prompt: { ...req, resolve } }));
}

export const toast = (text: string, kind?: Toast['kind'], action?: Toast['action']) => useUI.getState().toast(text, kind, action);

export function errorToast(e: unknown) {
  toast(e instanceof Error ? e.message : String(e), 'error');
}
