import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, Eye, EyeOff, Lock, Plus, Trash2, Unlock } from 'lucide-react';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Link, useNavigate } from 'react-router';
import { RecordPicker } from '../../components/RecordPicker';
import { Button, IconButton } from '../../components/ui/Button';
import { FictDateInput, FieldWrap, Switch } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Tabs } from '../../components/ui/Misc';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { MAP_KINDS } from '../registry/labels';
import { downloadBlob } from '../../services/exportService';
import { addMedia } from '../../services/mediaService';
import { deleteMap, duplicateMap } from '../../services/worldService';
import { confirmAction, errorToast, toast } from '../../stores/uiStore';
import type { MapElement, MapKind, WorldMap } from '../../types';
import { shortId } from '../../utils/id';
import { slugify } from '../../utils/text';
import { MAP_SYMBOLS, StaticMap } from './mapRender';

interface Props {
  doc: WorldMap;
  change: (fn: (m: WorldMap) => WorldMap, record?: boolean) => void;
  selected: MapElement | null;
  setSelected: (id: string | null) => void;
  activeLayer?: string;
  setActiveLayer: (id: string) => void;
  updateEl: (id: string, patch: Partial<MapElement>, record?: boolean) => void;
  deleteEl: (id: string) => void;
  baseUrl?: string;
}

const KIND_NAMES: Record<MapElement['kind'], string> = { marker: 'Marcador', symbol: 'Símbolo', text: 'Texto', line: 'Linha', area: 'Área' };

export function MapSidePanel(p: Props) {
  const [tab, setTab] = useState<'element' | 'layers' | 'map'>('map');
  const current = p.selected ? 'element' : tab === 'element' ? 'map' : tab;
  return (
    <aside className="flex max-h-[45vh] w-full shrink-0 flex-col border-t border-line bg-surface md:max-h-none md:w-80 md:border-t-0 md:border-l">
      <Tabs
        value={current}
        onChange={(t) => {
          if (t !== 'element') p.setSelected(null);
          setTab(t);
        }}
        tabs={[
          ...(p.selected ? [{ id: 'element' as const, label: KIND_NAMES[p.selected.kind] }] : []),
          { id: 'layers' as const, label: 'Camadas', count: p.doc.layers.length },
          { id: 'map' as const, label: 'Mapa' },
        ]}
      />
      <div className="scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {current === 'element' && p.selected && <ElementPanel {...p} el={p.selected} />}
        {current === 'layers' && <LayersPanel {...p} />}
        {current === 'map' && <MapSettings {...p} />}
      </div>
    </aside>
  );
}

function ElementPanel({ doc, el, updateEl, deleteEl, change, setSelected }: Props & { el: MapElement }) {
  const { universe } = useU();
  const navigate = useNavigate();
  const [picking, setPicking] = useState(false);
  const linked = useLiveQuery(() => (el.recordId ? db.records.get(el.recordId) : undefined), [el.recordId]);
  const up = (patch: Partial<MapElement>) => updateEl(el.id, patch);
  return (
    <>
      <FieldWrap label="Rótulo">
        <input className="field" value={el.label} onChange={(e) => updateEl(el.id, { label: e.target.value }, false)} onFocus={() => change((m) => ({ ...m }))} placeholder="Nome exibido no mapa" />
      </FieldWrap>
      <FieldWrap label="Ficha vinculada" help="Vincule a um registro: no modo Navegar (H) ou com Ctrl+clique, o elemento abre a ficha.">
        {linked ? (
          <div className="flex items-center gap-2">
            <Link to={`/u/${universe.id}/r/${linked.id}`} className="flex-1 truncate text-sm text-accent hover:underline">
              {linked.name}
            </Link>
            <Button size="sm" variant="ghost" onClick={() => up({ recordId: undefined })}>
              Desvincular
            </Button>
          </div>
        ) : (
          <Button size="sm" icon="link" onClick={() => setPicking(true)}>
            Vincular registro
          </Button>
        )}
        {linked && (
          <Button size="sm" className="mt-2 w-full" icon="arrow-right" onClick={() => navigate(`/u/${universe.id}/r/${linked.id}`)}>
            Abrir ficha
          </Button>
        )}
      </FieldWrap>
      <div className="grid grid-cols-2 gap-3">
        <FieldWrap label={el.kind === 'area' ? 'Contorno' : 'Cor'}>
          <input type="color" className="h-9 w-full rounded-lg border border-line bg-transparent" value={el.color} onChange={(e) => up({ color: e.target.value })} />
        </FieldWrap>
        {el.kind === 'area' && (
          <FieldWrap label="Preenchimento">
            <input type="color" className="h-9 w-full rounded-lg border border-line bg-transparent" value={el.fill ?? el.color} onChange={(e) => up({ fill: e.target.value })} />
          </FieldWrap>
        )}
        {(el.kind === 'line' || el.kind === 'area') && (
          <FieldWrap label="Espessura">
            <input type="range" min={1} max={14} value={el.strokeWidth ?? 2} onChange={(e) => up({ strokeWidth: Number(e.target.value) })} className="w-full accent-[var(--c-accent)]" />
          </FieldWrap>
        )}
        {(el.kind === 'text' || el.kind === 'symbol' || el.kind === 'area' || el.kind === 'line') && (
          <FieldWrap label="Tamanho do texto">
            <input type="range" min={10} max={80} value={el.fontSize ?? (el.kind === 'text' ? 30 : 22)} onChange={(e) => up({ fontSize: Number(e.target.value) })} className="w-full accent-[var(--c-accent)]" />
          </FieldWrap>
        )}
      </div>
      {(el.kind === 'line' || el.kind === 'area') && (
        <div className="flex flex-wrap gap-4">
          <Switch checked={!!el.smooth} onChange={(v) => up({ smooth: v })} label="Suavizar" />
          <Switch checked={!!el.dashed} onChange={(v) => up({ dashed: v })} label="Tracejado" />
        </div>
      )}
      {(el.kind === 'symbol' || el.kind === 'marker') && (
        <FieldWrap label="Ícone">
          <div className="grid grid-cols-6 gap-1">
            {MAP_SYMBOLS.map((s) => (
              <IconButton key={s.id} label={s.label} active={el.icon === s.id} onClick={() => up({ icon: s.id })}>
                <Icon name={s.id} size={16} />
              </IconButton>
            ))}
          </div>
        </FieldWrap>
      )}
      <FieldWrap label="Camada">
        <select className="field" value={el.layerId} onChange={(e) => up({ layerId: e.target.value })}>
          {doc.layers.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </FieldWrap>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          icon="copy"
          onClick={() => {
            const copy = { ...el, id: shortId(), points: el.points.map(([x, y]) => [x + 30, y + 30] as [number, number]) };
            change((m) => ({ ...m, elements: [...m.elements, copy] }));
            setSelected(copy.id);
          }}
        >
          Duplicar
        </Button>
        <Button size="sm" onClick={() => change((m) => ({ ...m, elements: [...m.elements.filter((x) => x.id !== el.id), el] }))}>
          Trazer à frente
        </Button>
        <Button size="sm" onClick={() => change((m) => ({ ...m, elements: [el, ...m.elements.filter((x) => x.id !== el.id)] }))}>
          Enviar para trás
        </Button>
        <Button size="sm" variant="danger" icon="trash" onClick={() => deleteEl(el.id)}>
          Excluir
        </Button>
      </div>
      <RecordPicker
        open={picking}
        onClose={() => setPicking(false)}
        title="Vincular à ficha"
        preferTypeIds={['settlement', 'country', 'region', 'landmark', 'place', 'continent', 'ocean', 'biome', 'event']}
        onPick={(r) => {
          up({ recordId: r.id, label: el.label || r.name });
          setPicking(false);
        }}
      />
    </>
  );
}

function LayersPanel({ doc, change, activeLayer, setActiveLayer }: Props) {
  const move = (i: number, d: number) =>
    change((m) => {
      const layers = [...m.layers];
      const j = i + d;
      if (j < 0 || j >= layers.length) return m;
      [layers[i], layers[j]] = [layers[j], layers[i]];
      return { ...m, layers };
    });
  const upLayer = (id: string, patch: Partial<WorldMap['layers'][number]>) => change((m) => ({ ...m, layers: m.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  return (
    <>
      <p className="text-xs text-faint">Camadas de cima são desenhadas por último (ficam à frente). Novos elementos vão para a camada ativa.</p>
      <ul className="space-y-1.5">
        {[...doc.layers].map((l, i) => ({ l, i })).reverse().map(({ l, i }) => {
          const count = doc.elements.filter((e) => e.layerId === l.id).length;
          return (
            <li key={l.id} className={`flex items-center gap-1 rounded-xl border px-2 py-1.5 ${activeLayer === l.id ? 'border-accent bg-accent/10' : 'border-line'}`}>
              <input className="min-w-0 flex-1 bg-transparent px-1 text-sm outline-none" value={l.name} onChange={(e) => upLayer(l.id, { name: e.target.value })} onFocus={() => setActiveLayer(l.id)} aria-label="Nome da camada" />
              <span className="text-[10px] text-faint">{count}</span>
              <IconButton label={l.visible ? 'Ocultar' : 'Mostrar'} className="h-7 w-7" onClick={() => upLayer(l.id, { visible: !l.visible })}>
                {l.visible ? <Eye size={14} /> : <EyeOff size={14} />}
              </IconButton>
              <IconButton label={l.locked ? 'Desbloquear' : 'Bloquear'} className="h-7 w-7" onClick={() => upLayer(l.id, { locked: !l.locked })}>
                {l.locked ? <Lock size={14} /> : <Unlock size={14} />}
              </IconButton>
              <IconButton label="Subir" className="h-7 w-7" onClick={() => move(i, 1)}>
                <ArrowUp size={14} />
              </IconButton>
              <IconButton label="Descer" className="h-7 w-7" onClick={() => move(i, -1)}>
                <ArrowDown size={14} />
              </IconButton>
              <IconButton
                label="Excluir camada"
                className="h-7 w-7"
                disabled={doc.layers.length <= 1}
                onClick={async () => {
                  if (count && !(await confirmAction({ title: `Excluir a camada "${l.name}"?`, message: `Os ${count} elementos desta camada também serão excluídos (é possível desfazer com Ctrl+Z).`, danger: true, confirmLabel: 'Excluir' }))) return;
                  change((m) => ({ ...m, layers: m.layers.filter((x) => x.id !== l.id), elements: m.elements.filter((e) => e.layerId !== l.id) }));
                  if (activeLayer === l.id) setActiveLayer(doc.layers.find((x) => x.id !== l.id)!.id);
                }}
              >
                <Trash2 size={14} />
              </IconButton>
            </li>
          );
        })}
      </ul>
      <Button
        size="sm"
        className="w-full"
        onClick={() => {
          const id = shortId();
          change((m) => ({ ...m, layers: [...m.layers, { id, name: `Camada ${m.layers.length + 1}`, visible: true, locked: false }] }));
          setActiveLayer(id);
        }}
      >
        <Plus size={15} /> Nova camada
      </Button>
    </>
  );
}

function MapSettings({ doc, change, baseUrl }: Props) {
  const { universe, calendar } = useU();
  const navigate = useNavigate();
  const [picking, setPicking] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const subject = useLiveQuery(() => (doc.subjectRecordId ? db.records.get(doc.subjectRecordId) : undefined), [doc.subjectRecordId]);
  const up = (patch: Partial<WorldMap>) => change((m) => ({ ...m, ...patch }));

  const exportSvgString = async () => {
    let dataUrl: string | undefined;
    if (doc.baseMediaId) {
      const m = await db.media.get(doc.baseMediaId);
      if (m) dataUrl = await new Promise<string>((res) => {
        const fr = new FileReader();
        fr.onload = () => res(fr.result as string);
        fr.readAsDataURL(m.blob);
      });
    }
    // Renderiza o mapa fora da tela e lê o SVG resultante
    const host = document.createElement('div');
    const root = createRoot(host);
    flushSync(() => root.render(<StaticMap map={doc} baseUrl={dataUrl} />));
    const svg = host.querySelector('svg');
    if (!svg) throw new Error('Não foi possível gerar o SVG do mapa.');
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('width', String(doc.width));
    svg.setAttribute('height', String(doc.height));
    const markup = svg.outerHTML;
    root.unmount();
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + markup;
  };
  const exportSvg = async () => downloadBlob(new Blob([await exportSvgString()], { type: 'image/svg+xml' }), `${slugify(doc.name)}.svg`);
  const exportPng = async () => {
    try {
      const svg = await exportSvgString();
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error('Falha ao rasterizar o mapa.'));
        img.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = doc.width;
      canvas.height = doc.height;
      canvas.getContext('2d')!.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => b && downloadBlob(b, `${slugify(doc.name)}.png`), 'image/png');
    } catch (e) {
      errorToast(e);
    }
  };

  return (
    <>
      <FieldWrap label="Nome">
        <input className="field" value={doc.name} onChange={(e) => change((m) => ({ ...m, name: e.target.value }), false)} />
      </FieldWrap>
      <div className="grid grid-cols-2 gap-3">
        <FieldWrap label="Tipo">
          <select className="field" value={doc.kind} onChange={(e) => up({ kind: e.target.value as MapKind })}>
            {Object.entries(MAP_KINDS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </FieldWrap>
        <FieldWrap label="Fundo">
          <input type="color" className="h-9 w-full rounded-lg border border-line bg-transparent" value={doc.background} onChange={(e) => up({ background: e.target.value })} />
        </FieldWrap>
        <FieldWrap label="Largura">
          <input type="number" className="field" min={200} max={8000} value={doc.width} onChange={(e) => up({ width: Math.min(8000, Math.max(200, Number(e.target.value) || 200)) })} />
        </FieldWrap>
        <FieldWrap label="Altura">
          <input type="number" className="field" min={200} max={8000} value={doc.height} onChange={(e) => up({ height: Math.min(8000, Math.max(200, Number(e.target.value) || 200)) })} />
        </FieldWrap>
      </div>
      <FieldWrap label="Descrição">
        <textarea className="field min-h-16" value={doc.description} onChange={(e) => change((m) => ({ ...m, description: e.target.value }), false)} />
      </FieldWrap>
      <FieldWrap label="Momento histórico" help="Associe o mapa a uma data para representar fronteiras e territórios de uma época. Crie cópias do mapa para outras épocas.">
        <FictDateInput value={doc.date} onChange={(date) => up({ date })} calendar={calendar} />
      </FieldWrap>
      <FieldWrap label="Representa">
        <div className="flex items-center gap-2">
          {subject ? (
            <Link to={`/u/${universe.id}/r/${subject.id}`} className="flex-1 truncate text-sm text-accent hover:underline">
              {subject.name}
            </Link>
          ) : (
            <span className="flex-1 text-sm text-faint">Nenhum registro</span>
          )}
          <Button size="sm" variant="ghost" onClick={() => setPicking(true)}>
            {subject ? 'Trocar' : 'Escolher'}
          </Button>
        </div>
      </FieldWrap>
      <FieldWrap label="Imagem base">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" icon="upload" onClick={() => fileRef.current?.click()}>
            {baseUrl ? 'Trocar' : 'Importar imagem'}
          </Button>
          {baseUrl && (
            <Button size="sm" variant="ghost" onClick={() => up({ baseMediaId: undefined })}>
              Remover
            </Button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const m = await addMedia(universe.id, f, { folder: 'Mapas' });
                up({ baseMediaId: m.id });
              } catch (err) {
                errorToast(err);
              }
            }}
          />
        </div>
      </FieldWrap>
      <Switch checked={doc.showLegend} onChange={(v) => up({ showLegend: v })} label="Mostrar legenda automática" />
      <div className="space-y-2 border-t border-line pt-4">
        <div className="text-xs font-semibold tracking-wide text-muted uppercase">Exportar</div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" icon="download" onClick={exportPng}>
            PNG
          </Button>
          <Button size="sm" icon="download" onClick={exportSvg}>
            SVG
          </Button>
        </div>
        <p className="text-[11px] text-faint">O SVG usa fontes do sistema caso as fontes do ATLAS não estejam instaladas.</p>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <Button
          size="sm"
          icon="copy"
          onClick={async () => {
            const m = await duplicateMap(doc.id);
            toast('Mapa duplicado — útil para representar outra época.');
            navigate(`/u/${universe.id}/maps/${m.id}`);
          }}
        >
          Duplicar mapa
        </Button>
        <Button
          size="sm"
          variant="danger"
          icon="trash"
          onClick={async () => {
            if (!(await confirmAction({ title: `Excluir "${doc.name}"?`, message: 'O mapa e todos os seus elementos serão excluídos. A imagem base continua na biblioteca de mídia.', danger: true, confirmLabel: 'Excluir mapa' }))) return;
            await deleteMap(doc.id);
            navigate(`/u/${universe.id}/m/geography/maps`);
          }}
        >
          Excluir mapa
        </Button>
      </div>
      <RecordPicker
        open={picking}
        onClose={() => setPicking(false)}
        preferTypeIds={['planet', 'continent', 'country', 'region', 'settlement', 'moon']}
        onPick={(r) => {
          up({ subjectRecordId: r.id });
          setPicking(false);
        }}
      />
    </>
  );
}
