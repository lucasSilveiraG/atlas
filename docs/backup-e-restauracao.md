# Backup, restauração, importação e exportação

## Formatos

| O quê | Onde | Arquivo |
|---|---|---|
| **Backup completo** (todos os universos + configurações) | Configurações → Backup | `atlas-backup-AAAA-MM-DD.zip` |
| **Pacote de um universo** | menu do universo (tela inicial) ou página Universo | `<nome>.zip` |
| **Universo em JSON único** (mídias em base64) | página Universo | `<nome>.json` |
| **Ficha** em Markdown ou JSON | menu ⋯ da ficha | `.md` / `.json` |
| **Ficha impressa / PDF** | menu ⋯ → Imprimir / PDF (usa “Salvar como PDF” do navegador) | — |
| **Mapa** | editor → Mapa → Exportar | `.svg` / `.png` |

### Pacote de universo (`.zip`)
```
universe.json        dados estruturados: universo, registros, relações, mapas, ideias,
                     calendários, palavras, regras, decisões, modelos, tipos e campos
                     personalizados, resoluções de alertas (format "atlas-universe", version)
media/<id>.<ext>     arquivos originais
media/thumbs/<id>.webp  miniaturas
documentos/*.md      cada ficha em Markdown + índice (legível sem o ATLAS)
LEIA-ME.txt
```

### Backup completo (`.zip`)
```
backup.json                      manifesto (format "atlas-backup", version, lista de universos, configurações)
universos/<slug>-<id>/...        um pacote de universo por pasta (mesma estrutura acima)
```

## Importação
- Aceita `.zip` (pacote) ou `.json`. Validação antes de gravar: formato, versão (recusa versões mais novas), presença e tipo das tabelas, registros com id/nome/tipo. Erros aparecem em português claro.
- **Todos os IDs são regenerados** e todas as referências internas (pai, relações, capas, galerias, elementos de mapa, palavras → idioma, ideias → registros, resoluções e extensões de campo com id composto) são reescritas. Importar o mesmo arquivo duas vezes cria dois universos independentes, sem conflito.
- Proteção contra ZIP malicioso (`safeUnzip`): no máximo 200 MB por arquivo e 2 GB no total descompactado. Os caminhos internos nunca viram caminhos em disco — só servem de chave para ler o conteúdo.

## Restauração do backup completo
- **Mesclar**: mantém o que existe e adiciona os universos do backup com IDs novos.
- **Substituir tudo**: exige digitar `SUBSTITUIR`; apaga o banco e restaura com os **IDs originais**.
- Todos os pacotes do backup são lidos e validados **antes** de apagar qualquer dado. (Limitação: se a gravação falhar no meio da restauração — ex.: disco cheio — o banco pode ficar parcialmente restaurado; o arquivo de backup continua intacto para nova tentativa.)

## Lembretes
- A tela inicial mostra um aviso quando não há backup ou o último tem mais de 7 dias.
- A data do último backup aparece em Configurações → Backup.

## Testes que cobrem isto
`tests/scenario.test.ts` (exportar ZIP → importar num banco limpo, conferindo relações, mídia byte a byte, capas e calendário) e `tests/services.test.ts` (backup completo com substituir e mesclar; IDs novos na importação; rejeição de arquivos inválidos; palavras acompanhando a duplicação).
