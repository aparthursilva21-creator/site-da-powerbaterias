# Power Baterias · Prévia BMW e Power Garage

Use Node 22 ou superior. Execute `npm ci`, `npm test` e `npm run dev`. Abra http://localhost:3000/ e /power-garage.html. Com Playwright instalado, execute `CHROMIUM_EXECUTABLE=/usr/bin/chromium python tests/browser_smoke.py http://localhost:3000/`. Adapte o caminho do Chromium ao sistema.

## Auditoria e direção

| Área | Base d26f20d | Intervenção | Verificação |
|---|---|---|---|
| Publicação | Build funcional | Manter scripts/build.mjs e public, sem editar HTML legado da raiz | dist/index.html e dist/power-garage.html |
| HOME | BMW estática | src/pages/home.mjs, client/home.js e styles/home.css sob src | Pausar, retomar, reduzir movimento e testar os dois recortes |
| Showroom | Sedã genérico acionado pelo usuário | viewer.js, garage.js e garage.css com carga por visibilidade e iluminação de estúdio | Conferir pneus, teto, foco e bordas |
| Motor | Capô articulado com face interna ausente | Forro e acabamento em viewer.js, cofre procedural em garage-engine-bay.js | Consultar, abrir, instalar e redefinir |
| Bateria | Corte didático parcial | battery-details.js compartilha detalhes entre cofre e battery-scene.js | Girar e abrir o corte |
| Consulta | Dados limitados | compatibility.js e garage.js separam evidência de encaixe e recomendação | Verificar motivo e mensagem do WhatsApp |

## Fotografia e animação

O preto da página e o verde da marca permanecem como base. A tomada de 12 segundos parte dos WebP hero-bmw e hero-bmw-mobile de public/assets/images, já versionados na branch. O elemento picture escolhe o enquadramento. A luz baixa, os faróis e reflexos ganham intensidade, uma máscara varre os realces da própria fotografia e a câmera volta à escala inicial. O movimento mantém o plano inteiro rígido. Ao trocar a foto, recalibrar as posições das luzes em .exposure e conferir os extremos do ciclo. O pôster continua disponível sem JavaScript. O filme experimental permanece desativado.

A procedência comercial da fotografia deve ser confirmada com o titular antes de publicar. Não havia original separado nem vídeos de referência disponíveis para comparar. A marca vetorizada e as fontes locais permanecem as do projeto.

## Cena ilustrativa

[Sport Sedan de Vinish](https://vinish.dev/free-3d-models/realistic-cars) sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), conforme registro no README. Preservar o crédito e a indicação da adaptação do capô. O GLB existente em public/assets/models foi mantido. Iluminação procedural com Three.js e acabamento em tempo de execução. Para trocar o carro, apontar data-model em src/pages/garage.mjs para o GLB autorizado, revisar nomes de peças, escala, pivô, recorte, bandeja e enquadramentos. A borda recortada do capô ainda apresenta irregularidades no close.

O motor e a bateria são ilustrações procedurais. A geometria aceita proporções, sem afirmar medidas ou rótulos de SKU. A instalação é uma demonstração manual independente da indicação elétrica. A consulta com o 3D ativo abre o capô. Na ausência de WebGL, a consulta continua no HTML.

## Critérios de aplicação

Tracker 2023 1.0 Turbo LT automático com Start-Stop permite testar Moura MF60AD, Heliar HEFB60HD e Moura M60GD. Verificar respectivamente indicação, confirmação e incompatibilidade. Para exibir encaixe físico sem recomendação, a fonte precisa documentar o vínculo physicalFitOnly. Não há caso real desse tipo cadastrado. O teste unitário usa uma amostra isolada. Não deduzir encaixe pela amperagem.
