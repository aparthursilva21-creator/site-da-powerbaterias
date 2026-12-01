# Gate 0 · Auditoria da home BMW e do Power Garage

## Base de trabalho

- Repositório `aparthursilva21-creator/site-da-powerbaterias`.
- Base auditada `main` em `2a426661bf7d2365f5f30c93f38236bc5f9b38d0`, com checkout inicial limpo. A branch `feat/home-bmw-garage-cinematic-v2` parte desse commit.
- A branch anterior, `codex/power-baterias-cinematografico` em `5dfac420`, tem um commit exclusivo que desativa o filme. Está três commits atrás da `main` na comparação de histórico. A diferença de conteúdo entre esses dois refs está em `src/config.mjs`.
- O build usa `src/pages/`, `src/client/`, `src/styles/`, `src/data/` e `public/assets/`. `scripts/build.mjs` produz 37 páginas estáticas em `dist/`. Os HTMLs, scripts e versões antigas de Garage na raiz e em `assets/` ficam disponíveis no histórico como referência e rollback.

## Produção e risco de integração

A home pública retornou HTML com `assets/js/home.js`, o elemento `#hero-film` e fontes `home-cinematic.webm` e `home-cinematic.mp4`. A Garage pública usa `assets/js/garage.js` e o modelo `sport-sedan-hood.glb`. As rotas Home, Garage, SOS e Privacidade responderam com a arquitetura moderna. [Site público](https://aparthursilva21-creator.github.io/site-da-powerbaterias/)

O workflow de `2a42666` registrou publicação bem-sucedida do build. No momento da auditoria, a API de configuração do Pages ainda retornava o modo legado `main:/`, com erro na tentativa de build por branch. O HTML servido confirma a versão em uso. A divergência merece nova checagem na homologação do release. [Execução no GitHub Actions](https://github.com/aparthursilva21-creator/site-da-powerbaterias/actions/runs/46557378973)

O workflow atual valida PRs e alterações na `main`. O job de publicação exige `refs/heads/main`. A branch de trabalho tem como escopo a revisão da home. A mudança em produção depende de aprovação do proprietário.

## Inventário e reaproveitamento

| Ativo | Origem e condição |
| --- | --- |
| `public/assets/images/brand/power-logo-traced.svg` | Vetorização da marca enviada pela loja, reaproveitada do repositório. O verde no SVG é `#78cf3e`. |
| `hero.webp` | Conceito documentado como ImageGen, 1672 × 941 px, 121.844 bytes. |
| `hero-mobile.webp` | Reenquadramento conceitual, 900 × 675 px, 61.816 bytes. |
| `home-cinematic.webm` e `home-cinematic.mp4` | Experimento anterior com sedã genérico, rejeitado no briefing. Ambos têm 14 s, 896 × 504 px e 24 fps codificados por interpolação de 112 quadros originários a 8 fps. WebM VP9 de 464.451 bytes, cerca de 265 kb/s. MP4 H.264 de 979.046 bytes, cerca de 559 kb/s. O commit `5dfac420` registra o modo com filme desativado. |
| `public/assets/models/sport-sedan-hood.glb` | Sport Sedan de Vinish, com capô articulado adaptado no repositório. 4.180.996 bytes, rodas e luzes independentes, modelo ilustrativo genérico. [Origem](https://vinish.dev/free-3d-models/realistic-cars) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Manrope e Space Grotesk | Fontsource local sob SIL Open Font License. WOFF2 de 24.836 e 22.288 bytes no build auditado. |

As dependências de interface incluem Three.js 0.183.2 e GSAP 3.14.2. O build usa esbuild 0.27.3 e Node.js 22 ou mais recente. Header, links, CTAs, poster responsivo, componentes HTML e controle de mídia por preferência/visibilidade podem ser reaproveitados em `src/pages/home.mjs`, `src/styles/home.css`, `src/client/home.js` e `src/client/home-motion.js`.

As imagens existentes foram identificadas pelo histórico como conceitos criados para versões anteriores. O arquivo exato da BMW aprovada não estava entre os anexos recebidos. Nenhum GLB BMW com licença comercial documentada consta do repositório auditado.

## Power Garage · Riscos para os gates posteriores

- O retângulo tem origem no fundo opaco da cena (`0x121512`), no piso 36 × 36 e nas bordas e preenchimento de `src/styles/garage.css`. Em Gate 3, a correção precisa tratar alpha, piso/sombras e composição integrados à página. A câmera deve considerar a caixa conjunta de carro e plataforma para preservar o enquadramento.
- O `src/client/viewer.js` moderno já implementa GLTFLoader, OrbitControls, pivô do capô, cofre ilustrativo e fallback em perda de contexto. A montagem atual depende de um acionamento. A autorrotação de showroom precisa ser integrada posteriormente com suspensão por interação, visibilidade e movimento reduzido.
- O caso verde do Tracker LT 2023 Start-Stop em `src/data/compatibility.json` combina uma indicação específica da Moura MF60AD e manual com 12 V, 60 Ah e EFB. O registro ainda carece da documentação completa de CCA, dimensões do encaixe, polaridade e terminais exigida pelo novo briefing. Em Gate 4, um caso com lacunas deve exigir confirmação técnica. A visualização do encaixe é ilustrativa.
- A seleção, o cálculo e a mensagem WhatsApp atuais podem ser preservados em `src/client/garage.js` e nas páginas/dados modernos. As versões antigas incluem dados de demonstração e dependências de CDN, portanto o trabalho posterior deve integrar os atuais controles à nova cena.

## Baseline executada antes de editar

| Verificação | Resultado |
| --- | --- |
| `npm ci` com Node 24.22.3 e npm 11.19.1 | Seis pacotes instalados pelo lockfile. |
| `npm run build` e `npm test` | 37 páginas geradas e 15 testes aprovados. |
| Playwright offline no Chromium 156, com origem de teste no subdiretório do GitHub Pages | 15 rotas em nove larguras. Passaram reprodução e fallback do filme existente, movimento reduzido, Garage GLB, capô, redefinição e Power SOS. |
| axe-core 4.11.1 | Nenhuma violação detectada nas regras WCAG executadas em 15 rotas. |

O resultado valida o funcionamento da baseline. A aprovação visual da próxima home e as capturas do Gate 1 dependem da imagem fonte.

## Entrada do Gate 1

O próximo trabalho é montar uma única prévia estática a partir do arquivo exato da BMW já aprovado, com enquadramentos desktop e mobile, headline, navegação e CTAs em HTML. O vídeo experimental deve ficar fora dessa prévia. A aprovação segue por capturas reais do navegador antes do loop atmosférico.

Para o Gate 2, a composição prevista usa a imagem aprovada, máscaras de carro/piso e camadas de neblina e luz com oclusão. O efeito deve ser descrito como composição 2.5D quando essa for a técnica. Uma versão realmente 3D depende de modelo correspondente e autorização comercial e de adaptação. O GLB ideal tem materiais PBR, proporções validadas, malhas separadas para rodas e faróis, e pivô de capô e cofre detalhado se a cena exigir abertura. Para o perfil mobile, usar como ponto de partida uma malha exterior de até aproximadamente 100 mil triângulos e validar o orçamento no aparelho/perfil real, com LOD e compressão conforme necessário.
