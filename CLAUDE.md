# CLAUDE.md — guia para agentes neste repositório

ATLAS: app de worldbuilding **local-first** (React 19 + TS strict + Vite 8 + Tailwind 4 + Dexie/IndexedDB). Interface em **pt-BR**. Sem backend, sem chamadas de rede, sem telemetria — não adicione nenhuma.

## Comandos
- `npm run dev` — dev server (porta 5173; `.claude/launch.json` tem a config `atlas-dev`)
- `npm test` — Vitest (Node + fake-indexeddb); `npm run typecheck`; `npm run build`
- `npm run deploy` — publica em https://atlas-historias.pages.dev (Cloudflare Pages); só com pedido do usuário. O push na `master` roda os testes e atualiza o aviso no GitHub Pages (`github-pages/`), não o site oficial
- Sempre rode typecheck + testes antes de concluir uma mudança.

## Onde fica cada coisa
- Regras de negócio: `src/services/*` (sem React). Telas chamam serviços; não escreva no Dexie direto de componentes para lógica não trivial.
- Definições de domínio: `src/modules/registry/` (tipos de registro, tipos de relação, módulos/ferramentas, rótulos).
- Telas: `src/app/pages`, `src/app/records`, ferramentas em `src/modules/tools`, mapas em `src/modules/maps`.
- Rotas: `src/app/App.tsx` (hash router, páginas com `lazy`).
- Tipos: `src/types/index.ts`. Esquema: `src/database/db.ts`.

## Convenções
- Imports relativos (sem alias de caminho).
- Toda escrita passa por `track()` (indicador de salvamento). Edição de texto usa `AutoInput`/`useDebouncedField`.
- Leituras reativas com `useLiveQuery`. Booleanos não são chaves válidas do IndexedDB: filtre com `.filter()`.
- Ações destrutivas usam `confirmAction` (com `typeToConfirm` quando irreversíveis e grandes). Nada de `window.confirm/prompt`.
- Botões só com ícone: `IconButton` com `label`. Nenhum botão sem função.
- Ícones por nome via `Icon` (`src/components/ui/Icon.tsx`); adicione ao mapa `ICONS` ao usar um nome novo.
- Cores só por tokens (`bg-surface`, `text-muted`, `text-accent`…); respeite `data-motion=reduced`.
- Novo campo/entidade persistida: atualize tipos, `UNIVERSE_TABLES`/exportação/importação (remapeamento de IDs em `importUniverseData`) e exclusão em cascata. Mudança de esquema: nova `version()` no Dexie + `migrateExport()`; incremente `DATA_FORMAT_VERSION`.
- Textos gerais novos: `src/i18n/pt-BR.ts` + `t()`.

## Armadilhas
- `resetDatabase()` troca a instância exportada `db` (usado nos testes); importe `db` sempre de `database/db`.
- IDs compostos (`alertResolutions`, `fieldExtensions`) precisam de troca por substring na importação.
- Miniaturas/PNG dependem de canvas (ausente no Node).
