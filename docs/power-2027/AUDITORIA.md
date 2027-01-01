# Gate A • Power Baterias 2027

Referência do briefing 31/12/2026. Repositório aparthursilva21-creator/site-da-powerbaterias. Árvore original limpa em 1c11ce8. Não há AGENTS.md nem skill local no projeto. Foram conferidos status, remoto sem credenciais, 187 commits alcançáveis, worktrees, arquivos rastreados, diferenças e histórico por caminho. O pacote de QA contém refs, tree e history. Outros projetos pessoais não foram fornecidos.

## Referências antes de editar
- 5dfac4203f4bc026a0e74ae2de1030972344ddaf	codex/power-baterias-cinematografico
- 1c11ce86142ef63e627e5209d64b46b6737f60ad	feat/garage-esmeralda
- e4e6fcf29a171d14a20ec85e1993152fb1d19eb4	feat/garage-executive-rebuild
- 9432caefec7013874f9c4bebb231e0e60c764c6d	feat/garage-showroom-3d
- 635b429932ffeb7b63f6a3d0f21f9d86685302da	feat/home-bmw-garage-cinematic-v2
- b0cdc41f281e18e850a21f9caa2558cc726b9b7c	main
- 0efab7f7fe5f0739d11cab67dba7ef74ca37cb0c	redesign-cinematico-v3

A base escolhida é feat/garage-esmeralda. São dois commits à frente e zero atrás da main. 590926b resolveu o fundo e a cor, 1c11ce8 acrescentou entradas de títulos e listas. Preservar os sete arquivos dessa diferença evita refazer a integração. A produção devolveu 200 para HOME, Garage e bundle do Garage. O SHA-256 do JS corresponde à main. A comparação do HTML do Garage mostrou diferença no ano de geração do rodapé. Pages continua em modo legacy, com workflow adicional para main. Nenhuma configuração tocada.

## Recuperação e dependências

- V01, V04 e guias de capô e Blender registram protótipos. assets, garage-v4, garage-v5 e HTML na raiz são históricos. 79e67be e 3c6e87e não contêm o ZIP autoral solicitado. HERO V06, POWER_MOTION e direção V3 orientam hierarquia e animação, sem restaurar a implementação antiga.
- SITE_V07, README, ROADMAP, LEIA-ME, auditoria e prévia BMW, SHOWROOM e tests/README foram confrontados com as fontes. O gerador scripts/build.mjs importa src/pages e empacota src/client e src/styles. dist é descartável. O texto antigo sobre HERO estático não descreve o ciclo em camadas de home.js. Não há vídeo configurado. Filme experimental e autorais preservados.
- 635b429 e dd560f4 consolidaram BMW, 9432cae refinou Sport, da932a6 introduziu Executive, cac4be7 suavizou verniz, 606edda integrou HOME e b0cdc41 protegeu fichas. Mantemos Executive, seu crédito e a geometria. O arquivo comprimido ocupa 2.262.348 bytes e não requer decoder extra. O custo observado aponta também para renderização e driver. Sem evidência de ganho líquido para Draco ou KTX2.
- Consulta usa dados locais e regras independentes de Three.js. A fábrica ilustrativa do cofre e o corte didático de seis células compartilham detalhes escuros em battery-details.js. Não identificamos alça branca confirmada nem mural original. Bloquear substituição até receber GLB, .blend, ZIP ou referência. Sem SFX. Sem alegação de aplicação específica.
- Papéis de auditoria em paralelo: battery recupera variantes, showroom mede GLB e licenças, consulta confere jornadas. Integração central e evidência em qa2027.

## Baseline e ordem de intervenção

Worktrees imutáveis em qa2027/main e verde, portas 3011 e 3012. npm ci precisou de cache gravável em /tmp/cache-power. npm test gerou 37 páginas e 19 aprovações em ambas. Chromium 156 com SwiftShader, sem GPU física. Evidências em shots, capture.log, public.log, nojs.log, perf-before.log e relatórios Lighthouse. O teste geral sob carga concorrente estourou o limite de 20 s na espera de WebGL. Registrar novamente em isolamento. As medições iniciais de laboratório com concorrência não representam aparelho real.

Na main, as extremidades internas da vista inicial tinham RGB (5,25,14) e (7,42,21) contra (5,5,5) do site. Fundo da cena colorido, piso de 36 m e painéis de wash projetavam luz até o limite. Manter alpha, fundo nulo e PMREM independente. O enquadramento antigo ampliava o palco. A base Executive já ganhou distância focal mais estreita e rodas trabalhadas. A captura não certifica realismo de marca.

Prioridades reversíveis: proteger composição, substituir o incremento contínuo de yaw e aro no tick por direção finita, revisar transições do cofre e fallback, corrigir sobreposições comerciais e testar rotas, foco, estado, custos e riscos. Não tocar em dados comerciais, GLBs ou dependências. Verificar regressões antes de recomendar qualquer integração.
Na base verde os dois pontos iniciais deram (5,5,5), mesma cor da página. Ver captura das duas versões em shots. A folha de recuperação distingue a fotografia Heliar SLI Tech das malhas, sem atribuir SKU à foto.

## Retorno do proprietário

A referência é a campanha da bateria gigante caindo do céu. O cenário do filme disponível e a fotografia Heliar não comprovam essa origem. Conferir no pacote de QA [as nove representações](../../recovery/baterias.png) e [as variantes por capacidade](../../recovery/variantes.png). O mural também permanece sem identificação. Para retomar, importar uma cópia do projeto de campanha com texturas vinculadas, registrar hash, autoria e licença e validar a alça branca e a etiqueta com o proprietário antes de trocar a fábrica atual.
