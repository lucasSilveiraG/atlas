# Funcionalidades

Estado real de cada área. “✅” = implementado e funcionando; “◐” = funcional com limitações descritas; nada aqui é só visual.

## Universos
- ✅ Vários universos independentes; criar com presets de módulos; duplicar (cópia completa, inclusive mídias e relações, para versões alternativas); arquivar/restaurar; excluir com confirmação digitando o nome.
- ✅ Universo de demonstração (“Teralis”) com ~35 registros, mapa, calendário, regra, palavras e **inconsistências propositais**.
- ✅ Tour de boas-vindas de 8 passos (pode ser revisto em Configurações).
- ✅ Página do universo: identidade, capa/ícone, gênero, estilo, status, categorias, tags, notas; módulos ativos e favoritos; tipos, campos e tipos de relação personalizados; exportar ZIP/JSON.

## Painel (visão geral)
- ✅ Progresso geral e por módulo (metas configuráveis; 0 = não conta), “Continue de onde parou”, criação rápida, números, status, alertas por nível, recentes, favoritos, ideias pendentes.

## Registros
- ✅ ~50 tipos embutidos em 20 módulos, com campos específicos, exemplos e ajuda; subtipos livres.
- ✅ Vistas: cartões, lista, galeria, tabela e árvore; filtros por tipo, status, canon, tag, favoritos; ordenação; paginação.
- ✅ Ficha: nome, apelidos, resumo, texto em Markdown com `[[ligações]]`, campos agrupados, natureza da informação (científica / especulativa / fictícia) por campo, campos personalizados, capa e galeria, tags, notas e fontes, favorito, status, canon, versão alternativa.
- ✅ Duplicar, mudar de tipo, salvar como modelo, criar a partir de modelo, exportar Markdown/JSON, imprimir/PDF, excluir (com limpeza de relações, versões, palavras, vínculos em mapas; filhos sobem um nível).
- ✅ Histórico de versões com diff e restauração; “mencionado em” (backlinks).

## Relações e conexões
- ✅ 38 tipos embutidos com rótulo direto e inverso + tipos personalizados com cor.
- ✅ Datas de início/fim, nota, status de canon; criar o destino na hora.
- ✅ Mapa de conexões global: filtros por módulo e tipo de relação, busca, foco com profundidade 1–4, elementos isolados, hierarquia, limite de 400 nós (mantém os mais conectados), editar e remover relações.

## Ferramentas por módulo
- ✅ Hierarquias (cosmologia, astronomia, geografia, culturas, idiomas).
- ✅ Cadeia alimentar / relações ecológicas; taxonomia em árvore.
- ✅ Relações políticas; panteão; árvore genealógica; organograma (grafos com camadas).
- ✅ Comparar culturas lado a lado.
- ✅ Dicionário por idioma + gerador de palavras por fonemas e padrões silábicos (determinístico por semente).
- ✅ Linha do tempo com faixas paralelas e separadores de era; linha do tempo de personagens.
- ✅ Calendários fictícios (meses, dias da semana, eras, padrão).
- ✅ Regras fundamentais com palavras-chave (alternativas com `|`), tipos afetados e exceções.
- ✅ Histórico de posse de objetos.

## Mapas
- ✅ Editor SVG: marcador, símbolo (18 ícones), texto, linha e área (com suavização e tracejado), seleção, mover, edição de vértices (duplo clique remove), panorâmica e zoom, camadas (visibilidade, bloqueio, ordem), legenda automática.
- ✅ Desfazer/refazer, salvamento automático, atalhos de teclado.
- ✅ Vincular elementos a fichas (Ctrl+clique abre a ficha); data histórica do mapa; registro representado; imagem base importada; duplicar mapa (para outra época).
- ✅ Exportar SVG e PNG.

## Ideias
- ✅ Caixa de entrada; captura rápida com Ctrl+I de qualquer tela; status, tags, imagens, registros vinculados, tipo sugerido.
- ✅ Transformar ideia em registro de qualquer tipo (texto, imagens, tags e vínculos migram; ideia fica “Incorporada”).

## Busca
- ✅ Ctrl+K / “/”: resultados agrupados (registros, ideias, mapas, mídia, palavras, módulos), navegação por teclado, buscas recentes.
- ✅ Página de busca com filtros por conteúdo, módulo, status e tag. Ignora acentos e maiúsculas; procura em nomes, apelidos, textos, campos e tags.

## Consistência e canon
- ✅ Quatro níveis: conflito com regra, possível inconsistência, pendente de decisão, informação incompleta.
- ✅ Checagens: datas invertidas; relação/evento antes da origem ou depois do fim; dupla pertença a contêineres do mesmo tipo; idade divergente; espécie em bioma incompatível; violação de regra (palavras-chave, respeitando exceções); canon ligado a material descartado/alternativo; registros aguardando revisão; canon sem descrição; tipo datado sem data.
- ✅ Resolver como aceito / intencional / exceção (justificativa obrigatória nos dois últimos) / ignorado; reabrir; registrar no histórico de decisões.
- ✅ Visão de canon e versões alternativas agrupadas.

## Mídia
- ✅ Imagens, PDF, áudio e texto (até 50 MB por arquivo); arrastar e soltar; pastas, tags, descrição (texto alternativo), créditos, origem; visualizador; onde é usado; exclusão limpa referências.
- ✅ **Sem duplicação:** arquivos com o mesmo conteúdo são detectados (comparação de bytes) e reaproveitados.

## Armazenamento, backup e exportação
Ver `backup-e-restauracao.md` e `armazenamento.md`.

## Configurações
- ✅ Tema claro/escuro; animações (sistema/completas/reduzidas); texto grande; idioma (somente pt-BR; catálogo em `src/i18n`); backup/restauração; importar; uso de armazenamento e pedido de persistência; atalhos; sobre/privacidade.

## Limitações conhecidas
- ◐ Interface só em português; a maior parte dos textos ainda está nos componentes (o catálogo `src/i18n` cobre mensagens gerais).
- ◐ Grafos muito grandes (> 400 nós) são recortados pelos mais conectados.
- ◐ A exportação PNG/SVG de mapas usa fontes do sistema se as fontes do ATLAS não estiverem instaladas no visualizador.
- ◐ Sem sincronização entre dispositivos (por desenho: local-first). Use backup/importação.
