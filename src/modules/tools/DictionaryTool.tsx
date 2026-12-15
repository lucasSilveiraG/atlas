import { useLiveQuery } from 'dexie-react-hooks';
import { Dices, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, IconButton } from '../../components/ui/Button';
import { AutoInput, FieldWrap } from '../../components/ui/Field';
import { EmptyState, Spinner } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Modal';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { addWord, deleteWord, generateWords, updateWord } from '../../services/worldService';
import { confirmAction, errorToast, toast } from '../../stores/uiStore';
import type { Word } from '../../types';
import { normalize } from '../../utils/text';

/**
 * Dicionário interno + gerador de palavras baseado na fonologia do idioma.
 * Não há tradução automática: o ATLAS só organiza as regras e o vocabulário que você define.
 */
export function DictionaryTool() {
  const { universe } = useU();
  const [params] = useSearchParams();
  const languages = useLiveQuery(() => db.records.where('[universeId+typeId]').equals([universe.id, 'language']).sortBy('name'), [universe.id]);
  const focusWord = params.get('word');
  const [langId, setLangId] = useState<string>();
  useEffect(() => {
    if (focusWord) db.words.get(focusWord).then((w) => w && setLangId(w.languageId));
  }, [focusWord]);
  useEffect(() => {
    if (!langId && languages?.length) setLangId(languages[0].id);
  }, [languages, langId]);
  const lang = languages?.find((l) => l.id === langId);
  const words = useLiveQuery(() => (langId ? db.words.where('languageId').equals(langId).toArray() : []), [langId]);
  const allWords = useLiveQuery(() => db.words.where('universeId').equals(universe.id).toArray(), [universe.id]);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Word | null>(null);
  const [generated, setGenerated] = useState<string[]>([]);
  const [newWord, setNewWord] = useState('');
  const [newTr, setNewTr] = useState('');

  const filtered = useMemo(() => {
    const t = normalize(q);
    return (words ?? []).filter((w) => !t || normalize(`${w.word} ${w.translation} ${w.partOfSpeech}`).includes(t)).sort((a, b) => a.word.localeCompare(b.word));
  }, [words, q]);

  if (!languages) return <Spinner />;
  if (!languages.length) return <EmptyState icon="languages" title="Crie um idioma primeiro" text="O dicionário e o gerador de palavras usam as consoantes, vogais e padrões silábicos definidos na ficha do idioma." />;

  const cons = (lang?.fields.consonants as string) ?? '';
  const vows = (lang?.fields.vowels as string) ?? '';
  const pats = (lang?.fields.syllables as string) ?? '';
  const canGenerate = cons.trim() && vows.trim() && pats.trim();
  const add = async (word: string, translation = '') => {
    if (!langId || !word.trim()) return;
    if ((words ?? []).some((w) => w.word === word.trim())) return toast('Esta palavra já está no dicionário.', 'info');
    await addWord({ universeId: universe.id, languageId: langId, word: word.trim(), translation: translation.trim() });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <select className="field w-auto" value={langId} onChange={(e) => setLangId(e.target.value)} aria-label="Idioma">
            {languages.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <div className="relative min-w-40 flex-1">
            <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
            <input className="field pl-9" placeholder="Buscar palavra ou tradução…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <span className="text-xs text-faint">{words?.length ?? 0} palavras</span>
        </div>
        <form
          className="surface-card flex flex-wrap gap-2 p-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await add(newWord, newTr);
              setNewWord('');
              setNewTr('');
            } catch (err) {
              errorToast(err);
            }
          }}
        >
          <input className="field min-w-32 flex-1" placeholder="Palavra" value={newWord} onChange={(e) => setNewWord(e.target.value)} aria-label="Nova palavra" />
          <input className="field min-w-32 flex-1" placeholder="Tradução" value={newTr} onChange={(e) => setNewTr(e.target.value)} aria-label="Tradução" />
          <Button type="submit" variant="primary" icon="plus" disabled={!newWord.trim()}>
            Adicionar
          </Button>
        </form>
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">{words?.length ? 'Nenhuma palavra encontrada.' : 'Dicionário vazio. Adicione palavras acima ou use o gerador.'}</p>
        ) : (
          <div className="surface-card divide-y divide-line">
            {filtered.map((w) => (
              <button key={w.id} onClick={() => setEditing(w)} className={`flex w-full items-baseline gap-3 px-4 py-2.5 text-left hover:bg-surface-2 ${focusWord === w.id ? 'bg-accent/10' : ''}`}>
                <span className="font-display text-lg font-semibold text-accent">{w.word}</span>
                {w.pronunciation && <span className="text-xs text-faint">{w.pronunciation}</span>}
                {w.partOfSpeech && <span className="text-xs text-muted italic">{w.partOfSpeech}</span>}
                <span className="ml-auto truncate text-sm">{w.translation}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <aside className="space-y-3">
        <div className="surface-card space-y-3 p-4">
          <div className="flex items-center gap-2 font-medium">
            <Dices size={17} className="text-accent" /> Gerador de palavras
          </div>
          {canGenerate ? (
            <>
              <p className="text-xs text-muted">
                Consoantes: <code>{cons}</code>
                <br />
                Vogais: <code>{vows}</code>
                <br />
                Padrões: <code>{pats}</code>
              </p>
              <Button size="sm" icon="refresh" onClick={() => setGenerated(generateWords(cons, vows, pats, 12))}>
                Gerar 12 palavras
              </Button>
              <div className="flex flex-wrap gap-1.5">
                {generated.map((g) => (
                  <button key={g} onClick={() => add(g).then(() => setGenerated(generated.filter((x) => x !== g)))} title="Adicionar ao dicionário" className="rounded-full border border-line px-2.5 py-0.5 text-sm hover:border-accent hover:text-accent">
                    {g} <Plus size={11} className="inline" />
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-faint">As palavras seguem apenas os fonemas e padrões definidos. Use C(C)V para consoantes opcionais.</p>
            </>
          ) : (
            <p className="text-sm text-muted">
              Defina consoantes, vogais e padrões silábicos (ex.: <code>CV CVC</code>) na{' '}
              {lang && (
                <Link className="text-accent underline" to={`/u/${universe.id}/r/${lang.id}`}>
                  ficha de {lang.name}
                </Link>
              )}{' '}
              (grupo “Fonologia”) para gerar palavras.
            </p>
          )}
        </div>
      </aside>
      {editing && <WordModal word={editing} allWords={allWords ?? []} languages={languages} onClose={() => setEditing(null)} />}
    </div>
  );
}

function WordModal({ word, allWords, languages, onClose }: { word: Word; allWords: Word[]; languages: { id: string; name: string }[]; onClose: () => void }) {
  const live = useLiveQuery(() => db.words.get(word.id), [word.id]) ?? word;
  const up = (patch: Partial<Word>) => updateWord(word.id, patch);
  const [relQ, setRelQ] = useState('');
  const langName = (id: string) => languages.find((l) => l.id === id)?.name ?? '?';
  const candidates = relQ ? allWords.filter((w) => w.id !== word.id && !live.relatedWordIds.includes(w.id) && normalize(w.word + ' ' + w.translation).includes(normalize(relQ))).slice(0, 8) : [];
  return (
    <Modal
      open
      onClose={onClose}
      title={live.word}
      description={langName(live.languageId)}
      footer={
        <Button
          variant="danger"
          icon="trash"
          onClick={async () => {
            if (await confirmAction({ title: `Excluir "${live.word}"?`, message: 'A palavra será removida do dicionário.', danger: true, confirmLabel: 'Excluir' })) {
              await deleteWord(word.id);
              onClose();
            }
          }}
        >
          Excluir
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldWrap label="Palavra">
          <AutoInput value={live.word} onCommit={(v) => v.trim() && up({ word: v.trim() })} />
        </FieldWrap>
        <FieldWrap label="Tradução">
          <AutoInput value={live.translation} onCommit={(v) => up({ translation: v })} />
        </FieldWrap>
        <FieldWrap label="Pronúncia">
          <AutoInput value={live.pronunciation} onCommit={(v) => up({ pronunciation: v })} placeholder="/ˈθa.lae/" />
        </FieldWrap>
        <FieldWrap label="Classe gramatical">
          <AutoInput value={live.partOfSpeech} onCommit={(v) => up({ partOfSpeech: v })} placeholder="substantivo, verbo…" />
        </FieldWrap>
        <div className="sm:col-span-2">
          <FieldWrap label="Exemplos de uso">
            <AutoInput multiline value={live.examples} onCommit={(v) => up({ examples: v })} placeholder="Frase no idioma — tradução" />
          </FieldWrap>
        </div>
        <div className="sm:col-span-2">
          <FieldWrap label="Notas / etimologia">
            <AutoInput multiline value={live.notes} onCommit={(v) => up({ notes: v })} />
          </FieldWrap>
        </div>
        <div className="sm:col-span-2">
          <FieldWrap label="Palavras relacionadas (cognatos, étimos, em qualquer idioma)">
            <div className="flex flex-wrap gap-1.5">
              {live.relatedWordIds.map((id) => {
                const w = allWords.find((x) => x.id === id);
                return (
                  <span key={id} className="inline-flex items-center gap-1 rounded-full bg-surface-3 px-2.5 py-0.5 text-sm">
                    {w ? `${w.word} (${langName(w.languageId)})` : '?'}
                    <IconButton label="Remover" className="h-5 w-5" onClick={() => up({ relatedWordIds: live.relatedWordIds.filter((x) => x !== id) })}>
                      <Trash2 size={11} />
                    </IconButton>
                  </span>
                );
              })}
            </div>
            <input className="field mt-2" placeholder="Buscar palavra para relacionar…" value={relQ} onChange={(e) => setRelQ(e.target.value)} />
            {candidates.map((c) => (
              <button
                key={c.id}
                className="block w-full rounded px-2 py-1 text-left text-sm hover:bg-surface-2"
                onClick={async () => {
                  await up({ relatedWordIds: [...live.relatedWordIds, c.id] });
                  const other = await db.words.get(c.id);
                  if (other && !other.relatedWordIds.includes(word.id)) await updateWord(c.id, { relatedWordIds: [...other.relatedWordIds, word.id] });
                  setRelQ('');
                }}
              >
                {c.word} — {c.translation} <span className="text-xs text-faint">({langName(c.languageId)})</span>
              </button>
            ))}
          </FieldWrap>
        </div>
      </div>
    </Modal>
  );
}
