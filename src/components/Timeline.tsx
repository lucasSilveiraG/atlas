import { Link } from 'react-router';
import type { FictCalendar, FictDate } from '../types';
import { dateSortKey, eraFor, formatFictDate, formatRange } from '../utils/fictDate';
import { Icon } from './ui/Icon';

export interface TimelineItem {
  id: string;
  label: string;
  start: FictDate;
  end?: FictDate;
  sub?: string;
  href?: string;
  icon?: string;
  color?: string;
  lane: string;
  importance?: number; // 0-4
}

/**
 * Linha do tempo vertical. Com mais de uma "lane" vira uma comparação de
 * cronologias paralelas (uma coluna por lane, alinhadas pela data).
 */
export function Timeline({ items, calendar, lanes }: { items: TimelineItem[]; calendar?: FictCalendar; lanes?: string[] }) {
  const sorted = [...items].sort((a, b) => dateSortKey(a.start, calendar) - dateSortKey(b.start, calendar));
  const laneList = lanes ?? [...new Set(sorted.map((i) => i.lane))];
  const multi = laneList.length > 1;
  let lastEra: string | undefined = '__none__';
  return (
    <div className="relative">
      {multi && (
        <div className="sticky top-0 z-10 mb-2 grid gap-3 bg-bg/90 py-2 backdrop-blur" style={{ gridTemplateColumns: `120px repeat(${laneList.length}, minmax(0,1fr))` }}>
          <div />
          {laneList.map((l) => (
            <div key={l} className="truncate rounded-lg bg-surface-2 px-3 py-1.5 text-center text-xs font-semibold">
              {l}
            </div>
          ))}
        </div>
      )}
      <ol className="relative space-y-2">
        {!multi && <div className="absolute top-2 bottom-2 left-[127px] w-px bg-gradient-to-b from-accent/60 via-line to-transparent" aria-hidden />}
        {sorted.map((it, i) => {
          const era = eraFor(it.start.year, calendar);
          const eraKey = era?.id;
          const showEra = calendar && calendar.eras.length > 0 && eraKey !== lastEra;
          lastEra = eraKey;
          const card = (
            <div className="surface-card lift flex animate-fade-up items-start gap-3 px-3 py-2.5" style={{ animationDelay: `${Math.min(i, 15) * 20}ms` }}>
              <Icon name={it.icon ?? 'calendar-clock'} size={16} className="mt-0.5 shrink-0" style={{ color: it.color ?? 'var(--c-accent)' }} />
              <div className="min-w-0">
                {it.href ? (
                  <Link to={it.href} className="font-medium hover:text-accent">
                    {it.label}
                  </Link>
                ) : (
                  <span className="font-medium">{it.label}</span>
                )}
                {it.sub && <div className="text-xs text-muted">{it.sub}</div>}
                {it.end && <div className="text-xs text-faint">{formatRange(it.start, it.end, calendar)}</div>}
              </div>
            </div>
          );
          return (
            <li key={it.id + it.lane}>
              {showEra && (
                <div className="my-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-line" />
                  <span className="font-display text-sm text-accent">{era ? era.name : 'Antes das eras registradas'}</span>
                  <span className="h-px flex-1 bg-line" />
                </div>
              )}
              {multi ? (
                <div className="grid items-start gap-3" style={{ gridTemplateColumns: `120px repeat(${laneList.length}, minmax(0,1fr))` }}>
                  <div className="pt-2.5 text-right text-xs text-muted">{formatFictDate(it.start, calendar)}</div>
                  {laneList.map((l) => (
                    <div key={l}>{l === it.lane ? card : null}</div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-[120px_16px_1fr] items-start gap-0">
                  <div className="pt-2.5 pr-3 text-right text-xs text-muted">{formatFictDate(it.start, calendar)}</div>
                  <div className="relative flex justify-center pt-3.5">
                    <span className="h-2.5 w-2.5 rounded-full ring-4 ring-bg" style={{ background: it.color ?? 'var(--c-accent)' }} />
                  </div>
                  <div className="pl-2">{card}</div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
