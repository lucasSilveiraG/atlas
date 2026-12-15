import type { FictCalendar, FictDate } from '../types';

/**
 * Modelo de datas fictícias.
 * Uma data é armazenada como ano absoluto (+ mês/dia opcionais). Calendários
 * definem meses e eras; a exibição converte o ano absoluto para "ano N da era X".
 * O modelo é extensível: novos campos (hora, ciclo lunar) podem ser adicionados
 * sem quebrar comparações, que usam apenas ano/mês/dia.
 */

/** Valor numérico ordenável de uma data. Mês/dia ausentes contam como início do período. */
export function dateSortKey(d: FictDate | undefined, cal?: FictCalendar): number {
  if (!d) return Number.NaN;
  const months = cal?.months.length || 12;
  const days = cal ? Math.max(1, ...cal.months.map((m) => m.days)) : 31;
  return d.year * months * days + ((d.month ?? 1) - 1) * days + ((d.day ?? 1) - 1);
}

/** Compara duas datas. Retorna negativo se a < b. */
export function compareDates(a: FictDate, b: FictDate, cal?: FictCalendar): number {
  return dateSortKey(a, cal) - dateSortKey(b, cal);
}

/**
 * Verdadeiro se `a` é inequivocamente anterior a `b`, considerando margens de incerteza.
 * Usado pela central de consistência para evitar alarmes falsos com datas aproximadas.
 */
export function definitelyBefore(a: FictDate, b: FictDate): boolean {
  const ua = a.uncertainty ?? (a.approx ? 1 : 0);
  const ub = b.uncertainty ?? (b.approx ? 1 : 0);
  if (a.year + ua < b.year - ub) return true;
  if (ua || ub) return false;
  if (a.year !== b.year) return a.year < b.year;
  if (a.month && b.month && a.month !== b.month) return a.month < b.month;
  if (a.month && b.month && a.day && b.day) return a.day < b.day;
  return false;
}

export function eraFor(year: number, cal?: FictCalendar) {
  if (!cal || cal.eras.length === 0) return null;
  const sorted = [...cal.eras].sort((x, y) => x.startYear - y.startYear);
  let era = null as (typeof sorted)[number] | null;
  for (const e of sorted) if (year >= e.startYear) era = e;
  return era;
}

/** Formata uma data para exibição, ex.: "c. 12 de Brumar, 345 E.D." */
export function formatFictDate(d: FictDate | undefined, cal?: FictCalendar): string {
  if (!d || d.year === undefined || d.year === null || Number.isNaN(d.year)) return '';
  const era = eraFor(d.year, cal);
  let yearText: string;
  if (era) {
    yearText = `${d.year - era.startYear + 1} ${era.abbr}`;
  } else if (cal && cal.eras.length > 0) {
    // antes da primeira era
    const first = [...cal.eras].sort((x, y) => x.startYear - y.startYear)[0];
    yearText = `${first.startYear - d.year} antes de ${first.abbr}`;
  } else {
    yearText = d.year < 0 ? `${Math.abs(d.year)} a.C.` : `ano ${d.year}`;
  }
  let out = yearText;
  if (d.month) {
    const monthName = cal?.months[d.month - 1]?.name ?? `mês ${d.month}`;
    out = d.day ? `${d.day} de ${monthName}, ${yearText}` : `${monthName}, ${yearText}`;
  }
  if (d.approx) out = `c. ${out}`;
  if (d.uncertainty) out += ` (±${d.uncertainty})`;
  return out;
}

export function formatRange(start?: FictDate, end?: FictDate, cal?: FictCalendar): string {
  const s = formatFictDate(start, cal);
  const e = formatFictDate(end, cal);
  if (s && e) return `${s} — ${e}`;
  return s || e;
}

/** Converte "ano da era" em ano absoluto. */
export function toAbsoluteYear(eraYear: number, eraStart: number): number {
  return eraStart + eraYear - 1;
}

export function isValidDate(d: unknown): d is FictDate {
  return !!d && typeof d === 'object' && typeof (d as FictDate).year === 'number' && !Number.isNaN((d as FictDate).year);
}
