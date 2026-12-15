# ATLAS — estúdio de universos

ATLAS é um aplicativo **gratuito, de código aberto e local-first** para criar e organizar mundos fictícios: cosmologia, astronomia, geografia com editor de mapas, natureza, espécies, povos, culturas, idiomas (com dicionário e gerador de palavras), religiões, artes, política, economia, tecnologia, magia, personagens (árvore genealógica), organizações, história com calendários fictícios, objetos, ideias, grafo de conexões, busca global, central de consistência, canon e versões, projetos narrativos e biblioteca de mídia.

- **Sem conta, sem servidor, sem telemetria.** Tudo fica no seu navegador (IndexedDB).
- **Funciona offline** e pode ser instalado como app (PWA).
- **Backup completo** e exportação de universos em ZIP (dados + mídias + Markdown legível), JSON, Markdown, PDF (impressão), SVG/PNG de mapas.

## Começando

Requisitos: Node.js 20+.

```bash
npm install
npm run dev        # http://localhost:5173
```

Na primeira abertura há um tour; o botão **Ver demonstração** cria o universo “Teralis” com dados de exemplo e inconsistências propositais para explorar.

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | typecheck + build estático em `dist/` |
| `npm run preview` | serve o build localmente |
| `npm test` | testes (Vitest) |
| `npm run typecheck` | TypeScript estrito |

## Publicar de graça

O build é estático e usa rotas com `#`, então funciona em qualquer hospedagem estática sem configuração extra:
- **GitHub Pages**: publique a pasta `dist/` (ex.: action `actions/deploy-pages`). Funciona também em subpasta (`base: './'`).
- **Netlify / Cloudflare Pages / Vercel**: comando `npm run build`, pasta de saída `dist`.

## Atalhos
`Ctrl+K` busca · `Ctrl+I` ideia rápida · `/` busca · no mapa: `V H M S T L A`, `Ctrl+Z`, `Ctrl+Shift+Z`, `Del`, `Enter`, `Esc`.

## Documentação
- [Arquitetura](docs/arquitetura.md)
- [Modelo de dados](docs/modelo-de-dados.md)
- [Funcionalidades](docs/funcionalidades.md)
- [Design system](docs/design-system.md)
- [Armazenamento](docs/armazenamento.md)
- [Backup e restauração](docs/backup-e-restauracao.md)
- [Testes](docs/testes.md)
- [Roadmap](docs/roadmap.md)

## Privacidade
O ATLAS não envia nenhum dado para a internet. Seus universos só saem do navegador nos arquivos que você mesmo exporta. Faça backups: limpar os dados do navegador apaga os universos.

## Licença
MIT. Bibliotecas usadas: React, React Router, Dexie, Zustand, d3-force, fflate, lucide-react, Tailwind CSS, Vite, vite-plugin-pwa, fontes Fraunces e Inter (OFL) — todas de código aberto.
