# Testes

## Como rodar

```bash
npm test            # Vitest, uma vez
npm run test:watch  # modo observação
npm run typecheck   # TypeScript estrito (src + tests)
npm run build       # typecheck + build de produção
```

Os testes rodam em Node com **fake-indexeddb**: cada teste abre um banco novo e vazio (`tests/setup.ts`), simulando uma instalação limpa.

## O que é testado (18 testes)

### `tests/scenario.test.ts` — cenário da especificação
1. cria universo com capa → 2. planeta (com capa e galeria) → 3. continente pertencente ao planeta → 4. civilização → 5. personagem → 6. personagem ↔ civilização → 7. civilização ↔ continente → 8. evento datado → 9. personagem ↔ evento → 10. fecha e reabre o banco e confere tudo → 11. exporta ZIP → 12. apaga o banco (instalação limpa) → 13. importa e confere registros, hierarquia, relações (com IDs novos e consistentes), mídia **byte a byte**, referências de capa/galeria e calendário.

### `tests/services.test.ts`
- **Datas fictícias**: ordenação ano/mês/dia; incerteza impede falso “antes de”; formatação com era, mês e “c.”.
- **Consistência**: o universo de demonstração gera os conflitos propositais (espécie em bioma incompatível, violação de regra, tecnologia usada antes de inventada); resolução com justificativa é guardada; evento antes do nascimento é detectado; palavras-chave com alternativas `|`.
- **Busca**: por nome com acento, apelido, campo, ideias; nada para termos inexistentes.
- **Registros**: proteção contra ciclos; exclusão em cascata (relações, versões, vínculos de mapa, filhos sobem de nível); restauração de versão.
- **Ideias**: conversão preserva texto, imagens, tags e vínculos.
- **Mídia**: arquivo idêntico não duplica; exclusão limpa capa e galeria.
- **Línguas**: gerador determinístico e restrito aos fonemas; palavras acompanham a duplicação do universo.
- **Backup/importação**: rejeição de arquivos inválidos; backup completo com substituir (IDs preservados) e mesclar (IDs novos); importação regenera IDs mantendo ligações.

## Teste de interface (manual, em navegador real)

Executado no Chromium embutido com o servidor de desenvolvimento:
- Tela inicial → tour → criar universo pelo formulário → criar planeta pela criação rápida → ficha aberta.
- Universo de demonstração: **todas as 41 rotas** do universo (visão geral, universo, ideias, conexões, consistência, mídia, busca e cada módulo/ferramenta) abertas automaticamente, sem tela de erro e **sem nenhum erro ou aviso no console**.
- Editor de mapas: colocar marcador, desfazer, exportar SVG e PNG (SVG validado e rasterizado).
- Verificação automática de botões/links sem nome acessível nas telas principais (nenhum encontrado).
- Tema claro + viewport de celular (375 px) na ficha de personagem.

## Lacunas conhecidas
- Não há testes automatizados de componentes/E2E (Playwright etc.) no repositório; a interface foi verificada manualmente como descrito acima.
- Miniaturas e PNG dependem de `canvas`, ausente no Node: nos testes, as mídias são gravadas sem miniatura.
