# Arquitetura

O ATLAS é uma aplicação **100% cliente** (SPA estática). Não há servidor, conta, API paga nem telemetria: todo dado vive no IndexedDB do navegador e só sai dele em arquivos que o próprio usuário exporta.

## Pilha

| Camada | Escolha | Por quê |
|---|---|---|
| UI | React 19 + TypeScript (strict) | ecossistema, tipagem forte |
| Build | Vite 8 | build estático rápido, `base: './'` funciona em qualquer subpasta |
| Estilo | Tailwind CSS 4 + variáveis CSS | temas claro/escuro por `data-theme`, tokens em `src/styles/index.css` |
| Rotas | React Router 8 (`createHashRouter`) | URLs com `#/` funcionam em hospedagem estática sem regras de reescrita |
| Dados | Dexie 4 (IndexedDB) + `dexie-react-hooks` | consultas reativas (`useLiveQuery`): a tela atualiza quando o banco muda |
| Estado de UI | Zustand | tema, diálogos, toasts, busca aberta etc. |
| Grafos | d3-force (SVG próprio) | licença ISC, controle total do visual |
| Mapas | editor SVG próprio | sem dependência pesada; exporta SVG e PNG |
| ZIP | fflate | pequeno, rápido, MIT |
| Ícones | lucide-react | ISC |
| Fontes | Fraunces + Inter (fontsource, OFL) | empacotadas: funcionam offline |
| PWA | vite-plugin-pwa (Workbox) | cache do app para uso offline e instalação |
| Testes | Vitest + fake-indexeddb | testa serviços contra um IndexedDB real em memória |

## Organização de pastas

```
src/
  app/            telas e casca da aplicação
    App.tsx       rotas (carregamento sob demanda por rota) e preferências visuais
    home/         tela inicial, criação de universo, tour de boas-vindas
    layout/       barra lateral, topo, busca global (Ctrl+K), ideia rápida (Ctrl+I)
    pages/        visão geral, universo, ideias, conexões, consistência, mídia, busca, configurações, impressão, módulos
    records/      navegador de registros, ficha, campos, relações, versões
  components/     componentes reutilizáveis (ui/ = primitivas: botão, modal, campos, badges…)
  modules/
    registry/     DEFINIÇÕES: tipos de registro, tipos de relação, módulos, rótulos
    tools/        ferramentas por módulo (grafos de relação, hierarquia, comparação, dicionário, calendários, regras, linha do tempo, posse)
    maps/         editor de mapas (render, documento com desfazer/refazer, painéis)
  services/       TODA a lógica de dados (sem React): registros, relações, mídia, exportação, busca, consistência…
  database/       esquema Dexie e utilitários
  hooks/          contexto do universo aberto, linha do tempo de um registro
  stores/         Zustand (UI)
  i18n/           catálogo de mensagens (pt-BR)
  types/          tipos do domínio
  utils/          ids, texto, datas fictícias
tests/            testes de serviço e o cenário de 13 passos
```

## Princípios

1. **Serviços sem React.** As telas chamam funções de `src/services/*`; a regra de negócio (exclusão em cascata, versões, reatribuição de IDs na importação, checagens de consistência) fica testável sem navegador.
2. **Registro flexível.** Quase toda entidade do mundo (planeta, povo, personagem, evento…) é um `WorldRecord` com `typeId`. Os ~50 tipos embutidos ficam em `modules/registry/recordTypes.ts` (campos agrupados, exemplos, campo de data de início/fim). Tipos e campos personalizados são salvos por universo e mesclados em tempo de execução por `resolveType()`.
3. **Relações em tabela própria**, com tipo, sentido, datas de início/fim, nota e status de canon. Hierarquia simples (“pertence a”) usa `parentId`, com proteção contra ciclos.
4. **Reatividade pelo banco.** Telas usam `useLiveQuery`; após qualquer escrita, todas as vistas abertas se atualizam sem estado global duplicado.
5. **Salvamento automático.** Campos de texto gravam com *debounce* (500 ms); toda escrita passa por `track()`, que alimenta o indicador “Salvando… / Salvo / Erro”.
6. **Divisão de código por rota.** Cada página é carregada sob demanda; o bundle inicial contém só a casca, a tela inicial e o núcleo de dados.

## Fluxo de uma edição

```
Campo (AutoInput) ──debounce──▶ updateRecord() ──▶ Dexie (transação: registro + versão a cada 10 min)
                                     │
                                     └─▶ track() ──▶ indicador de salvamento
Dexie muda ──▶ useLiveQuery re-executa ──▶ ficha, listas, grafos e consistência re-renderizam
```
