# Validação em laboratório

Linux, Chromium 156.0.8078.79, Playwright Python 1.62, SwiftShader, servidor local. Larguras em CSS, sem GPU física. Caminhos relativos referem-se à raiz do ZIP de evidências. Executar o servidor conforme [changelog](CHANGELOG_E_ROLLBACK.md). Em outro terminal com Python, Pillow, Playwright e Chromium instalados, indicar o arquivo local do axe-core 4.11.1 em AXE_JS.

```sh
export CHROMIUM_EXECUTABLE=/usr/bin/chromium
export AXE_JS=/tmp/power-tools/node_modules/axe-core/axe.min.js
python tests/browser_smoke.py http://localhost:3000/
python tests/showroom_edges.py
python tests/showroom.py
python tests/showroom_lifecycle.py
```

| Evidência | Observação |
|---|---|
| build-final.log | npm test gera 37 páginas e passa 21/21 testes, contra 19 na base. |
| smoke-latest.log, offline.log | 15 rotas × 9 larguras e 6 formatos da HOME. Sem violações nas regras axe executadas. Consulta compatível e incompatível, WhatsApp interceptado sem envio, SOS, mapa, falha do GLB e recuperação. Subcaminho testado antes da priorização final do hero. |
| nojs-final | 37 páginas a 320 px sem JS. Sem rolagem horizontal do documento. O detector marcou elementos recortados da HOME e Serviços, e o 404 intencional de rota aninhada. Redirecionamentos e 404 não são páginas de conversão. A consulta dinâmica exige JS, mas dispensa WebGL. |
| edges-final.log, edges | Perímetro RGB 5/5/5 e prova de transparência sobre magenta a 320, 390, 768, 1440 e 1920 px. Poses complementares e paisagem. |
| motion2.log, motion | Pausa disparada após o terceiro quadro para evitar o atraso de clique do driver virtual. Retomada, arraste, reabertura, bateria, reset e movimento reduzido em 390 e 1440. Teste anterior ao botão de pular e refinamento de zoom. |
| hood-final.json | Blender 4.3.2, BVH da pele do capô contra carroceria, 24 posições abertas sem interseção. Fechado há 10 pares na malha Gap. Sem certificação das folgas de todos os acessórios. |
| cycles.log | 10 ciclos e 10 recuperações de contexto, economia de dados e ausência de DecompressionStream. Heap JS após coleta subiu de 14.512.518 para 14.695.714 bytes. Crescimento pequeno, porém monotônico. Repetir em sessão longa com memória GPU e contagem de listeners. |
| audit.log | npm audit apontou GHSA-g7r4-m6w7-qqqr, baixa gravidade, servidor esbuild no Windows, sem correção indicada. O build usa build() e o servidor é scripts/serve.mjs. npm audit --omit=dev não reportou vulnerabilidades. |

## Lighthouse 13.6.0 móvel simulado

Uma execução por rota, valores arredondados de lh-results.txt. A carga concorrente na base limita a comparação. Acessibilidade, boas práticas e SEO em 100 nas quatro execuções. CLS zero. TBT é proxy de laboratório. Não há INP de campo.

| Rota | Desempenho base → 2027 | LCP em s | TBT em ms |
|---|---:|---:|---:|
| HOME | 84 → 90 | 3,57 → 3,61 | 317 → 0 |
| Catálogo | 86 → 100 | 1,48 → 1,05 | 562 → 0 |

A imagem BMW móvel permanece o LCP. A priorização e o adiamento de GSAP não bastaram para alcançar 2,5 s. Próximo ensaio recomendado com variante móvel menor derivada do original, conferindo perda visual e concorrência com fontes. Sem vídeo ou GLB inicial na HOME.

## Renderização

[Antes](../../3012.mp4) e [depois](../../3000.mp4) são capturas de navegador silenciosas com quadros mantidos conforme timestamps e codificação FFmpeg a 24 fps. Não representam 24 FPS renderizados. O script perf.py intercepta clears e draws do framebuffer principal, incluindo aquecimento. Mede intervalos de submissão, não apresentação física. No primeiro par sob carga (perf-pair.log), a 390 px a taxa foi de 3,68 para 3,68 FPS, a 1440 de 1,93 para 2,87. O p95 móvel piorou de 587 para 1374 ms. Renderizações na janela extra de um segundo caíram de 7 e 3 para zero. Modelo gzip de 2.262.348 bytes, 124 chamadas e cerca de 140.772 triângulos em vista externa. Sem garantia de desempenho em 4G, iOS ou GPU dedicada.

Segunda rodada sequencial sem outra suíte do navegador em paralelo, perf-clean.log. Cada tamanho foi aberto em página nova. Valores da base esmeralda e da revisão separados por seta.

| Largura | FPS | p50 ms | p95 ms | Quadros extras em 1 s |
|---|---|---|---|---|
| 390 | 8,22 → 8,67 | 101 → 86 | 156 → 173 | 11 → 0 |
| 1440 | 2,51 → 3,04 | 316 → 208 | 1395 → 1128 | 4 → 0 |

O benefício reproduzível foi interromper o desenho em repouso. O p95 móvel piorou nas duas rodadas. A variação entre execuções impede extrapolar o ganho médio para um dispositivo físico. O primeiro clear ocorreu por volta de 560 ms localmente na revisão. Não equivale ao tempo para interação em rede móvel.

O botão Pular apresentação foi acionado com Enter em 390 e 1440 px, retornou a SHOWROOM_IDLE e saiu da tela. Ver skip.py e skip.log.
