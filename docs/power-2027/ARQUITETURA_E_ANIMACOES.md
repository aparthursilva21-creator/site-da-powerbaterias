# Contratos do Garage

O gerador scripts/build.mjs compõe src/pages, estilos e módulos cliente. Editar fontes e executar npm test. Não editar dist ou espelhar alterações em assets legados. A seleção comercial permanece independente do WebGL. A HOME solicita a imagem adequada ao breakpoint de 940 px e só solicita a animação editorial ao se aproximar da seção, com movimento permitido.

## Movimento e propriedade dos recursos

- src/client/garage-director.js fornece playback e reveal em segundos visíveis. Alterar os intervalos mantendo extremos suaves e atualizar os testes de relógio. O relógio suspende avanço quando inativo.
- src/client/viewer.js controla carregamento, OrbitControls, câmera, iluminação e uma transição GSAP por vez. REVEAL termina em SHOWROOM_IDLE. A inspeção manual usa MANUAL_INSPECT. HOOD_APPROACH leva a ENGINE_OVERVIEW ou BATTERY_INSPECT. RETURNING retorna ao estúdio. Reapresentar reposiciona antes de reiniciar. Ao cancelar, preservar a pose corrente e eliminar a timeline anterior. Resize recalcula a pose. Distâncias mínimas de 0,65 da extensão no exterior e 0,31 na instalação.
- Redesenhar em mudança de câmera, luz, visibilidade ou transição. O ambiente de reflexão permanece separado de scene.background. O descarte encerra controles, geometria, materiais, ambiente, sombra e renderer. Preservar restauração por cache de navegação. Falhas mantêm o pôster e a consulta.
- src/client/garage-engine-bay.js mantém a bandeja, suportes, cabos e terminais. A dobradiça desloca a origem e compensa a malha fechada. A abertura começa com 1,04 s de aproximação, destrava em 0,22 s e eleva em 1,36 s. A instalação interpola zoom, assentamento e conexão. Confirmar polos no referencial da bateria após aplicar sua rotação. Não inferir compatibilidade pelas posições ilustrativas.

## Autoria

Para refazer a malha usar scripts/prepare-executive.py e a fonte com hash documentada em [SHOWROOM](../SHOWROOM.md). Preservar créditos de Vinish, superfícies separadas, escala e unidades. Repetir a verificação BVH de hinge.py e as capturas antes de substituir o arquivo. O GLB comprimido existente continua intacto. A demonstração didática e o cofre têm propósitos distintos. Aguardar o original da campanha para mapear alça, etiqueta, polos e permissões de reutilização, inclusive em peças publicitárias.
