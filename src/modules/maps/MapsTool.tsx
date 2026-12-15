import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/ui/Button';
import { FieldWrap } from '../../components/ui/Field';
import { Badge, EmptyState, Spinner, useMediaUrl } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Modal';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { MAP_KINDS } from '../registry/labels';
import { addMedia } from '../../services/mediaService';
import { createMap } from '../../services/worldService';
import { errorToast, toast } from '../../stores/uiStore';
import type { MapKind, WorldMap } from '../../types';
import { formatFictDate } from '../../utils/fictDate';
import { timeAgo } from '../../utils/text';
import { StaticMap } from './mapRender';

function MapThumb({ map }: { map: WorldMap }) {
  const url = useMediaUrl(map.baseMediaId, true);
  return <StaticMap map={map} baseUrl={url} className="h-full w-full" />;
}

export function MapsTool() {
  const { universe, calendar } = useU();
  const navigate = useNavigate();
  const maps = useLiveQuery(() => db.maps.where('universeId').equals(universe.id).reverse().sortBy('updatedAt'), [universe.id]);
  const [creating, setCreating] = useState(false);
  const [kindFilter, setKindFilter] = useState('');
  if (!maps) return <Spinner />;
  const list = maps.filter((m) => !kindFilter || m.kind === kindFilter);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-sm text-muted">Desenhe mapas políticos, físicos, históricos, de rotas ou de recursos. Marcadores podem abrir fichas, e um mesmo lugar pode ter vários mapas (inclusive de épocas diferentes).</p>
        {maps.length > 0 && (
          <select className="field w-auto" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} aria-label="Tipo de mapa">
            <option value="">Todos os tipos</option>
            {Object.entries(MAP_KINDS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        )}
        <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
          Novo mapa
        </Button>
      </div>
      {maps.length === 0 ? (
        <EmptyState icon="map" title="Nenhum mapa ainda" text="Comece com uma tela em branco ou importe uma imagem sua como base cartográfica.">
          <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
            Criar mapa
          </Button>
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((m) => (
            <button key={m.id} onClick={() => navigate(`/u/${universe.id}/maps/${m.id}`)} className="surface-card lift group animate-fade-up overflow-hidden text-left">
              <div className="aspect-[16/10] overflow-hidden border-b border-line bg-surface-2">
                <MapThumb map={m} />
              </div>
              <div className="p-3">
                <div className="flex items-center gap-2">
                  <span className="flex-1 truncate font-display text-lg font-semibold group-hover:text-accent">{m.name}</span>
                  <Badge color="var(--c-secondary)">{MAP_KINDS[m.kind]}</Badge>
                </div>
                <div className="text-xs text-faint">
                  {m.elements.length} elementos · {m.layers.length} camadas{m.date ? ` · ${formatFictDate(m.date, calendar)}` : ''} · {timeAgo(m.updatedAt)}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
      <CreateMapModal open={creating} onClose={() => setCreating(false)} onCreated={(m) => navigate(`/u/${universe.id}/maps/${m.id}`)} />
    </div>
  );
}

const SIZES = [
  { label: 'Paisagem (1600×1000)', w: 1600, h: 1000 },
  { label: 'Quadrado (1200×1200)', w: 1200, h: 1200 },
  { label: 'Retrato (1000×1400)', w: 1000, h: 1400 },
  { label: 'Grande (2400×1600)', w: 2400, h: 1600 },
];
const BACKGROUNDS = [
  { label: 'Pergaminho', color: '#e9dcc0' },
  { label: 'Oceano', color: '#b9d3dc' },
  { label: 'Noite', color: '#1b2233' },
  { label: 'Papel', color: '#f6f3ec' },
  { label: 'Areia', color: '#e7d3a8' },
];

export function CreateMapModal({ open, onClose, onCreated, subjectRecordId }: { open: boolean; onClose: () => void; onCreated: (m: WorldMap) => void; subjectRecordId?: string }) {
  const { universe } = useU();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<MapKind>('political');
  const [size, setSize] = useState(0);
  const [bg, setBg] = useState(BACKGROUNDS[0].color);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const submit = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      let baseMediaId: string | undefined;
      let { w, h } = SIZES[size];
      if (file) {
        const m = await addMedia(universe.id, file, { folder: 'Mapas' });
        baseMediaId = m.id;
        if (m.width && m.height) {
          const scale = Math.min(1, 3000 / Math.max(m.width, m.height));
          w = Math.round(m.width * scale);
          h = Math.round(m.height * scale);
        }
      }
      const map = await createMap(universe.id, { name: name.trim(), kind, width: w, height: h, background: bg, baseMediaId, subjectRecordId });
      toast('Mapa criado.');
      setName('');
      setFile(null);
      onCreated(map);
    } catch (e) {
      errorToast(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo mapa"
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" icon="map" disabled={!name.trim() || busy} onClick={submit}>
            Criar e abrir editor
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FieldWrap label="Nome" htmlFor="map-name">
          <input id="map-name" autoFocus className="field" placeholder="Ex.: Valdoria — mapa político, ano 455" value={name} onChange={(e) => setName(e.target.value)} />
        </FieldWrap>
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldWrap label="Tipo de mapa">
            <select className="field" value={kind} onChange={(e) => setKind(e.target.value as MapKind)}>
              {Object.entries(MAP_KINDS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </FieldWrap>
          <FieldWrap label="Dimensões">
            <select className="field" value={size} onChange={(e) => setSize(Number(e.target.value))} disabled={!!file}>
              {SIZES.map((s, i) => (
                <option key={i} value={i}>
                  {s.label}
                </option>
              ))}
            </select>
          </FieldWrap>
        </div>
        <FieldWrap label="Fundo">
          <div className="flex flex-wrap items-center gap-2">
            {BACKGROUNDS.map((b) => (
              <button key={b.color} type="button" title={b.label} aria-label={b.label} onClick={() => setBg(b.color)} className={`h-9 w-9 rounded-lg border-2 ${bg === b.color ? 'border-accent' : 'border-line'}`} style={{ background: b.color }} />
            ))}
            <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="h-9 w-12 rounded-lg border border-line bg-transparent" aria-label="Cor personalizada" />
          </div>
        </FieldWrap>
        <FieldWrap label="Imagem base (opcional)" help="Importe um mapa desenhado à mão ou em outro programa (PNG, JPG, WebP, SVG) e adicione marcadores e regiões por cima. O mapa assume as proporções da imagem.">
          <div className="flex items-center gap-2">
            <Button icon="upload" onClick={() => input.current?.click()}>
              {file ? 'Trocar imagem' : 'Escolher imagem'}
            </Button>
            {file && (
              <span className="truncate text-sm text-muted">
                {file.name} <button className="text-faint hover:text-danger" onClick={() => setFile(null)}>✕</button>
              </span>
            )}
            <input ref={input} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} />
          </div>
        </FieldWrap>
      </div>
    </Modal>
  );
}
