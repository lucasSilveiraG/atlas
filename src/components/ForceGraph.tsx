import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force';
import { Maximize, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { IconButton } from './ui/Button';
import { ICONS } from './ui/Icon';

export interface GraphNode {
  id: string;
  label: string;
  icon?: string;
  color?: string;
  sub?: string;
  size?: number;
  dim?: boolean;
}
export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  color?: string;
  directed?: boolean;
  dashed?: boolean;
}

type SimNode = GraphNode & SimulationNodeDatum;
type SimLink = SimulationLinkDatum<SimNode> & { id: string; label?: string; color?: string; directed?: boolean; dashed?: boolean };

/**
 * Grafo interativo (SVG + d3-force): arrastar nós, zoom com roda,
 * pan arrastando o fundo, clique para selecionar, duplo clique para abrir.
 */
export function ForceGraph({
  nodes,
  edges,
  selectedId,
  onSelect,
  onOpen,
  height = 560,
  layout = 'force',
}: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedId?: string;
  onSelect?: (id: string | undefined) => void;
  onOpen?: (id: string) => void;
  height?: number | string;
  /** "tree": camadas de cima para baixo (genealogias, organogramas). */
  layout?: 'force' | 'tree';
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [, setTick] = useState(0);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const simNodes = useRef<Map<string, SimNode>>(new Map());
  const drag = useRef<{ id?: string; panning?: boolean; sx: number; sy: number; vx: number; vy: number; moved?: boolean } | null>(null);
  const [hoverEdge, setHoverEdge] = useState<string>();
  const sizeRef = useRef({ w: 800, h: 560 });

  const levels = useMemo(() => (layout === 'tree' ? computeLevels(nodes, edges) : null), [layout, nodes, edges]);

  const { simLinks, sim } = useMemo(() => {
    const prev = simNodes.current;
    const next = new Map<string, SimNode>();
    for (const n of nodes) {
      const old = prev.get(n.id);
      next.set(n.id, Object.assign(old ?? { x: (Math.random() - 0.5) * 300, y: (Math.random() - 0.5) * 300 }, n));
    }
    simNodes.current = next;
    const links: SimLink[] = edges.filter((e) => next.has(e.source) && next.has(e.target)).map((e) => ({ ...e, source: e.source, target: e.target }));
    const s = forceSimulation<SimNode>([...next.values()])
      .force('link', forceLink<SimNode, SimLink>(links).id((d) => d.id).distance(layout === 'tree' ? 60 : 110).strength(layout === 'tree' ? 0.3 : 0.6))
      .force('charge', forceManyBody().strength(layout === 'tree' ? -500 : -320))
      .force('collide', forceCollide(42))
      .force('center', forceCenter(0, 0));
    if (levels) {
      s.force('y', forceY<SimNode>((d) => (levels.get(d.id) ?? 0) * 120).strength(1.2));
      s.force('x', forceX(0).strength(0.03));
    } else {
      s.force('x', forceX(0).strength(0.04)).force('y', forceY(0).strength(0.04));
    }
    s.alpha(prev.size ? 0.5 : 1).alphaDecay(0.035);
    return { simLinks: links, sim: s };
  }, [nodes, edges, layout, levels]);

  useEffect(() => {
    let raf = 0;
    sim.on('tick', () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setTick((t) => t + 1));
    });
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced';
    if (reduce) {
      sim.stop();
      for (let i = 0; i < 300; i++) sim.tick();
      setTick((t) => t + 1);
    }
    return () => {
      sim.stop();
      cancelAnimationFrame(raf);
    };
  }, [sim]);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      sizeRef.current = { w: el.clientWidth, h: el.clientHeight };
      setTick((t) => t + 1);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Zoom com a roda do mouse (listener não-passivo para poder impedir a rolagem da página)
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left - rect.width / 2;
      const my = e.clientY - rect.top - rect.height / 2;
      setView((v) => {
        const k = Math.min(3, Math.max(0.2, v.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
        return { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const toGraph = (cx: number, cy: number) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return { x: (cx - rect.left - rect.width / 2 - view.x) / view.k, y: (cy - rect.top - rect.height / 2 - view.y) / view.k };
  };

  const neighbors = useMemo(() => {
    if (!selectedId) return null;
    const s = new Set<string>([selectedId]);
    for (const e of edges) {
      if (e.source === selectedId) s.add(e.target);
      if (e.target === selectedId) s.add(e.source);
    }
    return s;
  }, [selectedId, edges]);

  const fit = () => {
    const ns = [...simNodes.current.values()];
    if (!ns.length) return setView({ x: 0, y: 0, k: 1 });
    const xs = ns.map((n) => n.x ?? 0);
    const ys = ns.map((n) => n.y ?? 0);
    const w = Math.max(...xs) - Math.min(...xs) + 160;
    const h = Math.max(...ys) - Math.min(...ys) + 160;
    const k = Math.min(2, Math.max(0.2, Math.min(sizeRef.current.w / w, sizeRef.current.h / h)));
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
    const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    setView({ k, x: -cx * k, y: -cy * k });
  };
  useEffect(() => {
    const t = setTimeout(fit, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim]);

  const { w, h } = sizeRef.current;
  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-surface" style={{ height }}>
      <svg
        ref={svgRef}
        className="bg-graticule h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
        role="img"
        aria-label={`Grafo com ${nodes.length} registros e ${edges.length} conexões`}
        onPointerDown={(e) => {
          if ((e.target as Element).closest('[data-node]')) return;
          drag.current = { panning: true, sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y };
          (e.target as Element).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          if (d.panning) setView((v) => ({ ...v, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy }));
          else if (d.id) {
            const n = simNodes.current.get(d.id);
            if (!n) return;
            const p = toGraph(e.clientX, e.clientY);
            n.fx = p.x;
            n.fy = p.y;
            if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 4) d.moved = true;
            sim.alphaTarget(0.2).restart();
          }
        }}
        onPointerUp={() => {
          const d = drag.current;
          if (d?.panning && Math.abs(view.x - d.vx) + Math.abs(view.y - d.vy) < 3) onSelect?.(undefined);
          if (d?.id) {
            const n = simNodes.current.get(d.id);
            if (n) {
              n.fx = null;
              n.fy = null;
            }
            sim.alphaTarget(0);
            if (!d.moved) onSelect?.(d.id);
          }
          drag.current = null;
        }}
      >
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="28" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--c-line-strong)" />
          </marker>
        </defs>
        <g transform={`translate(${w / 2 + view.x},${h / 2 + view.y}) scale(${view.k})`}>
          {simLinks.map((l) => {
            const s = l.source as SimNode;
            const t = l.target as SimNode;
            if (s.x === undefined || t.x === undefined) return null;
            const active = neighbors ? neighbors.has(s.id) && neighbors.has(t.id) && (s.id === selectedId || t.id === selectedId) : false;
            const faded = neighbors && !active;
            const mx = (s.x! + t.x!) / 2;
            const my = (s.y! + t.y!) / 2;
            return (
              <g key={l.id} onPointerEnter={() => setHoverEdge(l.id)} onPointerLeave={() => setHoverEdge(undefined)} style={{ opacity: faded ? 0.12 : 1, transition: 'opacity .25s' }}>
                <line x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke="transparent" strokeWidth={12} />
                <line
                  x1={s.x}
                  y1={s.y}
                  x2={t.x}
                  y2={t.y}
                  stroke={l.color ?? 'var(--c-line-strong)'}
                  strokeOpacity={active ? 1 : 0.55}
                  strokeWidth={active ? 2.2 : 1.4}
                  strokeDasharray={l.dashed ? '5 4' : undefined}
                  className={active ? 'graph-edge-anim' : undefined}
                  markerEnd={l.directed ? 'url(#arrow)' : undefined}
                />
                {(active || hoverEdge === l.id) && l.label && (
                  <text x={mx} y={my - 5} textAnchor="middle" fontSize={10.5} fill="var(--c-ink)" stroke="var(--c-surface)" strokeWidth={3} paintOrder="stroke">
                    {l.label}
                  </text>
                )}
              </g>
            );
          })}
          {[...simNodes.current.values()].map((n) => {
            if (n.x === undefined) return null;
            const IconC = ICONS[n.icon ?? 'circle'] ?? ICONS.circle;
            const isSel = n.id === selectedId;
            const faded = (neighbors && !neighbors.has(n.id)) || n.dim;
            const r = n.size ?? 18;
            return (
              <g
                key={n.id}
                data-node
                transform={`translate(${n.x},${n.y})`}
                className="cursor-pointer"
                style={{ opacity: faded ? 0.25 : 1, transition: 'opacity .25s' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  drag.current = { id: n.id, sx: e.clientX, sy: e.clientY, vx: 0, vy: 0 };
                  svgRef.current?.setPointerCapture?.(e.pointerId);
                }}
                onDoubleClick={() => onOpen?.(n.id)}
                tabIndex={0}
                role="button"
                aria-label={`${n.label}${n.sub ? `, ${n.sub}` : ''}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onOpen?.(n.id);
                  if (e.key === ' ') {
                    e.preventDefault();
                    onSelect?.(n.id);
                  }
                }}
              >
                {isSel && <circle r={r + 7} fill="none" stroke={n.color ?? 'var(--c-accent)'} strokeOpacity={0.5} strokeWidth={2} />}
                <circle r={r} fill="var(--c-surface-2)" stroke={n.color ?? 'var(--c-accent)'} strokeWidth={isSel ? 2.5 : 1.5} />
                <IconC x={-9} y={-9} width={18} height={18} color={n.color ?? 'var(--c-accent)'} />
                <text y={r + 14} textAnchor="middle" fontSize={11.5} fontWeight={isSel ? 600 : 500} fill="var(--c-ink)" stroke="var(--c-surface)" strokeWidth={3.5} paintOrder="stroke">
                  {n.label.length > 26 ? n.label.slice(0, 25) + '…' : n.label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      <div className="absolute right-3 bottom-3 flex flex-col gap-1 rounded-xl border border-line bg-surface/90 p-1 backdrop-blur">
        <IconButton label="Aproximar" onClick={() => setView((v) => ({ ...v, k: Math.min(3, v.k * 1.25) }))}>
          <ZoomIn size={16} />
        </IconButton>
        <IconButton label="Afastar" onClick={() => setView((v) => ({ ...v, k: Math.max(0.2, v.k / 1.25) }))}>
          <ZoomOut size={16} />
        </IconButton>
        <IconButton label="Enquadrar tudo" onClick={fit}>
          <Maximize size={16} />
        </IconButton>
      </div>
      {nodes.length === 0 && <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">Nada para mostrar com os filtros atuais.</div>}
    </div>
  );
}

/** Níveis para layout em árvore: origem das arestas direcionadas fica acima do destino. */
function computeLevels(nodes: GraphNode[], edges: GraphEdge[]): Map<string, number> {
  const level = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  const directed = edges.filter((e) => e.directed);
  for (let i = 0; i < nodes.length; i++) {
    let changed = false;
    for (const e of directed) {
      const ls = level.get(e.source);
      const lt = level.get(e.target);
      if (ls === undefined || lt === undefined) continue;
      if (lt < ls + 1) {
        level.set(e.target, ls + 1);
        changed = true;
      }
    }
    if (!changed) break;
  }
  // arestas não direcionadas (cônjuges/irmãos) alinham no mesmo nível
  for (const e of edges.filter((x) => !x.directed)) {
    const a = level.get(e.source) ?? 0;
    const b = level.get(e.target) ?? 0;
    const m = Math.max(a, b);
    level.set(e.source, m);
    level.set(e.target, m);
  }
  return level;
}
