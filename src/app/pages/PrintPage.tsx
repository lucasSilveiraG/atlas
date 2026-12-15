import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { useParams } from 'react-router';
import { Markdown } from '../../components/Markdown';
import { Button } from '../../components/ui/Button';
import { EmptyState, MediaImage, Spinner } from '../../components/ui/Misc';
import { db } from '../../database/db';
import { useUniverseData } from '../../hooks/useUniverse';
import { recordToMarkdown } from '../../services/markdownService';
import { resolveType } from '../../services/typeService';

/** Versão para impressão / “Salvar como PDF” do navegador. */
export function PrintPage() {
  const { uid, rid } = useParams();
  const data = useUniverseData(uid);
  const doc = useLiveQuery(async () => {
    if (!rid || !uid) return null;
    const r = await db.records.get(rid);
    if (!r) return null;
    const relations = await db.relations.where('sourceId').equals(rid).or('targetId').equals(rid).toArray();
    const ids = [...new Set(relations.flatMap((x) => [x.sourceId, x.targetId]))];
    const linked = (await db.records.bulkGet(ids)).filter((x) => !!x);
    return { r, relations, byId: new Map(linked.map((x) => [x!.id, x!])) };
  }, [uid, rid]);

  useEffect(() => {
    if (doc && data) {
      document.title = `${doc.r.name} — ATLAS`;
      const t = setTimeout(() => window.print(), 600);
      return () => clearTimeout(t);
    }
  }, [doc, data]);

  if (doc === undefined || data === undefined) return <Spinner />;
  if (!doc || !data) return <EmptyState icon="file-text" title="Registro não encontrado" />;
  const md = recordToMarkdown(doc.r, {
    type: resolveType(doc.r.typeId, data.types),
    relations: doc.relations,
    byId: doc.byId,
    relationTypes: [...data.relationTypes.values()],
    calendar: data.calendar,
  });
  return (
    <div className="print-page mx-auto max-w-3xl bg-bg px-8 py-10">
      <div className="no-print mb-6 flex gap-2">
        <Button variant="primary" icon="printer" onClick={() => window.print()}>
          Imprimir / Salvar PDF
        </Button>
        <Button variant="ghost" onClick={() => window.close()}>
          Fechar
        </Button>
      </div>
      <div className="mb-2 text-xs tracking-widest text-muted uppercase">{data.universe.name}</div>
      {doc.r.coverMediaId && <MediaImage id={doc.r.coverMediaId} className="mb-6 max-h-72 w-full rounded-xl object-cover" />}
      <article className="prose-atlas">
        <Markdown text={md} />
      </article>
      <footer className="mt-10 border-t border-line pt-3 text-xs text-faint">Gerado pelo ATLAS em {new Date().toLocaleString('pt-BR')}</footer>
    </div>
  );
}
