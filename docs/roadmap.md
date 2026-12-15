# Roadmap

O ATLAS já é utilizável de ponta a ponta. Próximos passos sugeridos, por prioridade:

## Curto prazo
- **Testes E2E** com Playwright cobrindo o cenário de 13 passos pela interface (hoje coberto por testes de serviço + verificação manual).
- **Restauração transacional** do backup “substituir tudo” (gravar num banco temporário e trocar ao final).
- Mover o restante dos textos da interface para `src/i18n` e adicionar inglês e espanhol.
- Importar dicionário de idioma a partir de CSV.

## Médio prazo
- Mapas: ferramenta de pincel/terreno, grade hexagonal, réguas de escala e distância, rótulos curvos ao longo de linhas.
- Linha do tempo: arrastar eventos para mudar datas; zoom por era.
- Comparação lado a lado de versões alternativas de um mesmo registro.
- Modelos de universo (fantasia, ficção científica…) com tipos e campos prontos.
- Exportar um universo como site estático navegável (wiki somente leitura).

## Longo prazo (sem abandonar o local-first)
- Sincronização opcional entre dispositivos via arquivo (pasta do usuário com File System Access API) ou serviço que o próprio usuário hospede.
- Colaboração por troca de pacotes com mesclagem assistida de conflitos.
