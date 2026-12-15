# Design system

Identidade: **atlas cartográfico** — tinta escura de mapa noturno com dourado de latão e verde-mar, ou papel envelhecido no tema claro. Serifada expressiva para títulos, sem serifa neutra para a interface.

## Tokens (`src/styles/index.css`)

Cores são variáveis CSS trocadas por `[data-theme]` e expostas ao Tailwind via `@theme` (`bg-surface`, `text-muted`, `border-line`, `text-accent`…).

| Token | Escuro | Claro | Uso |
|---|---|---|---|
| `bg` | `#0b0f17` | `#f3eee3` | fundo |
| `surface` / `surface-2` / `surface-3` | camadas azuladas | camadas de papel | cartões, campos, trilhas |
| `line` / `line-strong` | bordas sutis / fortes | | divisórias |
| `ink` / `muted` / `faint` | texto principal / secundário / terciário | | hierarquia tipográfica |
| `accent` | `#d4a256` (latão) | `#9c6a22` | ações primárias, seleção, foco |
| `secondary` | `#4fb3a9` (verde-mar) | | realces, versões alternativas |
| `info` `success` `warn` `danger` | | | estados e níveis de alerta |

Contraste: texto principal e secundário atendem WCAG AA nos dois temas; o dourado de ação usa texto escuro (`accent-ink`) por cima.

## Tipografia
- **Fraunces Variable** (`font-display`) — títulos, nomes de registros.
- **Inter Variable** — interface e texto corrido.
- Escala: títulos 24–36 px, corpo 14–15 px, rótulos 11–12 px em maiúsculas espaçadas. “Texto grande” (Configurações) aumenta tudo em 12,5 %.

## Componentes (`src/components/ui`)
- `Button` (primary, secondary, ghost, subtle, danger; tamanhos sm/md/lg; ícone à esquerda/direita) e `IconButton` (exige `label`, que vira `aria-label` e dica).
- `Modal` (central ou painel lateral; foco preso, Esc fecha, devolve o foco ao fechar).
- Campos: `FieldWrap` com ajuda (`Help`), `AutoInput` (salvamento automático), `TagInput`, `Switch`, `FictDateInput` (ano/era, mês, dia, aproximado, ±).
- `Tabs`, `Badge`, `StatusBadge`, `CanonBadge`, `EmptyState` (estado vazio que orienta o próximo passo), `Menu`, `Kbd`, `Spinner`, `SaveIndicator`, hosts de toast/confirmação/pergunta.
- Classes utilitárias: `.field`, `.surface-card`, `.lift` (elevação no hover), `.bg-graticule` (malha de meridianos), `.prose-atlas`, `.wiki-link`, `.page-enter`, `.no-scrollbar`.

## Movimento
Entradas suaves (`fade-up`, `slide-in`), elevação de cartões, arestas de grafo animadas. Tudo é desligado por `prefers-reduced-motion` (modo “Sistema”) ou por “Animações reduzidas” (`[data-motion=reduced]`).

## Acessibilidade
- Navegação completa por teclado; foco visível em dourado; diálogos com foco preso.
- Botões só com ícone têm rótulo acessível (verificado automaticamente nas telas principais).
- Imagens da biblioteca usam a descrição como texto alternativo.
- Barras de progresso com `role="progressbar"` e valores.
- `lang="pt-BR"`; impressão com estilo próprio (`@media print`).
