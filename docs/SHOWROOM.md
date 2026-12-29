# Power Garage · Showroom interativo

A página power-garage.html é gerada com o restante do site. Execute `npm ci`, `npm test` e `npm run dev`. Abra http://localhost:3000/power-garage.html. A cena inicia ao entrar na área visível. Com economia de dados ou movimento reduzido, use **Explorar em 3D**. A foto serve de alternativa quando a cena não está ativa. A consulta e o WhatsApp funcionam sem WebGL.

## Modelo e direitos

[Sport Sedan de Vinish](https://vinish.dev/free-3d-models/realistic-cars) sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), com atribuição na Garage. O autor informa uso comercial permitido. O projeto já continha a adaptação com capô móvel em public/assets/models/sport-sedan-hood.glb. A cena altera materiais, luzes, acabamento interno do capô e detalhes de exposição em tempo de execução. O modelo possui interior, vidros, óticas e rodas independentes. É um sedã genérico. As proporções e a localização da bateria são ilustrativas.

## Arquivos e comportamento

- scripts/build.mjs também gera o GLB em gzip com compressão sem perdas. O original tem 4.180.996 bytes e o arquivo comprimido tem 2.555.311 bytes. O navegador busca o original se a descompressão não estiver disponível ou se o carregamento comprimido falhar.
- src/client/showroom.js cria a base metálica, o aro giratório, segmentos luminosos e a luz difusa no piso. O material do palco usa reflexos do ambiente e luzes procedurais. Não há render adicional de espelho planar.
- src/client/viewer.js articula o capô, posiciona o cofre, ilumina a bandeja e coordena a câmera com Three.js 0.183.2 e GSAP 3.14.2. Uma volta do carro leva cerca de 108 segundos em condições normais. O aro gira no sentido contrário. A base permanece estacionária. Arrastar ou usar as setas interrompe o giro. Vista inicial fecha o capô e retorna ao enquadramento inicial. Retomar giro reinicia o movimento.
- src/client/garage.js, src/pages/garage.mjs e src/styles/garage.css integram carregamento, controles e consulta ao layout existente. A indicação elétrica continua vinculada aos dados do catálogo.
- O limite é de 60 quadros por segundo ou 24 nos perfis econômicos. O sistema reduz resolução durante movimentos lentos, restaura a escala em repouso, limita sombras, reduz a resolução do ambiente e dispensa alguns mapas de relevo em dispositivos modestos. O loop para fora da tela ou em aba oculta.

## Verificação

Com Playwright disponível, defina CHROMIUM_EXECUTABLE para o Chromium local se necessário. Rode `python tests/browser_smoke.py http://localhost:3000/` e `python tests/showroom.py`. A variável POWER_SCREENSHOTS define a pasta das capturas. O segundo teste estima a frequência de desenho pelos clears do framebuffer principal durante o giro. A memória é do heap JavaScript do Chromium, sem incluir GPU e processo inteiro. A medição varia conforme GPU, CPU e configurações do navegador. O teste de compatibilidade usa a seleção do Tracker 2023 e confere o endereço e a mensagem do WhatsApp sem enviar nada.

## Resultado da revisão inicial (antes do ajuste de câmera e luzes)

- Ambiente de testes Cloud com Chromium e SwiftShader, sem GPU física. O giro atingiu cerca de 3,15 FPS com 1440 × 920 e 9,76 FPS com 390 × 920. Heap JS amostrado de 38,6 e 42,1 MiB, respectivamente. O desempenho por software ficou abaixo do necessário para movimento fluido. A amostra curta não prevê desempenho de um celular real.
- O teste de interação confirmou WebGL2, pôster oculto, pausa sem redesenhos, arraste, retomada, capô aberto, encaixe e retorno nas duas larguras. Sem erros de console na sequência.
- 19 testes Node passaram. A suíte geral de navegador verificou 15 rotas em nove larguras, com consulta, WhatsApp, navegação e fallback.
- Skills consultadas no trabalho do projeto: cloud-environment:cloud-environment-runtime para ambiente, preview e testes, plugin-management:plugin-management para descoberta. Não havia skill de modelagem ou animação Three.js no catálogo disponível. Não foi instalada biblioteca adicional.
- Antes de uma publicação futura, validar o desempenho em dispositivos físicos e conferir a origem do GitHub Pages. O repositório tinha publicação legada concorrendo com o workflow de dist.

## Ajuste de apresentação

A câmera usa campo vertical de 24° para reduzir a diferença de escala entre a dianteira e a traseira. A luz de estúdio é gerada em uma cena separada, processada por PMREM. Os frisos da grade e os guias de luz dos faróis seguem as coordenadas do Sport Sedan. Ao trocar o GLB, revise detailFront, os pontos de contato dos pneus e o pivô do capô.
