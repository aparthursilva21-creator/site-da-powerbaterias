import { photo, icon, action, wa } from '../shared.mjs';

export function batterySection() {
  return `<section class="battery-section section" aria-labelledby="battery-title" data-battery>
    <div class="wrap battery-layout">
      <div class="battery-explainer">
        <p class="kicker">Por dentro da bateria</p>
        <h2 id="battery-title">O que acontece<br> antes da partida.</h2>
        <p>Uma bateria automotiva de chumbo-ácido de 12 V tem seis células ligadas em série. Na partida, elas fornecem corrente ao motor de arranque pelos terminais.</p>
        <div class="battery-parts">
          <details><summary>Terminais e tampa</summary><p>Os polos positivo e negativo conectam a bateria ao circuito do veículo. A tampa protege e fecha o conjunto de células.</p></details>
          <details><summary>Placas e separadores</summary><p>Dentro de cada célula, placas positivas e negativas alternam-se com separadores porosos. Os separadores evitam o contato direto entre as placas e permitem a passagem de íons.</p></details>
          <details><summary>Eletrólito e caixa</summary><p>A solução de água e ácido sulfúrico permite o transporte de íons durante a carga e a descarga. A caixa isola e protege as células.</p></details>
        </div>
        ${action(wa('Olá, Power Baterias! Gostaria de confirmar qual modelo é adequado ao meu veículo.'), 'Consultar aplicação no WhatsApp', { external: true, variant: 'secondary' })}
        <p class="battery-reference">Fontes <a href="https://www.moura.com.br/blog/como-funciona-uma-bateria" target="_blank" rel="noopener noreferrer">Moura</a> e <a href="https://www.interstatebatteries.com/support/glossary" target="_blank" rel="noopener noreferrer">Interstate Batteries</a>.</p>
      </div>
      <div class="battery-visual">
        <figure class="battery-figure">
          <div class="battery-stage">
            ${photo('./assets/images/linhas/heliar-he60dd.webp', 'Imagem ilustrativa da bateria Heliar HE60DD', { className: 'battery-poster', width: 1200, height: 900 })}
            <div class="battery-canvas" aria-hidden="true"></div>
          </div>
          <figcaption>Imagem ilustrativa da Heliar HE60DD. O corte 3D é didático e não representa a construção específica deste modelo.</figcaption>
        </figure>
        <div class="battery-controls">
          <button type="button" class="button button--secondary" data-battery-load hidden>${icon('battery')} Explorar em 3D</button>
          <div class="battery-interaction" hidden>
            <button type="button" class="button button--secondary" data-cycle>Desmontar e remontar</button>
            <label for="battery-separation">Separação das peças</label>
            <input id="battery-separation" type="range" min="0" max="100" step="1" value="0" aria-valuetext="Montada">
            <label for="battery-rotation">Girar bateria</label>
            <input id="battery-rotation" type="range" min="-180" max="180" step="1" value="0" aria-valuetext="0 graus">
            <button type="button" class="button button--secondary" data-battery-scroll aria-pressed="false" hidden>Acompanhar rolagem</button>
          </div>
          <p class="battery-status" role="status"></p>
        </div>
      </div>
    </div>
  </section>`;
}
