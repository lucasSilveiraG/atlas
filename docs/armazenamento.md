# Armazenamento

## Onde ficam os dados
- **IndexedDB** (banco `atlas`): universos, registros, relações, mapas, ideias, mídias (como Blob, com miniatura WebP), versões, palavras, regras, configurações de dados.
- **localStorage**: apenas preferências de interface — `atlas-theme`, `atlas-motion`, `atlas-font`, grupos recolhidos da barra lateral, vista preferida de cada módulo, último universo aberto.
- **Cache do service worker**: os arquivos do próprio app (HTML/JS/CSS/fontes/ícones), para funcionar offline. Nenhum dado do usuário.

Nada é enviado à rede. O app não faz requisições externas depois de carregado (fontes e ícones são empacotados).

## Limites e cotas
- O navegador define a cota por site (normalmente uma fração grande do disco livre). A tela **Configurações → Armazenamento** mostra uso e cota (`navigator.storage.estimate()`).
- Por padrão o armazenamento é “melhor esforço”: sob pressão de espaço o navegador *pode* apagar dados. O botão **Solicitar armazenamento persistente** chama `navigator.storage.persist()`; o navegador decide (costuma conceder a sites instalados como app ou muito usados).
- Arquivos acima de 50 MB são recusados com mensagem clara. Erros de cota (`QuotaExceededError`) viram uma mensagem legível no indicador de salvamento (`humanizeDbError`).

## Riscos que o usuário precisa conhecer
- Limpar dados do site, usar janela anônima, trocar de navegador/perfil/computador = dados não estarão lá.
- Por isso a tela inicial avisa quando nunca houve backup ou quando o último tem mais de 7 dias, e o backup completo fica a um clique (ver `backup-e-restauracao.md`).

## Desempenho
- Listas paginam de 60 em 60; a busca usa índice em memória recalculado só quando contagens/datas mudam.
- Miniaturas evitam decodificar imagens grandes nas grades.
- Rotas carregadas sob demanda reduzem o JavaScript inicial.
