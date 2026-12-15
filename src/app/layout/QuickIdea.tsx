import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { TagInput } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Modal';
import { useU } from '../../hooks/useUniverse';
import { createIdea } from '../../services/ideaService';
import { errorToast, toast, useUI } from '../../stores/uiStore';

/** Captura rápida de ideias (Ctrl+I) — sem formulários complexos. */
export function QuickIdea() {
  const { universe } = useU();
  const open = useUI((s) => s.quickIdeaOpen);
  const setOpen = useUI((s) => s.setQuickIdeaOpen);
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  useEffect(() => {
    if (open) {
      setText('');
      setTitle('');
      setTags([]);
    }
  }, [open]);
  const save = async () => {
    if (!text.trim() && !title.trim()) return;
    try {
      await createIdea({ universeId: universe.id, text: text.trim(), title: title.trim(), tags });
      toast('Ideia guardada na caixa de entrada.');
      setOpen(false);
    } catch (e) {
      errorToast(e);
    }
  };
  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title="Nova ideia"
      description="Anote agora, organize depois. Ela vai para a caixa de entrada de ideias."
      footer={
        <>
          <span className="mr-auto text-xs text-faint">Ctrl + Enter para salvar</span>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button variant="primary" icon="lightbulb" onClick={save} disabled={!text.trim() && !title.trim()}>
            Guardar ideia
          </Button>
        </>
      }
    >
      <div className="space-y-3" onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && save()}>
        <textarea
          autoFocus
          className="field min-h-36 text-[15px] leading-relaxed"
          placeholder="Ex.: uma cidade construída dentro do esqueleto de um animal gigante…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Texto da ideia"
        />
        <input className="field" placeholder="Título (opcional)" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Título" />
        <TagInput value={tags} onChange={setTags} />
      </div>
    </Modal>
  );
}
