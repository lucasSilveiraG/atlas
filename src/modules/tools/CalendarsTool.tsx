import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '../../components/ui/Button';
import { AutoInput, FieldWrap } from '../../components/ui/Field';
import { Badge } from '../../components/ui/Misc';
import { useU } from '../../hooks/useUniverse';
import { createCalendar, deleteCalendar, setDefaultCalendar, updateCalendar } from '../../services/worldService';
import { askText, confirmAction, errorToast, toast } from '../../stores/uiStore';
import type { FictCalendar } from '../../types';
import { formatFictDate } from '../../utils/fictDate';
import { shortId } from '../../utils/id';

/** Editor de calendários fictícios: meses, dias, semana e eras. */
export function CalendarsTool() {
  const { universe, calendars } = useU();
  const [selId, setSelId] = useState<string>();
  const cal = calendars.find((c) => c.id === selId) ?? calendars.find((c) => c.isDefault) ?? calendars[0];
  return (
    <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
      <aside className="space-y-2">
        {calendars.map((c) => (
          <button key={c.id} onClick={() => setSelId(c.id)} className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm ${c.id === cal?.id ? 'border-accent bg-accent/10' : 'border-line hover:border-line-strong'}`}>
            <span className="flex-1 truncate">{c.name}</span>
            {c.isDefault && <Badge color="var(--c-accent)">padrão</Badge>}
          </button>
        ))}
        <Button
          size="sm"
          icon="plus"
          className="w-full"
          onClick={async () => {
            const name = await askText({ title: 'Novo calendário', label: 'Nome', placeholder: 'Calendário élfico, Calendário imperial…' });
            if (name) setSelId((await createCalendar(universe.id, name)).id);
          }}
        >
          Novo calendário
        </Button>
        <p className="px-1 text-xs text-faint">O calendário padrão é usado para exibir todas as datas do universo. Datas são guardadas como ano absoluto, então trocar o padrão não altera os dados.</p>
      </aside>
      {cal && <CalendarEditor key={cal.id} cal={cal} />}
    </div>
  );
}

function CalendarEditor({ cal }: { cal: FictCalendar }) {
  const { universe } = useU();
  const up = (patch: Partial<FictCalendar>) => updateCalendar(cal.id, patch).catch(errorToast);
  const yearDays = cal.months.reduce((n, m) => n + m.days, 0);
  const sample = { year: 345, month: Math.min(3, cal.months.length) || undefined, day: 12 };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <FieldWrap label="Nome do calendário">
            <AutoInput value={cal.name} onCommit={(v) => v.trim() && up({ name: v.trim() })} />
          </FieldWrap>
        </div>
        {!cal.isDefault && (
          <Button icon="check" onClick={() => setDefaultCalendar(universe.id, cal.id).then(() => toast('Calendário padrão alterado.'))}>
            Tornar padrão
          </Button>
        )}
        <Button
          variant="danger"
          icon="trash"
          onClick={async () => {
            if (await confirmAction({ title: `Excluir "${cal.name}"?`, message: 'As datas dos registros não são apagadas (são guardadas como ano absoluto), mas passarão a ser exibidas com o calendário padrão.', danger: true, confirmLabel: 'Excluir' }))
              deleteCalendar(cal.id).catch(errorToast);
          }}
        >
          Excluir
        </Button>
      </div>
      <div className="rounded-xl border border-accent/25 bg-accent/5 px-4 py-3 text-sm">
        Exemplo de data: <strong className="text-accent">{formatFictDate(sample, cal)}</strong> · Ano com {yearDays} dias em {cal.months.length} meses
      </div>

      <section className="surface-card p-4">
        <div className="mb-3 flex items-center">
          <h3 className="font-medium">Meses</h3>
          <Button size="sm" icon="plus" className="ml-auto" onClick={() => up({ months: [...cal.months, { name: `Mês ${cal.months.length + 1}`, days: 30 }] })}>
            Mês
          </Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {cal.months.map((m, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-6 text-right text-xs text-faint">{i + 1}</span>
              <AutoInput value={m.name} onCommit={(v) => up({ months: cal.months.map((x, k) => (k === i ? { ...x, name: v } : x)) })} aria-label={`Nome do mês ${i + 1}`} />
              <input
                type="number"
                min={1}
                className="field w-20"
                value={m.days}
                aria-label="Dias"
                onChange={(e) => up({ months: cal.months.map((x, k) => (k === i ? { ...x, days: Math.max(1, Number(e.target.value) || 1) } : x)) })}
              />
              <IconButton label="Remover mês" disabled={cal.months.length <= 1} onClick={() => up({ months: cal.months.filter((_, k) => k !== i) })}>
                <Trash2 size={14} />
              </IconButton>
            </div>
          ))}
        </div>
      </section>

      <section className="surface-card p-4">
        <h3 className="mb-2 font-medium">Dias da semana</h3>
        <AutoInput value={cal.weekdays.join(', ')} onCommit={(v) => up({ weekdays: v.split(',').map((s) => s.trim()).filter(Boolean) })} placeholder="Separados por vírgula" />
      </section>

      <section className="surface-card p-4">
        <div className="mb-1 flex items-center">
          <h3 className="font-medium">Eras e épocas</h3>
          <Button size="sm" icon="plus" className="ml-auto" onClick={() => up({ eras: [...cal.eras, { id: shortId(), name: 'Nova era', abbr: 'N.E.', startYear: (cal.eras.at(-1)?.startYear ?? 0) + 100 }] })}>
            Era
          </Button>
        </div>
        <p className="mb-3 text-xs text-faint">Cada era começa em um ano absoluto; os anos dentro dela são contados a partir de 1. Anos antes da primeira era são exibidos como “N antes de …”.</p>
        {cal.eras.length === 0 ? (
          <p className="text-sm text-muted">Sem eras: as datas são exibidas como “ano N”.</p>
        ) : (
          <div className="space-y-2">
            {[...cal.eras]
              .sort((a, b) => a.startYear - b.startYear)
              .map((e) => (
                <div key={e.id} className="grid grid-cols-[1fr_100px_120px_auto] items-center gap-2">
                  <AutoInput value={e.name} onCommit={(v) => up({ eras: cal.eras.map((x) => (x.id === e.id ? { ...x, name: v } : x)) })} aria-label="Nome da era" />
                  <AutoInput value={e.abbr} onCommit={(v) => up({ eras: cal.eras.map((x) => (x.id === e.id ? { ...x, abbr: v } : x)) })} aria-label="Abreviação" placeholder="Sigla" />
                  <input
                    type="number"
                    className="field"
                    aria-label="Ano absoluto de início"
                    title="Ano absoluto de início"
                    value={e.startYear}
                    onChange={(ev) => up({ eras: cal.eras.map((x) => (x.id === e.id ? { ...x, startYear: Number(ev.target.value) || 0 } : x)) })}
                  />
                  <IconButton label="Remover era" onClick={() => up({ eras: cal.eras.filter((x) => x.id !== e.id) })}>
                    <Trash2 size={14} />
                  </IconButton>
                </div>
              ))}
          </div>
        )}
      </section>
      <FieldWrap label="Notas">
        <AutoInput multiline value={cal.notes} onCommit={(v) => up({ notes: v })} placeholder="Feriados, ciclos lunares, regras de anos bissextos…" />
      </FieldWrap>
    </div>
  );
}
