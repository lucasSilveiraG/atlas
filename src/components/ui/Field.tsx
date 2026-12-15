import { HelpCircle, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type TextareaHTMLAttributes } from 'react';
import type { FictCalendar, FictDate } from '../../types';
import { eraFor, formatFictDate, toAbsoluteYear } from '../../utils/fictDate';

export function Help({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex align-middle" tabIndex={0} aria-label={text}>
      <HelpCircle size={14} className="text-faint transition-colors group-hover:text-accent" />
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-60 -translate-x-1/2 rounded-lg border border-line bg-surface-3 px-3 py-2 text-xs font-normal text-ink opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}

export function FieldWrap({ label, help, children, htmlFor, extra }: { label: ReactNode; help?: string; children: ReactNode; htmlFor?: string; extra?: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <label htmlFor={htmlFor} className="text-xs font-semibold tracking-wide text-muted uppercase">
          {label}
        </label>
        {help && <Help text={help} />}
        <span className="ml-auto">{extra}</span>
      </div>
      {children}
    </div>
  );
}

/** Textarea que cresce com o conteúdo. */
export function AutoTextarea({ minRows = 2, className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { minRows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, 640)}px`;
  }, [props.value]);
  return <textarea ref={ref} rows={minRows} className={`field resize-y leading-relaxed ${className}`} {...props} />;
}

/**
 * Campo com edição local e gravação "debounced" — base do salvamento automático.
 * O valor externo é reaplicado quando muda fora deste campo.
 */
export function useDebouncedField<T>(value: T, onCommit: (v: T) => void, delay = 500) {
  const [local, setLocal] = useState(value);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(onCommit);
  latest.current = onCommit;
  useEffect(() => {
    if (!dirty.current) setLocal(value);
  }, [value]);
  const flush = (v: T) => {
    clearTimeout(timer.current);
    dirty.current = false;
    latest.current(v);
  };
  const change = (v: T) => {
    setLocal(v);
    dirty.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush(v), delay);
  };
  useEffect(
    () => () => {
      if (dirty.current) {
        clearTimeout(timer.current);
        latest.current(localRef.current);
      }
    },
    [],
  );
  const localRef = useRef(local);
  localRef.current = local;
  return { value: local, change, flush: () => dirty.current && flush(localRef.current) };
}

export function AutoInput({ value, onCommit, multiline, className = '', ...rest }: { value: string; onCommit: (v: string) => void; multiline?: boolean; className?: string; placeholder?: string; id?: string; minRows?: number; 'aria-label'?: string }) {
  const f = useDebouncedField(value, onCommit);
  if (multiline)
    return <AutoTextarea className={className} value={f.value} onChange={(e) => f.change(e.target.value)} onBlur={f.flush} {...rest} />;
  return <input className={`field ${className}`} value={f.value} onChange={(e) => f.change(e.target.value)} onBlur={f.flush} {...rest} />;
}

export function TagInput({ value, onChange, placeholder = 'Adicionar tag…', suggestions = [] }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; suggestions?: string[] }) {
  const [draft, setDraft] = useState('');
  const listId = useId();
  const add = (t: string) => {
    const tag = t.trim().replace(/^#/, '');
    if (tag && !value.includes(tag)) onChange([...value, tag]);
    setDraft('');
  };
  return (
    <div className="field flex flex-wrap items-center gap-1.5 py-1.5">
      {value.map((t) => (
        <span key={t} className="inline-flex items-center gap-1 rounded-md bg-surface-3 px-2 py-0.5 text-xs">
          #{t}
          <button type="button" aria-label={`Remover ${t}`} onClick={() => onChange(value.filter((x) => x !== t))} className="text-faint hover:text-danger">
            <X size={12} />
          </button>
        </span>
      ))}
      <input
        list={listId}
        className="min-w-24 flex-1 bg-transparent py-0.5 text-sm outline-none"
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            add(draft);
          } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => draft && add(draft)}
      />
      <datalist id={listId}>
        {suggestions.filter((s) => !value.includes(s)).slice(0, 30).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="inline-flex items-center gap-2.5 text-sm">
      <span className={`relative h-5 w-9 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-surface-3'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4.5' : 'translate-x-0.5'}`} />
      </span>
      {label}
    </button>
  );
}

/**
 * Entrada de data fictícia: ano (na era escolhida), mês e dia opcionais,
 * marcação de data aproximada e margem de incerteza.
 */
export function FictDateInput({ value, onChange, calendar, compact }: { value?: FictDate; onChange: (v: FictDate | undefined) => void; calendar?: FictCalendar; compact?: boolean }) {
  const eras = calendar?.eras ?? [];
  const sortedEras = [...eras].sort((a, b) => a.startYear - b.startYear);
  const currentEra = value ? eraFor(value.year, calendar) : sortedEras[sortedEras.length - 1] ?? null;
  const [eraId, setEraId] = useState<string>(currentEra?.id ?? '');
  useEffect(() => {
    if (value) setEraId(eraFor(value.year, calendar)?.id ?? '');
  }, [value, calendar]);
  const era = eras.find((e) => e.id === eraId);
  const displayYear = value ? (era ? value.year - era.startYear + 1 : value.year) : '';
  const [yearText, setYearText] = useState(String(displayYear));
  useEffect(() => setYearText(String(displayYear)), [displayYear]);

  const commitYear = (txt: string, eId = eraId) => {
    if (txt.trim() === '' || txt === '-') {
      onChange(undefined);
      return;
    }
    const n = Number(txt);
    if (Number.isNaN(n)) return;
    const e = eras.find((x) => x.id === eId);
    const abs = e ? toAbsoluteYear(n, e.startYear) : n;
    onChange({ ...(value ?? {}), year: Math.round(abs), calendarId: calendar?.id });
  };
  const months = calendar?.months ?? [];
  const maxDays = value?.month ? months[value.month - 1]?.days ?? 31 : 31;
  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? '' : 'rounded-xl border border-line bg-surface-2/50 p-2'}`}>
      <input
        className="field w-24"
        inputMode="numeric"
        aria-label="Ano"
        placeholder="Ano"
        value={yearText}
        onChange={(e) => setYearText(e.target.value)}
        onBlur={() => commitYear(yearText)}
        onKeyDown={(e) => e.key === 'Enter' && commitYear(yearText)}
      />
      {eras.length > 0 && (
        <select
          className="field w-auto"
          aria-label="Era"
          value={eraId}
          onChange={(e) => {
            setEraId(e.target.value);
            if (yearText) commitYear(yearText, e.target.value);
          }}
        >
          <option value="">Ano absoluto</option>
          {sortedEras.map((e) => (
            <option key={e.id} value={e.id}>
              {e.abbr || e.name}
            </option>
          ))}
        </select>
      )}
      <select
        className="field w-auto"
        aria-label="Mês"
        disabled={!value}
        value={value?.month ?? ''}
        onChange={(e) => value && onChange({ ...value, month: e.target.value ? Number(e.target.value) : undefined, day: e.target.value ? value.day : undefined })}
      >
        <option value="">Mês —</option>
        {(months.length ? months : Array.from({ length: 12 }, (_, i) => ({ name: `Mês ${i + 1}`, days: 31 }))).map((m, i) => (
          <option key={i} value={i + 1}>
            {m.name}
          </option>
        ))}
      </select>
      <select className="field w-auto" aria-label="Dia" disabled={!value?.month} value={value?.day ?? ''} onChange={(e) => value && onChange({ ...value, day: e.target.value ? Number(e.target.value) : undefined })}>
        <option value="">Dia —</option>
        {Array.from({ length: maxDays }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
      <label className="inline-flex items-center gap-1.5 text-xs text-muted" title="Data aproximada">
        <input type="checkbox" disabled={!value} checked={!!value?.approx} onChange={(e) => value && onChange({ ...value, approx: e.target.checked })} />
        aprox.
      </label>
      <label className="inline-flex items-center gap-1 text-xs text-muted" title="Margem de incerteza em anos">
        ±
        <input
          className="field w-16 py-1"
          inputMode="numeric"
          disabled={!value}
          aria-label="Incerteza em anos"
          value={value?.uncertainty ?? ''}
          onChange={(e) => value && onChange({ ...value, uncertainty: e.target.value ? Math.abs(Number(e.target.value)) || undefined : undefined })}
        />
      </label>
      {value && <span className="text-xs text-accent">{formatFictDate(value, calendar)}</span>}
      {value && (
        <button type="button" className="text-xs text-faint hover:text-danger" onClick={() => onChange(undefined)}>
          limpar
        </button>
      )}
    </div>
  );
}
