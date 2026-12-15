import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import { normalize } from '../utils/text';

/**
 * Renderizador Markdown mínimo e seguro (sem HTML bruto):
 * títulos, listas, citações, **negrito**, *itálico*, `código`, [links](url)
 * e [[Nome do registro]] (links internos entre registros).
 */
export function Markdown({ text, resolveLink, uid }: { text: string; resolveLink?: (name: string) => string | undefined; uid?: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push(<p key={blocks.length}>{inline(para.join(' '), resolveLink, uid)}</p>);
    para = [];
  };
  const flushList = () => {
    if (list) {
      const items = list.items.map((it, i) => <li key={i}>{inline(it, resolveLink, uid)}</li>);
      blocks.push(list.ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>);
    }
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    let m: RegExpMatchArray | null;
    if (!line.trim()) {
      flushPara();
      flushList();
    } else if ((m = line.match(/^(#{1,3})\s+(.*)$/))) {
      flushPara();
      flushList();
      const Tag = (['h1', 'h2', 'h3'] as const)[m[1].length - 1];
      blocks.push(<Tag key={blocks.length}>{inline(m[2], resolveLink, uid)}</Tag>);
    } else if ((m = line.match(/^\s*[-*]\s+(.*)$/))) {
      flushPara();
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push(m[1]);
    } else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
      flushPara();
      if (!list || !list.ordered) {
        flushList();
        list = { ordered: true, items: [] };
      }
      list.items.push(m[1]);
    } else if ((m = line.match(/^>\s?(.*)$/))) {
      flushPara();
      flushList();
      blocks.push(<blockquote key={blocks.length}>{inline(m[1], resolveLink, uid)}</blockquote>);
    } else if (/^---+$/.test(line.trim())) {
      flushPara();
      flushList();
      blocks.push(<hr key={blocks.length} className="my-4 border-line" />);
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return <div className="prose-atlas">{blocks}</div>;
}

function inline(text: string, resolveLink?: (name: string) => string | undefined, uid?: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\[\[([^\]]+)\]\])|(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(`([^`]+)`)|(\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(<Fragment key={k++}>{text.slice(last, m.index)}</Fragment>);
    if (m[1]) {
      const name = m[2].trim();
      const id = resolveLink?.(name);
      out.push(
        id && uid ? (
          <Link key={k++} to={`/u/${uid}/r/${id}`} className="wiki-link">
            {name}
          </Link>
        ) : (
          <span key={k++} className="wiki-link missing" title="Nenhum registro com este nome">
            {name}
          </span>
        ),
      );
    } else if (m[3]) out.push(<strong key={k++}>{m[4]}</strong>);
    else if (m[5]) out.push(<em key={k++}>{m[6]}</em>);
    else if (m[7]) out.push(<code key={k++}>{m[8]}</code>);
    else if (m[9])
      out.push(
        <a key={k++} href={m[11]} target="_blank" rel="noreferrer noopener">
          {m[10]}
        </a>,
      );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(<Fragment key={k++}>{text.slice(last)}</Fragment>);
  return out;
}

/** Cria um resolvedor de [[links]] a partir de uma lista de registros (nome e apelidos). */
export function makeLinkResolver(records: { id: string; name: string; aliases?: string[] }[]) {
  const map = new Map<string, string>();
  for (const r of records) {
    map.set(normalize(r.name), r.id);
    for (const a of r.aliases ?? []) if (!map.has(normalize(a))) map.set(normalize(a), r.id);
  }
  return (name: string) => map.get(normalize(name));
}
