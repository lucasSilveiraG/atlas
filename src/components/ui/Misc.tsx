import { t } from '../../i18n';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle2, CircleAlert, Info, Loader2, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { db } from '../../database/db';
import { CANON_STATUS, RECORD_STATUS } from '../../modules/registry/labels';
import { subscribeSave, type SaveState } from '../../services/saveStatus';
import { useUI } from '../../stores/uiStore';
import type { CanonStatus, RecordStatus } from '../../types';
import { Button } from './Button';
import { Icon } from './Icon';
import { Modal } from './Modal';

export function Badge({ children, color, className = '', title }: { children: ReactNode; color?: string; className?: string; title?: string }) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${className}`}
      style={color ? { color, borderColor: `color-mix(in srgb, ${color} 40%, transparent)`, background: `color-mix(in srgb, ${color} 12%, transparent)` } : undefined}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: RecordStatus }) {
  const s = RECORD_STATUS[status];
  return (
    <Badge color={s.color} title={s.hint}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
      {s.label}
    </Badge>
  );
}

export function CanonBadge({ canon, alt }: { canon: CanonStatus; alt?: string }) {
  const s = CANON_STATUS[canon];
  if (canon === 'provisional') return null;
  return (
    <Badge color={s.color} title={s.hint}>
      {s.label}
      {alt ? `: ${alt}` : ''}
    </Badge>
  );
}

export function EmptyState({ icon = 'sparkles', title, text, children }: { icon?: string; title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex animate-fade-up flex-col items-center justify-center rounded-2xl border border-dashed border-line px-6 py-14 text-center">
      <div className="relative mb-4">
        <div className="absolute inset-0 rounded-full bg-accent/20 blur-xl" />
        <div className="relative flex h-14 w-14 items-center justify-center rounded-full border border-accent/30 bg-surface-2 text-accent">
          <Icon name={icon} size={26} />
        </div>
      </div>
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {text && <p className="mt-1.5 max-w-md text-sm text-muted">{text}</p>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; icon?: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="no-scrollbar flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-sm whitespace-nowrap transition-colors ${value === t.id ? 'text-ink' : 'text-muted hover:text-ink'}`}
        >
          {t.icon && <Icon name={t.icon} size={15} />}
          {t.label}
          {t.count !== undefined && <span className="rounded-full bg-surface-3 px-1.5 text-[10px]">{t.count}</span>}
          {value === t.id && <span className="absolute inset-x-2 bottom-0 h-0.5 animate-fade-in rounded-full bg-accent" />}
        </button>
      ))}
    </div>
  );
}

export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted" role="status">
      <Loader2 size={18} className="animate-spin text-accent" />
      {label}
    </div>
  );
}

/** Carrega uma mídia do IndexedDB como object URL (miniatura quando disponível). */
export function useMediaUrl(id?: string, preferThumb = false): string | undefined {
  const asset = useLiveQuery(() => (id ? db.media.get(id) : undefined), [id]);
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!asset) {
      setUrl(undefined);
      return;
    }
    const blob = preferThumb && asset.thumb ? asset.thumb : asset.blob;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [asset, preferThumb]);
  return url;
}

export function MediaImage({ id, thumb, alt = '', className = '', fallback }: { id?: string; thumb?: boolean; alt?: string; className?: string; fallback?: ReactNode }) {
  const url = useMediaUrl(id, thumb);
  if (!id || !url) return <>{fallback ?? null}</>;
  return <img src={url} alt={alt} loading="lazy" decoding="async" className={className} />;
}

export function SaveIndicator() {
  const [s, setS] = useState<SaveState>({ status: 'idle', at: 0 });
  useEffect(() => subscribeSave(setS), []);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 15000);
    return () => clearInterval(t);
  }, []);
  if (s.status === 'idle')
    return (
      <span className="hidden items-center gap-1.5 text-xs text-faint sm:inline-flex" title="Tudo é salvo automaticamente no seu navegador">
        <CheckCircle2 size={14} /> Salvo localmente
      </span>
    );
  if (s.status === 'saving')
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted" aria-live="polite">
        <Loader2 size={14} className="animate-spin" /> {t('save.saving')}
      </span>
    );
  if (s.status === 'error')
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-danger" role="alert" title={s.error}>
        <CircleAlert size={14} /> {t('save.error')}
      </span>
    );
  return (
    <span className="inline-flex animate-fade-in items-center gap-1.5 text-xs text-success" aria-live="polite" title={new Date(s.at).toLocaleTimeString('pt-BR')}>
      <CheckCircle2 size={14} /> {t('save.saved')}
    </span>
  );
}

export function ToastHost() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismissToast);
  return (
    <div className="no-print pointer-events-none fixed right-4 bottom-4 z-[70] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto flex animate-slide-in items-start gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm shadow-2xl">
          {t.kind === 'success' ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" /> : t.kind === 'error' ? <CircleAlert size={18} className="mt-0.5 shrink-0 text-danger" /> : <Info size={18} className="mt-0.5 shrink-0 text-info" />}
          <span className="flex-1">{t.text}</span>
          {t.action && (
            <button
              className="font-semibold text-accent hover:underline"
              onClick={() => {
                t.action!.run();
                dismiss(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
          <button aria-label="Fechar aviso" onClick={() => dismiss(t.id)} className="text-faint hover:text-ink">
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function ConfirmHost() {
  const req = useUI((s) => s.confirm);
  const [typed, setTyped] = useState('');
  useEffect(() => setTyped(''), [req]);
  if (!req) return null;
  const close = (ok: boolean) => {
    req.resolve(ok);
    useUI.setState({ confirm: null });
  };
  const blocked = !!req.typeToConfirm && typed.trim() !== req.typeToConfirm;
  return (
    <Modal
      open
      size="sm"
      onClose={() => close(false)}
      title={req.title}
      footer={
        <>
          <Button variant="ghost" onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button variant={req.danger ? 'danger' : 'primary'} disabled={blocked} onClick={() => close(true)}>
            {req.confirmLabel ?? 'Confirmar'}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed whitespace-pre-line text-muted">{req.message}</p>
      {req.typeToConfirm && (
        <div className="mt-4 space-y-1.5">
          <label className="text-xs text-muted" htmlFor="confirm-type">
            Digite <strong className="text-ink">{req.typeToConfirm}</strong> para confirmar:
          </label>
          <input id="confirm-type" className="field" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </div>
      )}
    </Modal>
  );
}

export function PromptHost() {
  const req = useUI((s) => s.prompt);
  const [v, setV] = useState('');
  useEffect(() => setV(req?.initial ?? ''), [req]);
  if (!req) return null;
  const close = (val: string | null) => {
    req.resolve(val);
    useUI.setState({ prompt: null });
  };
  return (
    <Modal
      open
      size="sm"
      onClose={() => close(null)}
      title={req.title}
      footer={
        <>
          <Button variant="ghost" onClick={() => close(null)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!v.trim()} onClick={() => close(v.trim())}>
            OK
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (v.trim()) close(v.trim());
        }}
        className="space-y-1.5"
      >
        <label className="text-xs font-semibold text-muted uppercase" htmlFor="prompt-input">
          {req.label}
        </label>
        {req.multiline ? (
          <textarea id="prompt-input" className="field min-h-28" value={v} placeholder={req.placeholder} onChange={(e) => setV(e.target.value)} autoFocus />
        ) : (
          <input id="prompt-input" className="field" value={v} placeholder={req.placeholder} onChange={(e) => setV(e.target.value)} autoFocus />
        )}
      </form>
    </Modal>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-sans text-[10px] text-muted">{children}</kbd>;
}

/** Menu suspenso simples e acessível. */
export function Menu({ trigger, items, align = 'right' }: { trigger: (p: { onClick: () => void; 'aria-expanded': boolean }) => ReactNode; items: ({ label: string; icon?: string; onClick: () => void; danger?: boolean; disabled?: boolean } | 'sep')[]; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    setTimeout(() => document.addEventListener('click', close), 0);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div className="relative">
      {trigger({ onClick: () => setOpen((o) => !o), 'aria-expanded': open })}
      {open && (
        <div role="menu" className={`absolute z-40 mt-1 min-w-52 animate-pop rounded-xl border border-line bg-surface-2 p-1 shadow-2xl ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {items.map((it, i) =>
            it === 'sep' ? (
              <div key={i} className="my-1 h-px bg-line" />
            ) : (
              <button
                key={i}
                role="menuitem"
                disabled={it.disabled}
                onClick={() => {
                  setOpen(false);
                  it.onClick();
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm disabled:opacity-40 ${it.danger ? 'text-danger hover:bg-danger/10' : 'hover:bg-surface-3'}`}
              >
                {it.icon && <Icon name={it.icon} size={15} />}
                {it.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
