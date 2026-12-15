import { ArrowLeft, Hand, Maximize, MousePointer2, Pentagon, Redo2, Spline, Type, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button, IconButton } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { EmptyState, SaveIndicator, Spinner, useMediaUrl } from '../../components/ui/Misc';
import { useU } from '../../hooks/useUniverse';
import type { MapElement, MapElementKind } from '../../types';
import { shortId } from '../../utils/id';
import { MapElementShape, MapLegend } from './mapRender';
import { MapSidePanel } from './MapPanels';
import { useMapDoc } from './useMapDoc';

export type Tool = 'select' | 'hand' | 'marker' | 'symbol' | 'text' | 'line' | 'area';

const TOOLS: { id: Tool; label: string; key: string; icon: React.ReactNode }[] = [
  { id: 'select', label: 'Selecionar e mover (V)', key: 'v', icon: <MousePointer2 size={18} /> },
  { id: 'hand', label: 'Navegar — clique em marcadores abre fichas (H)', key: 'h', icon: <Hand size={18} /> },
  { id: 'marker', label: 'Marcador (M)', key: 'm', icon: <Icon name="map-pin" size={18} /> },
  { id: 'symbol', label: 'Símbolo (S)', key: 's', icon: <Icon name="castle" size={18} /> },
  { id: 'text', label: 'Texto (T)', key: 't', icon: <Type size={18} /> },
  { id: 'line', label: 'Linha / rio / rota (L) — clique para pontos, duplo clique para terminar', key: 'l', icon: <Spline size={18} /> },
  { id: 'area', label: 'Área / região (A) — clique para pontos, duplo clique para fechar', key: 'a', icon: <Pentagon size={18} /> },
];

export function MapEditorPage() {
  const { mid } = useParams();
  const { universe } = useU();
  const { doc, change, checkpoint, undo, redo, canUndo, canRedo } = useMapDoc(mid!);
  if (doc === undefined) return <Spinner label="Abrindo mapa…" />;
  if (doc === null)
    return (
      <div className="p-8">
        <EmptyState icon="map" title="Mapa não encontrado">
          <Link to={`/u/${universe.id}/m/geography/maps`} className="text-accent underline">
            Voltar aos mapas
          </Link>
        </EmptyState>
      </div>
    );
  return <Editor doc={doc} change={change} checkpoint={checkpoint} undo={undo} redo={redo} canUndo={canUndo} canRedo={canRedo} />;
}

type EditorProps = Omit<ReturnType<typeof useMapDoc>, 'doc'> & { doc: NonNullable<ReturnType<typeof useMapDoc>['doc']> };

function Editor({ doc, change, checkpoint, undo, redo, canUndo, canRedo }: EditorProps) {
  const { universe } = useU();
  const navigate = useNavigate();
  const [tool, setTool] = useState<Tool>('select');
  const [selected, setSelected] = useState<string | null>(null);
  const [activeLayer, setActiveLayer] = useState(doc.layers[doc.layers.length - 1]?.id);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [drawing, setDrawing] = useState<[number, number][] | null>(null);
  const [cursor, setCursor] = useState<[number, number] | null>(null);
  const [symbol, setSymbol] = useState('castle');
  const [color, setColor] = useState('#7a3b2e');
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ mode: 'pan' | 'move' | 'vertex'; sx: number; sy: number; vx: number; vy: number; id?: string; idx?: number; orig?: [number, number][]; moved?: boolean } | null>(null);
  const baseUrl = useMediaUrl(doc.baseMediaId);

  const layerOf = useCallback((el: MapElement) => doc.layers.find((l) => l.id === el.layerId), [doc.layers]);
  const visibleLayers = new Set(doc.layers.filter((l) => l.visible).map((l) => l.id));
  const order = new Map(doc.layers.map((l, i) => [l.id, i]));
  const elements = doc.elements.filter((e) => visibleLayers.has(e.layerId)).sort((a, b) => (order.get(a.layerId) ?? 0) - (order.get(b.layerId) ?? 0));
  const sel = doc.elements.find((e) => e.id === selected);

  // Enquadra o mapa ao abrir
  const fit = useCallback(() => {
    const el = svgRef.current;
    if (!el) return;
    const k = Math.min(el.clientWidth / doc.width, el.clientHeight / doc.height) * 0.95;
    setView({ k, x: (el.clientWidth - doc.width * k) / 2, y: (el.clientHeight - doc.height * k) / 2 });
  }, [doc.width, doc.height]);
  useEffect(() => {
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toMap = (cx: number, cy: number): [number, number] => {
    const r = svgRef.current!.getBoundingClientRect();
    return [Math.round((cx - r.left - view.x) / view.k), Math.round((cy - r.top - view.y) / view.k)];
  };

  const addElement = (kind: MapElementKind, points: [number, number][]) => {
    const layer = doc.layers.find((l) => l.id === activeLayer && !l.locked) ?? doc.layers.find((l) => !l.locked);
    if (!layer) return;
    const el: MapElement = {
      id: shortId(),
      layerId: layer.id,
      kind,
      points,
      label: kind === 'text' ? 'Nome do lugar' : '',
      color: kind === 'area' ? '#7a5a2e' : kind === 'line' ? '#2f6f8f' : color,
      fill: kind === 'area' ? '#c9b27a' : undefined,
      strokeWidth: kind === 'line' ? 4 : 2,
      icon: kind === 'symbol' ? symbol : kind === 'marker' ? 'map-pin' : undefined,
      smooth: kind === 'line' || kind === 'area',
      fontSize: kind === 'text' ? 30 : kind === 'symbol' ? 30 : undefined,
    };
    change((m) => ({ ...m, elements: [...m.elements, el] }));
    setSelected(el.id);
  };

  const finishDrawing = () => {
    if (!drawing) return;
    const pts = drawing.filter((p, i) => i === 0 || p[0] !== drawing[i - 1][0] || p[1] !== drawing[i - 1][1]);
    if ((tool === 'line' && pts.length >= 2) || (tool === 'area' && pts.length >= 3)) addElement(tool, pts);
    setDrawing(null);
    setTool('select');
  };

  const updateEl = (id: string, patch: Partial<MapElement>, record = true) => change((m) => ({ ...m, elements: m.elements.map((e) => (e.id === id ? { ...e, ...patch } : e)) }), record);
  const deleteEl = (id: string) => {
    change((m) => ({ ...m, elements: m.elements.filter((e) => e.id !== id) }));
    setSelected(null);
  };

  // Atalhos
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select');
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y' && !typing) {
        e.preventDefault();
        redo();
        return;
      }
      if (typing) return;
      if (e.key === 'Escape') {
        setDrawing(null);
        setSelected(null);
      } else if (e.key === 'Enter' && drawing) finishDrawing();
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
        e.preventDefault();
        deleteEl(selected);
      } else if (!mod) {
        const t = TOOLS.find((x) => x.key === e.key.toLowerCase());
        if (t) {
          setTool(t.id);
          setDrawing(null);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Zoom com a roda
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      setView((v) => {
        const k = Math.min(8, Math.max(0.05, v.k * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
        return { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const onBgDown = (e: React.PointerEvent) => {
    const p = toMap(e.clientX, e.clientY);
    if (tool === 'marker' || tool === 'symbol' || tool === 'text') {
      addElement(tool, [p]);
      setTool('select');
      return;
    }
    if (tool === 'line' || tool === 'area') {
      setDrawing((d) => [...(d ?? []), p]);
      return;
    }
    if (tool === 'select') setSelected(null);
    drag.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const onElDown = (e: React.PointerEvent, el: MapElement) => {
    if (tool === 'line' || tool === 'area') return; // desenhando: deixa o clique adicionar ponto
    e.stopPropagation();
    if ((tool === 'hand' || e.ctrlKey || e.metaKey) && el.recordId) {
      navigate(`/u/${universe.id}/r/${el.recordId}`);
      return;
    }
    if (tool === 'hand') {
      drag.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y };
      svgRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    if (tool !== 'select') setTool('select');
    setSelected(el.id);
    if (layerOf(el)?.locked) return;
    drag.current = { mode: 'move', sx: e.clientX, sy: e.clientY, vx: 0, vy: 0, id: el.id, orig: el.points.map((p) => [...p] as [number, number]) };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const onVertexDown = (e: React.PointerEvent, el: MapElement, idx: number) => {
    e.stopPropagation();
    drag.current = { mode: 'vertex', sx: e.clientX, sy: e.clientY, vx: 0, vy: 0, id: el.id, idx, orig: el.points.map((p) => [...p] as [number, number]) };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const onMove = (e: React.PointerEvent) => {
    if (drawing) setCursor(toMap(e.clientX, e.clientY));
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.sx) / view.k;
    const dy = (e.clientY - d.sy) / view.k;
    if (d.mode === 'pan') {
      setView((v) => ({ ...v, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy }));
      return;
    }
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 1) {
      d.moved = true;
      checkpoint();
    }
    if (!d.moved || !d.id || !d.orig) return;
    if (d.mode === 'move') updateEl(d.id, { points: d.orig.map(([x, y]) => [Math.round(x + dx), Math.round(y + dy)]) }, false);
    else if (d.mode === 'vertex' && d.idx !== undefined) updateEl(d.id, { points: d.orig.map((p, i) => (i === d.idx ? [Math.round(p[0] + dx), Math.round(p[1] + dy)] : p)) }, false);
  };

  const zoomBy = (f: number) => {
    const el = svgRef.current!;
    const mx = el.clientWidth / 2;
    const my = el.clientHeight / 2;
    setView((v) => {
      const k = Math.min(8, Math.max(0.05, v.k * f));
      return { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k };
    });
  };

  const cursorClass = tool === 'hand' ? 'cursor-grab' : tool === 'select' ? 'cursor-default' : 'cursor-crosshair';

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col">
      {/* Barra superior */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface/60 px-3 py-2">
        <IconButton label="Voltar aos mapas" onClick={() => navigate(`/u/${universe.id}/m/geography/maps`)}>
          <ArrowLeft size={18} />
        </IconButton>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display font-semibold">{doc.name}</div>
          <div className="text-[11px] text-faint">{doc.width}×{doc.height} · {doc.elements.length} elementos</div>
        </div>
        <SaveIndicator />
        <IconButton label="Desfazer (Ctrl+Z)" disabled={!canUndo} onClick={undo}>
          <Undo2 size={17} />
        </IconButton>
        <IconButton label="Refazer (Ctrl+Y)" disabled={!canRedo} onClick={redo}>
          <Redo2 size={17} />
        </IconButton>
        <span className="mx-1 h-6 w-px bg-line" />
        <IconButton label="Afastar" onClick={() => zoomBy(1 / 1.25)}>
          <ZoomOut size={17} />
        </IconButton>
        <span className="w-12 text-center text-xs text-muted tabular-nums">{Math.round(view.k * 100)}%</span>
        <IconButton label="Aproximar" onClick={() => zoomBy(1.25)}>
          <ZoomIn size={17} />
        </IconButton>
        <IconButton label="Enquadrar mapa" onClick={fit}>
          <Maximize size={17} />
        </IconButton>
      </div>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Ferramentas */}
        <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-surface/40 p-1.5 md:flex-col md:border-r md:border-b-0" role="toolbar" aria-label="Ferramentas do mapa">
          {TOOLS.map((t) => (
            <IconButton
              key={t.id}
              label={t.label}
              active={tool === t.id}
              onClick={() => {
                setTool(t.id);
                setDrawing(null);
              }}
            >
              {t.icon}
            </IconButton>
          ))}
          <span className="mx-1 w-px bg-line md:mx-0 md:my-1 md:h-px md:w-auto" />
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} title="Cor de novos marcadores e símbolos" aria-label="Cor de novos marcadores" className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-line bg-transparent p-1" />
        </div>

        {/* Tela */}
        <div className="relative min-h-[50vh] min-w-0 flex-1 bg-[repeating-conic-gradient(var(--c-surface-2)_0_25%,var(--c-surface)_0_50%)] bg-[length:24px_24px]">
          <svg
            ref={svgRef}
            className={`h-full w-full touch-none select-none ${cursorClass}`}
            onPointerDown={onBgDown}
            onPointerMove={onMove}
            onPointerUp={() => (drag.current = null)}
            onDoubleClick={() => drawing && finishDrawing()}
            role="application"
            aria-label={`Editor do mapa ${doc.name}`}
          >
            <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
              <rect width={doc.width} height={doc.height} fill={doc.background} style={{ filter: 'drop-shadow(0 10px 30px rgba(0,0,0,.35))' }} />
              {baseUrl && <image href={baseUrl} width={doc.width} height={doc.height} preserveAspectRatio="xMidYMid slice" pointerEvents="none" />}
              {elements.map((el) => (
                <g key={el.id} onPointerDown={(e) => onElDown(e, el)} className={tool === 'hand' && el.recordId ? 'cursor-pointer' : tool === 'select' ? 'cursor-move' : ''}>
                  <MapElementShape el={el} selected={el.id === selected} scale={view.k} />
                  {tool === 'hand' && el.recordId && <title>Abrir ficha</title>}
                </g>
              ))}
              {doc.showLegend && (
                <g pointerEvents="none">
                  <MapLegend map={doc} />
                </g>
              )}
              {/* Vértices editáveis */}
              {sel && (sel.kind === 'line' || sel.kind === 'area') && !layerOf(sel)?.locked && tool === 'select' &&
                sel.points.map((p, i) => (
                  <circle
                    key={i}
                    cx={p[0]}
                    cy={p[1]}
                    r={7 / view.k}
                    fill="#fffaf0"
                    stroke="#d4a256"
                    strokeWidth={2 / view.k}
                    className="cursor-grab"
                    onPointerDown={(e) => onVertexDown(e, sel, i)}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (sel.points.length > (sel.kind === 'area' ? 3 : 2)) updateEl(sel.id, { points: sel.points.filter((_, k) => k !== i) });
                    }}
                  >
                    <title>Arraste para mover · duplo clique remove o ponto</title>
                  </circle>
                ))}
              {/* Pré-visualização do desenho */}
              {drawing && (
                <g pointerEvents="none">
                  <polyline points={[...drawing, ...(cursor ? [cursor] : [])].map((p) => p.join(',')).join(' ')} fill={tool === 'area' ? 'rgba(212,162,86,.2)' : 'none'} stroke="#d4a256" strokeWidth={2 / view.k} strokeDasharray={`${6 / view.k} ${4 / view.k}`} />
                  {drawing.map((p, i) => (
                    <circle key={i} cx={p[0]} cy={p[1]} r={4 / view.k} fill="#d4a256" />
                  ))}
                </g>
              )}
            </g>
          </svg>
          {(tool === 'line' || tool === 'area') && (
            <div className="absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-line bg-surface/95 px-3 py-2 text-xs shadow-xl">
              {drawing ? `${drawing.length} ponto(s). Duplo clique ou Enter para ${tool === 'area' ? 'fechar a área' : 'terminar'}; Esc cancela.` : `Clique no mapa para começar ${tool === 'area' ? 'a área' : 'a linha'}.`}
              {drawing && (
                <Button size="sm" variant="primary" onClick={finishDrawing}>
                  Concluir
                </Button>
              )}
            </div>
          )}
          {tool === 'symbol' && (
            <div className="absolute top-3 left-1/2 flex max-w-[90%] -translate-x-1/2 flex-wrap justify-center gap-1 rounded-xl border border-line bg-surface/95 p-1.5 shadow-xl">
              {['castle', 'home', 'tower', 'landmark', 'church', 'mountain', 'trees', 'waves', 'anchor', 'ship', 'swords', 'skull', 'tent', 'gem', 'flame', 'star', 'flag'].map((s) => (
                <IconButton key={s} label={s} active={symbol === s} onClick={() => setSymbol(s)}>
                  <Icon name={s} size={17} />
                </IconButton>
              ))}
            </div>
          )}
        </div>

        <MapSidePanel doc={doc} change={change} selected={sel ?? null} setSelected={setSelected} activeLayer={activeLayer} setActiveLayer={setActiveLayer} updateEl={updateEl} deleteEl={deleteEl} baseUrl={baseUrl} />
      </div>
    </div>
  );
}
