# Modelo de dados

Tipos completos em `src/types/index.ts`. Banco: IndexedDB `atlas` (Dexie), esquema em `src/database/db.ts`.

## Tabelas

| Tabela | Conteúdo | Índices principais |
|---|---|---|
| `universes` | universo (nome, descrição, capa/ícone, gênero, estilo, status, tags, módulos ativos/favoritos, metas de progresso, arquivado, demo) | `id`, `updatedAt` |
| `records` | registros de qualquer tipo | `universeId`, `[universeId+typeId]`, `parentId`, `*tags` |
| `relations` | relação dirigida A → B com `typeId`, `start`/`end`, `note`, `canon` | `sourceId`, `targetId`, `universeId` |
| `relationTypes` | tipos de relação personalizados (rótulo direto e inverso, cor) | `universeId` |
| `media` | arquivo (Blob), miniatura WebP, dimensões, pasta, tags, créditos, origem | `universeId`, `[universeId+folder]` |
| `ideas` | caixa de ideias (texto, status, tags, imagens, registros vinculados, registro gerado) | `universeId`, `status` |
| `calendars` | calendários fictícios (meses, dias da semana, eras) | `universeId` |
| `maps` | mapa (tamanho, fundo, imagem base, camadas, elementos, data, registro representado) | `universeId`, `subjectRecordId` |
| `versions` | instantâneos de registros (histórico/diff/restauração) | `recordId` |
| `words` | palavras dos dicionários (idioma, tradução, pronúncia, classe, exemplos, cognatos) | `languageId` |
| `rules` | regras fundamentais (palavras-chave, tipos afetados, exceções) | `universeId` |
| `alertResolutions` | decisão do usuário sobre cada alerta de consistência | `id` determinístico |
| `decisions` | histórico de decisões criativas | `universeId` |
| `templates` | modelos de ficha | `universeId`, `typeId` |
| `customTypes` | tipos de registro personalizados | `universeId` |
| `fieldExtensions` | campos adicionados a um tipo num universo (`id = universeId:typeId`) | — |
| `settings` | preferências globais (último backup, tour concluído, buscas recentes) | `key` |

## Registro (`WorldRecord`)

```ts
{
  id, universeId, typeId,           // ex.: 'planet', 'character', 'custom-dragao-x1y2'
  name, aliases[], summary, content, // content aceita Markdown e [[ligações]]
  coverMediaId?, gallery[],          // referências à biblioteca de mídia (sem duplicar arquivos)
  tags[], status, canon, altVersion?,
  parentId?,                         // hierarquia “pertence a”
  fields: Record<string, FieldValue>,// campos do tipo (texto, número, lista, data fictícia, booleano…)
  fieldNature: Record<string, 'scientific'|'speculative'|'fictional'>,
  customFields[],                    // campos só deste registro
  notes, sources, favorite,
  date?, endDate?,                   // para tipos datados (eventos, eras)
  createdAt, updatedAt
}
```

- **status**: `idea` · `development` · `review` · `approved` · `canon` · `archived`
- **canon**: `canon` · `provisional` · `alternative` · `unapproved` · `discarded`

## Datas fictícias (`FictDate`)

`{ year, month?, day?, approx?, uncertainty?, calendarId? }`. O ano é **absoluto** (pode ser negativo); a era é derivada do calendário (`eras[].startYear`). `approx` mostra “c.” e `uncertainty` (± anos) é levada em conta pela consistência (`definitelyBefore`).

## Versionamento do formato

- `DATA_FORMAT_VERSION = 1` (em `db.ts`) vai em todo arquivo exportado (`format: 'atlas-universe' | 'atlas-backup'`, `version`).
- A importação recusa versões mais novas que a do app com mensagem clara e passa todo arquivo por `migrateExport()` (em `exportService.ts`), o ponto único onde as conversões de formatos antigos serão encadeadas. Hoje só existe a v1, então ainda não há conversão a aplicar.
- Mudanças de esquema do IndexedDB entram como `this.version(n+1).stores(...).upgrade(tx => …)`, sem apagar as anteriores (procedimento descrito em `db.ts`).
