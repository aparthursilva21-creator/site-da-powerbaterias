# Fontes e aplicação
Consulta de trabalho, referência 31/12/2026. URLs e respostas em sources.log. Sem instalação de skills. Nenhuma skill específica de modelagem 3D, Playwright, acessibilidade ou GSAP estava habilitada no catálogo ou no repositório.

| Fonte | versão ou localização | uso |
|---|---|---|
| cloud-environment:cloud-environment-runtime | c7/cloud-environment-runtime SKILL.md | isolamento e portal HTTP 3000 |
| plugin-management:plugin-management | c5/plugin-management SKILL.md | limites da descoberta, nenhum provedor novo necessário |
| [GreenSock](https://github.com/greensock/gsap-skills/tree/main/skills) | gsap-core, gsap-performance, gsap-timeline, gsap-scrolltrigger, SKILL.md externos em leitura | orientação de timeline pausada, cancelamento e movimento reduzido. GSAP local 3.14.2. ScrollTrigger existente na HOME |
| [Three](https://threejs.org/docs/pages/WebGLRenderer.html) e [materiais](https://threejs.org/docs/pages/MeshPhysicalMaterial.html) | pacote local 0.183.2 | WebGL2, clear alpha, verniz e custo, viewer.js |
| [Khronos](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html) e [Vinish](https://vinish.dev/free-3d-models/realistic-cars) | glTF 2.0, CC BY 4.0 | unidades, nós e licença de adaptação comercial |
| [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) e [GSAP](https://gsap.com/docs/v3/GSAP/Timeline/kill()/) | documentação corrente | tempo visível, destruição da timeline |
| [WCAG](https://www.w3.org/TR/WCAG22/) e [Playwright](https://playwright.dev/python/docs/screenshots) | 2.2 e 1.62.0 | reflow, teclado, movimento, capturas |
| [Lighthouse](https://developer.chrome.com/docs/lighthouse/overview) e axe-core | 13.6.0 Apache-2.0 e 4.11.1 MPL-2.0 | instalados apenas em /tmp/power-tools com scripts desativados, sem alterar lockfile |
| Blender e Web Audio | 4.3.2 e MDN | manual Blender retornou 403, análise por malha e render local. Áudio apenas consultado, sem implementação |
