import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { FieldWrap, TagInput } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Modal';
import { GENRES } from '../../modules/registry/labels';
import { MODULES } from '../../modules/registry/modules';
import { createUniverse } from '../../services/universeService';
import { errorToast } from '../../stores/uiStore';
import type { Universe } from '../../types';

const PRESETS: { id: string; label: string; hint: string; modules: string[] }[] = [
  { id: 'all', label: 'Completo', hint: 'Todos os módulos (recomendado para começar)', modules: MODULES.map((m) => m.id) },
  { id: 'fantasy', label: 'Fantasia', hint: 'Sem astronomia detalhada nem economia', modules: MODULES.filter((m) => !['astronomy', 'economy', 'technology'].includes(m.id)).map((m) => m.id) },
  { id: 'scifi', label: 'Ficção científica', hint: 'Sem magia; com astronomia e tecnologia', modules: MODULES.filter((m) => !['magic', 'religions'].includes(m.id)).map((m) => m.id) },
  { id: 'story', label: 'Focado em história', hint: 'Personagens, lugares, eventos e projetos', modules: ['overview', 'ideas', 'universe', 'geography', 'peoples', 'characters', 'organizations', 'history', 'objects', 'projects', 'connections', 'consistency', 'media'] },
];

export function UniverseForm({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (u: Universe) => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [preset, setPreset] = useState('all');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const u = await createUniverse({ name, description, genre, tags, enabledModules: PRESETS.find((p) => p.id === preset)!.modules });
      setName('');
      setDescription('');
      setTags([]);
      onCreated(u);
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
      size="lg"
      title="Novo universo"
      description="Só o nome é necessário. Todo o resto pode ser definido — e mudado — depois."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" icon="sparkles" disabled={!name.trim() || busy} onClick={submit}>
            Criar universo
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <FieldWrap label="Nome" htmlFor="u-name">
          <input id="u-name" autoFocus className="field font-display text-lg" placeholder="Ex.: Teralis, O Império Estilhaçado, Setor 9…" value={name} onChange={(e) => setName(e.target.value)} />
        </FieldWrap>
        <FieldWrap label="Ideia central" htmlFor="u-desc" help="Uma ou duas frases sobre o que torna este universo único.">
          <textarea id="u-desc" className="field min-h-20" placeholder="Um mundo onde as marés são seres vivos…" value={description} onChange={(e) => setDescription(e.target.value)} />
        </FieldWrap>
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldWrap label="Gênero" htmlFor="u-genre">
            <input id="u-genre" list="genres" className="field" placeholder="Fantasia, ficção científica…" value={genre} onChange={(e) => setGenre(e.target.value)} />
            <datalist id="genres">
              {GENRES.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </FieldWrap>
          <FieldWrap label="Tags">
            <TagInput value={tags} onChange={setTags} />
          </FieldWrap>
        </div>
        <FieldWrap label="Módulos iniciais" help="Escolha um ponto de partida. Você pode ativar ou desativar módulos a qualquer momento.">
          <div className="grid gap-2 sm:grid-cols-2">
            {PRESETS.map((p) => (
              <button
                type="button"
                key={p.id}
                onClick={() => setPreset(p.id)}
                className={`rounded-xl border px-3 py-2.5 text-left transition-all ${preset === p.id ? 'border-accent bg-accent/10' : 'border-line hover:border-line-strong'}`}
              >
                <div className="text-sm font-medium">{p.label}</div>
                <div className="text-xs text-muted">{p.hint}</div>
              </button>
            ))}
          </div>
        </FieldWrap>
      </form>
    </Modal>
  );
}
