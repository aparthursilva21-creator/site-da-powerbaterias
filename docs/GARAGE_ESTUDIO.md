# Power Garage · Estúdio

Branch feat/garage-studio-2027 a partir de e7f8987. As notas históricas de SHOWROOM.md sobre plataforma e duração foram substituídas nesta branch. Executar npm ci, npm test e npm run dev. Abrir /power-garage.html. Aprovação visual pendente.

## Checklist

- [x] Cabeçalho com marca existente e headset. H1, subtítulo, quatro campos iniciais, campos técnicos condicionais, CTA e contato direto. Fichas com parâmetro produto preservam a escolha.
- [x] Grade em duas áreas no desktop. No celular, título, veículo, controles, formulário e benefícios em sequência. Frentes distintas para mouse, teclado e toque.
- [x] Executive Sedan de [Vinish](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adaptação existente com capô, cofre e rodas. Novos materiais, enquadramento e piso. Crédito também na página. O WebP local é uma captura do próprio WebGL para fallback. O vídeo Sport do arquivo trocaria o veículo e perderia a inspeção livre.
- [x] Removidos aro e pedestal. Reflexos aproximados no piso por shader, com duas fontes ancoradas nos faróis, sem espelhar todo o veículo. Sombras sob a carroceria e os quatro pneus. Luzes PMREM e verniz esmeralda. A entrada termina em cinco segundos de tempo visível.
- [x] Explorar veículo abre os comandos avançados e posiciona o foco no canvas. Abrir capô mantém mecanismo e bateria ilustrativos. Pausa, replay, órbita, teclado, recuperação de vista e preferência de movimento reduzido.
- [x] HOME com GSAP Timeline e ScrollTrigger em grupos. Navegação, formulários, títulos, listas, imagens, fichas, artigos, SOS e rodapé usam transições e animações CSS. A revelação por rolagem usa view() em navegadores compatíveis. Sem nova biblioteca.
- [x] Build gera 37 HTML e passa 21 testes. Browser smoke em 15 rotas e nove larguras, WhatsApp interceptado, consulta, SOS, fallback, axe. Teste de animação na entrada, arraste, capô, bateria e reset a 390 e 1440. Após ajuste de câmera manual e espaçamento dos controles, repetidos Node, teste de bordas em cinco larguras, poses e fluxo por toque em 390. As outras 36 rotas foram abertas a 1280 px com movimento habilitado, sem exceções JS.
- [ ] Validar em GPU e celular físicos. SwiftShader a 390 e 1440 px registrou 5,89 e 2,22 FPS médios no ensaio de entrada anterior ao ajuste manual. Nenhum quadro extra no segundo de repouso medido. Cerca de 111 chamadas e 137.958 triângulos na vista externa contra 124 e 140.772 anteriormente. Não extrapolar FPS de software para dispositivos.

## Comparação visual

Na referência o carro ocupa aproximadamente 61% da largura. Na captura de 1440 px ocupa cerca de 56%, com câmera frontal em três quartos, controle à direita e formulário à esquerda. A versão anterior ocupava aproximadamente 44%. A grade do Executive usa frisos verticais, as óticas e a linha do teto diferem e as reflexões são mais suaves do que na referência. A imagem recebida no chat foi usada para inspeção visual, sem arquivo disponível para montar a dupla original. O comparador offline no pacote apresenta a captura anterior e a nova e aceita a referência local sem envio. Não usar a fotografia como fundo.
