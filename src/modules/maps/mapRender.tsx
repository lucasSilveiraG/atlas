import { ICONS } from '../../components/ui/Icon';
import type { MapElement, WorldMap } from '../../types';

export const MAP_SYMBOLS: { id: string; label: string }[] = [
  { id: 'castle', label: 'Castelo / capital' },
  { id: 'home', label: 'Vila' },
  { id: 'tower', label: 'Torre' },
  { id: 'landmark', label: 'Monumento' },
  { id: 'church', label: 'Templo' },
  { id: 'mountain', label: 'Montanha' },
  { id: 'trees', label: 'Floresta' },
  { id: 'waves', label: 'Água' },
  { id: 'anchor', label: 'Porto' },
  { id: 'ship', label: 'Navio' },
  { id: 'swords', label: 'Batalha' },
  { id: 'skull', label: 'Perigo' },
  { id: 'tent', label: 'Acampamento' },
  { id: 'gem', label: 'Recurso' },
  { id: 'flame', label: 'Vulcão / fogo' },
  { id: 'star', label: 'Ponto notável' },
  { id: 'flag', label: 'Fronteira / posto' },
  { id: 'map-pin', label: 'Marcador' },
];

/** Caminho SVG suave (Catmull-Rom → Bézier) ou poligonal. */
export function pathFor(points: [number, number][], closed: boolean, smooth?: boolean): string {
  if (points.length === 0) return '';
  if (points.length < 3 || !smooth) return 'M' + points.map((p) => p.join(',')).join(' L') + (closed ? ' Z' : '');
  const pts = closed ? [points[points.length - 1], ...points, points[0], points[1]] : [points[0], ...points, points[points.length - 1]];
  let d = `M${points[0][0]},${points[0][1]}`;
  const n = closed ? points.length : points.length - 1;
  for (let i = 1; i <= n; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d + (closed ? ' Z' : '');
}

export function centroid(points: [number, number][]): [number, number] {
  const n = points.length || 1;
  return [points.reduce((s, p) => s + p[0], 0) / n, points.reduce((s, p) => s + p[1], 0) / n];
}

/** Desenha um elemento do mapa. Usado no editor, nas miniaturas e na exportação. */
export function MapElementShape({ el, selected, scale = 1 }: { el: MapElement; selected?: boolean; scale?: number }) {
  const sw = (el.strokeWidth ?? 2) / scale;
  const halo = { stroke: '#fffaf0', strokeWidth: 4 / scale, paintOrder: 'stroke' as const, strokeLinejoin: 'round' as const };
  switch (el.kind) {
    case 'area': {
      const c = centroid(el.points);
      return (
        <g>
          <path d={pathFor(el.points, true, el.smooth)} fill={el.fill ?? el.color} fillOpacity={0.55} stroke={el.color} strokeWidth={el.strokeWidth ?? 2} strokeDasharray={el.dashed ? '8 6' : undefined} strokeLinejoin="round" />
          {el.label && (
            <text x={c[0]} y={c[1]} textAnchor="middle" fontFamily="Fraunces Variable, Georgia, serif" fontSize={el.fontSize ?? 22} fontWeight={600} fill={el.color} {...halo} letterSpacing="0.08em">
              {el.label}
            </text>
          )}
          {selected && <path d={pathFor(el.points, true, el.smooth)} fill="none" stroke="#d4a256" strokeWidth={sw + 2} strokeDasharray="6 4" />}
        </g>
      );
    }
    case 'line':
      return (
        <g>
          <path d={pathFor(el.points, false, el.smooth)} fill="none" stroke={el.color} strokeWidth={el.strokeWidth ?? 3} strokeDasharray={el.dashed ? '10 7' : undefined} strokeLinecap="round" strokeLinejoin="round" />
          {el.label && el.points.length > 1 && (
            <text x={centroid(el.points)[0]} y={centroid(el.points)[1] - 8} textAnchor="middle" fontFamily="Inter Variable, sans-serif" fontSize={el.fontSize ?? 14} fontStyle="italic" fill={el.color} {...halo}>
              {el.label}
            </text>
          )}
          {selected && <path d={pathFor(el.points, false, el.smooth)} fill="none" stroke="#d4a256" strokeWidth={(el.strokeWidth ?? 3) + 4} strokeOpacity={0.35} />}
        </g>
      );
    case 'text': {
      const [x, y] = el.points[0];
      return (
        <g>
          <text x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontFamily="Fraunces Variable, Georgia, serif" fontSize={el.fontSize ?? 28} fontStyle="italic" fontWeight={500} fill={el.color} {...halo} letterSpacing="0.12em">
            {el.label || 'Texto'}
          </text>
          {selected && <circle cx={x} cy={y} r={6} fill="none" stroke="#d4a256" strokeWidth={2} />}
        </g>
      );
    }
    default: {
      // marker & symbol
      const [x, y] = el.points[0];
      const IconC = ICONS[el.icon ?? (el.kind === 'marker' ? 'map-pin' : 'star')] ?? ICONS['map-pin'];
      const size = el.kind === 'symbol' ? (el.fontSize ?? 30) : 26;
      return (
        <g>
          {el.kind === 'marker' && <circle cx={x} cy={y} r={size / 2 + 4} fill="#fffaf0" stroke={el.color} strokeWidth={2} />}
          <IconC x={x - size / 2 + (el.kind === 'marker' ? 3 : 0)} y={y - size / 2 + (el.kind === 'marker' ? 3 : 0)} width={el.kind === 'marker' ? size - 6 : size} height={el.kind === 'marker' ? size - 6 : size} color={el.color} strokeWidth={2} />
          {el.label && (
            <text x={x} y={y + size / 2 + 16} textAnchor="middle" fontFamily="Inter Variable, sans-serif" fontSize={13} fontWeight={600} fill="#2a2116" {...halo}>
              {el.label}
            </text>
          )}
          {el.recordId && <circle cx={x + size / 2} cy={y - size / 2} r={4} fill="#4fb3a9" />}
          {selected && <circle cx={x} cy={y} r={size / 2 + 9} fill="none" stroke="#d4a256" strokeWidth={2} strokeDasharray="4 3" />}
        </g>
      );
    }
  }
}

/** Legenda automática: símbolos e áreas nomeadas. */
export function MapLegend({ map }: { map: WorldMap }) {
  const visible = new Set(map.layers.filter((l) => l.visible).map((l) => l.id));
  const items: { key: string; label: string; el: MapElement }[] = [];
  const seen = new Set<string>();
  for (const el of map.elements) {
    if (!visible.has(el.layerId)) continue;
    const key = el.kind === 'area' ? `a-${el.fill}-${el.color}` : el.kind === 'line' ? `l-${el.color}-${el.dashed}` : el.kind === 'text' ? '' : `s-${el.icon}-${el.color}`;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const sym = MAP_SYMBOLS.find((s) => s.id === el.icon);
    items.push({ key, el, label: el.kind === 'area' ? el.label || 'Região' : el.kind === 'line' ? el.label || 'Linha' : sym?.label ?? 'Marcador' });
  }
  if (!items.length) return null;
  const rowH = 26;
  const w = 220;
  const h = 40 + items.length * rowH;
  const x = map.width - w - 20;
  const y = map.height - h - 20;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill="#fffaf0" fillOpacity={0.9} stroke="#7a5a2e" strokeOpacity={0.5} />
      <text x={x + 14} y={y + 24} fontFamily="Fraunces Variable, Georgia, serif" fontSize={15} fontWeight={600} fill="#2a2116">
        Legenda
      </text>
      {items.map((it, i) => {
        const cy = y + 44 + i * rowH;
        const IconC = ICONS[it.el.icon ?? 'map-pin'] ?? ICONS['map-pin'];
        return (
          <g key={it.key}>
            {it.el.kind === 'area' ? (
              <rect x={x + 14} y={cy - 8} width={18} height={14} rx={3} fill={it.el.fill ?? it.el.color} fillOpacity={0.6} stroke={it.el.color} />
            ) : it.el.kind === 'line' ? (
              <line x1={x + 12} y1={cy} x2={x + 34} y2={cy} stroke={it.el.color} strokeWidth={3} strokeDasharray={it.el.dashed ? '5 3' : undefined} />
            ) : (
              <IconC x={x + 14} y={cy - 9} width={18} height={18} color={it.el.color} />
            )}
            <text x={x + 44} y={cy + 4} fontFamily="Inter Variable, sans-serif" fontSize={12.5} fill="#2a2116">
              {it.label.length > 24 ? it.label.slice(0, 23) + '…' : it.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** Mapa completo (sem interação) — miniaturas e exportação. */
export function StaticMap({ map, baseUrl, className }: { map: WorldMap; baseUrl?: string; className?: string }) {
  const visible = new Set(map.layers.filter((l) => l.visible).map((l) => l.id));
  const order = new Map(map.layers.map((l, i) => [l.id, i]));
  const els = map.elements.filter((e) => visible.has(e.layerId)).sort((a, b) => (order.get(a.layerId) ?? 0) - (order.get(b.layerId) ?? 0));
  return (
    <svg viewBox={`0 0 ${map.width} ${map.height}`} className={className} xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
      <rect width={map.width} height={map.height} fill={map.background} />
      {baseUrl && <image href={baseUrl} width={map.width} height={map.height} preserveAspectRatio="xMidYMid slice" />}
      {els.map((el) => (
        <MapElementShape key={el.id} el={el} />
      ))}
      {map.showLegend && <MapLegend map={map} />}
    </svg>
  );
}
