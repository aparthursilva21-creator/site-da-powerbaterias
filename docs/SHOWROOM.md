# Power Garage · Showroom interativo
> Na branch 2027 a apresentação termina em sete segundos. Para os controles e medições atuais, consulte [a arquitetura](power-2027/ARQUITETURA_E_ANIMACOES.md) e [o QA](power-2027/QA_E_PERFORMANCE.md). As notas abaixo documentam a base histórica.

A página power-garage.html é gerada com o restante do site. Execute `npm ci`, `npm test` e `npm run dev`. Abra http://localhost:3000/power-garage.html. A cena inicia ao entrar na área visível. Com economia de dados ou movimento reduzido, use **Explorar em 3D**. A foto serve de alternativa quando a cena não está ativa. A consulta e o WhatsApp funcionam sem WebGL.

## Diagnóstico e reconstrução

O Sport Sedan anterior tinha entre-eixos de aproximadamente 2,86 m. A distância da câmera e a proporção do palco deixavam espaço excessivo em torno dele. A separação do capô exigia correção de borda em tempo de execução. Os detalhes frontais acrescentados no navegador não seguiam as óticas da nova malha.

A versão atual usa [Executive Sedan de Vinish](https://vinish.dev/free-3d-models/realistic-cars), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), com permissão de adaptação e uso comercial mediante atribuição. Os créditos aparecem na página e no GLB. É um sedã genérico, com interior e óticas do autor. O cofre e a bateria são demonstrações educativas, sem correspondência garantida com o veículo selecionado.

Para reproduzir o arquivo, baixe o [GLB original](https://models.vinish.dev/realistic-cars/executive-sedan.glb) e execute `python scripts/prepare-executive.py caminho/executive-sedan.glb` com NumPy e SciPy. O script verifica o SHA-256 antes de processar a topologia. Essas ferramentas são opcionais para autoria. O build usa o GLB pronto.

- Entre-eixos de 2,98 m, teto cerca de 44 mm mais baixo e balanço traseiro cerca de 91 mm menor em relação ao Executive original. Ajustes de via, pneus e altura dos centros das rodas. Cinco pares de raios bifurcados por roda, mantendo freios e pneus da base.
- Grade com 21 lâminas, aletas inferiores e spoiler modelados. O capô de 1.530 triângulos é uma peça isolada pela conectividade da superfície. Articula-se junto ao para-brisa com duas hastes móveis. A cena do GLB soma 133.932 triângulos contando as quatro rodas.
- Pintura esmeralda metálica com verniz físico, borracha fosca, vidro e metal separados. Ambiente sintético de estúdio pré-filtrado com PMREM, recorte verde moderado e sombras de contato. A câmera baixa usa campo vertical de 24° e distância calculada pela proporção do visor.
- Na instalação direta, a câmera passa primeiro pelo cofre e só depois avança sobre a bandeja. A resolução cai sob carga durante o movimento e sobe em repouso para suavizar contornos. Não há medição de temperatura ou autonomia.

## Arquivos e comportamento

- scripts/build.mjs também gera o GLB em gzip com compressão sem perdas. O original tem 3.953.340 bytes e o arquivo comprimido tem 2.262.348 bytes. O navegador busca o original se a descompressão não estiver disponível ou se o carregamento comprimido falhar.
- src/client/showroom.js cria a base metálica, o aro giratório, segmentos luminosos e a luz difusa no piso. O material do palco usa reflexos do ambiente e luzes procedurais. Não há render adicional de espelho planar.
- src/client/viewer.js articula o capô, posiciona o cofre, ilumina a bandeja e coordena a câmera com Three.js 0.183.2 e GSAP 3.14.2. Uma volta do carro leva cerca de 108 segundos em condições normais. O aro gira no sentido contrário. A base permanece estacionária. Arrastar ou usar as setas interrompe o giro. Vista inicial fecha o capô e retorna ao enquadramento inicial. Retomar giro reinicia o movimento.
- src/client/garage.js, src/pages/garage.mjs e src/styles/garage.css integram carregamento, controles e consulta ao layout existente. A indicação elétrica continua vinculada aos dados do catálogo.
- O limite é de 60 quadros por segundo ou 24 nos perfis econômicos. O sistema reduz resolução durante movimentos lentos, restaura a escala em repouso, limita sombras, reduz a resolução do ambiente e dispensa alguns mapas de relevo em dispositivos modestos. O loop para fora da tela ou em aba oculta.

## Verificação

Com Playwright disponível, defina CHROMIUM_EXECUTABLE para o Chromium local se necessário. Rode `python tests/browser_smoke.py http://localhost:3000/` e `python tests/showroom.py`. A variável POWER_SCREENSHOTS define a pasta das capturas. O segundo teste estima a frequência de desenho pelos clears do framebuffer principal durante o giro. A memória é do heap JavaScript do Chromium, sem incluir GPU e processo inteiro. A medição varia conforme GPU, CPU e configurações do navegador. O teste de compatibilidade usa a seleção do Tracker 2023 e confere o endereço e a mensagem do WhatsApp sem enviar nada.

## Medições anteriores à revisão esmeralda

- Ambiente de testes Cloud com Chromium e SwiftShader, sem GPU física. O giro atingiu cerca de 2,40 FPS com 1440 × 920 e 8,26 FPS com 390 × 920. Heap JS amostrado de 33,7 e 40,3 MiB, respectivamente. O desempenho por software ficou abaixo do necessário para movimento fluido. A amostra curta não prevê desempenho de um celular real.
- O teste de interação confirmou WebGL2, pôster oculto, pausa sem redesenhos, arraste, retomada, capô aberto, encaixe e retorno nas duas larguras. Sem erros de console na sequência.
- 19 testes Node passaram. A suíte geral de navegador verificou 15 rotas em nove larguras, com consulta, WhatsApp, navegação e fallback.
- Skills consultadas no trabalho do projeto: cloud-environment:cloud-environment-runtime para ambiente, preview e testes, plugin-management:plugin-management para descoberta. Não havia skill de modelagem ou animação Three.js no catálogo disponível. Não foi instalada biblioteca adicional.
- Antes de uma publicação futura, validar o desempenho em dispositivos físicos e conferir a origem do GitHub Pages. O repositório tinha publicação legada concorrendo com o workflow de dist.

## Revisão esmeralda

O fundo opaco #0c1012, o plano de 36 m e dois painéis visíveis criavam uma descontinuidade em relação ao #050505 do site. O GLB contém as peças do carro. O estúdio de reflexos fica em uma cena PMREM independente. O renderer agora limpa o canal alfa com zero e usa fundo nulo. O palco circular recebe sombras e tem um halo radial com intensidade zero no limite. O degradê CSS que cobria o canvas foi removido. A máscara restante pertence apenas à foto de contingência.

A pintura é compartilhada entre capô e carroceria. O revestimento interno do capô continua preto. A vista de abertura mostra a plataforma inteira e a vista de instalação enquadra o motor de perto. Nesse último enquadramento, o próprio veículo e o piso ocupam as margens do quadro.

Para verificar a integração, capture a área do canvas sem foco pelo teclado e compare os pixels de cada lado ao fundo da página, nas vistas inicial, frontal, lateral e com capô aberto. Ao ampliar manualmente ou entrar na bateria, diferencie o recorte das peças dos pixels de fundo.
