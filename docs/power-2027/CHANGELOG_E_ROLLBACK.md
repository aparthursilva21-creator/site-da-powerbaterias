# Revisão em feat/power-baterias-2027-premium

Base de produção b0cdc41f281e18e850a21f9caa2558cc726b9b7c. Base de trabalho 1c11ce86142ef63e627e5209d64b46b6737f60ad com transparência, esmeralda e entradas nas páginas internas. Não houve troca do GLB, lockfile, versões de runtime, dados de aplicação, contato, fotografias ou workflow.

| Commit | Mudança |
|---|---|
| a88a928 | Auditoria antes de implementar |
| 4d16d97 | Relógio e amostragem da entrada |
| 4e145db | Validação do build, navegação, catálogo, fichas, SOS e 404 |
| 3fa4dfa | Controlador do Garage, câmera, iluminação, dobradiça e integração dos terminais |
| 274e877 | Pular entrada, limites de câmera, testes visuais e ciclo de vida |
| 6938828 | Prioridade da imagem da HOME, carregamento editorial, texto e ajustes de navegação |
| Documentação final | Parecer, limitações e instruções. Identificador completo em revisao.txt no pacote de QA. |

## Prévia e reversão

Usar Node 24.22.3 e npm 11.19.1. Em uma cópia limpa do repositório, executar os comandos abaixo. Abrir http://localhost:3000/ e http://localhost:3000/power-garage.html. A pasta dist é regenerada. Os artefatos de QA ficam fora dela.

```sh
git fetch origin
git switch feat/power-baterias-2027-premium
npm ci
npm test
npm run dev
```

Antes de integrar, comparar com `git diff --stat 1c11ce8..6938828`. Para inspecionar a referência sem alterar o checkout, usar `git worktree add --detach ../referencia-2027 1c11ce8`. Para desfazer todo o lote funcional nesta revisão, criar uma branch de reversão com árvore limpa e aplicar `git revert --no-commit 4d16d97^..6938828`, testar e revisar antes de criar o commit. Se houver conflito, usar `git revert --abort`. Não reescrever histórico. Nenhuma ação em produção é necessária. Proposta de revisão em rascunho somente após conferir as pendências do relatório.
