import { action, icon, photo, wa } from '../shared.mjs';

const garageMessage = 'Olá! Gostaria de confirmar a compatibilidade de uma bateria pelo Power Garage e solicitar um orçamento.';
const consultButton = action(wa(garageMessage), 'Falar com um especialista', { external: true, icon: 'whatsapp' });
const select = (name, label, { placeholder = 'Selecione', optional = false, hidden = false } = {}) => `
  <label class="garage-field"${hidden ? ' hidden' : ''}>${label}
    <select name="${name}" ${optional ? '' : 'required'} disabled><option value="">${placeholder}</option></select>
  </label>`;

const garageForm = `
  <div class="garage-panel">
    <h2>Qual é o seu veículo?</h2>

    <p class="garage-progress" id="garage-data-status" role="status"></p>
    <form id="garage-consulta" aria-describedby="garage-data-status" hidden>
      <div class="garage-fields">
        ${select('type', 'Tipo de veículo')}
        ${select('brand', 'Marca')}
        ${select('model', 'Modelo')}
        ${select('year', 'Ano-modelo')}
        ${select('engine', 'Motorização', { hidden: true })}
        ${select('version', 'Versão ou câmbio', { hidden: true })}
        ${select('startStop', 'Sistema Start-Stop', { placeholder: 'Não sei informar', optional: true, hidden: true })}
        ${select('product', 'Bateria para comparar', { placeholder: 'Ver opções para o veículo', optional: true, hidden: true })}
      </div>
      <button class="button button--primary" type="submit" disabled>Consultar baterias <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h17m-7-7 7 7-7 7"/></svg></button>
    </form>
    <noscript><p>Ative o JavaScript para consultar a base. Você também pode confirmar a bateria por WhatsApp.</p>${consultButton}</noscript>
    <a class="expert" target="_blank" rel="noopener noreferrer" href="${wa(garageMessage)}">Fale com um especialista</a>
  </div>`;

const garageViewer = `
  <figure class="garage-viewer" data-viewer data-model="./assets/models/power-executive.glb">
    <div class="garage-stage">
      ${photo('./assets/images/garage-studio.webp', '', { className: 'garage-poster', width: 1200, height: 645, eager: true }).replace('<img ', '<img data-viewer-poster ')}
      <div class="studio-loader" data-loading hidden aria-hidden="true">Preparando o showroom<progress max="100"></progress></div>
      <div class="garage-canvas" data-viewer-canvas hidden></div>
      <button type="button" class="garage-stage-label" data-skip-reveal hidden>Pular apresentação</button>
      <button type="button" class="button button--secondary garage-viewer-start" data-viewer-start hidden>Explorar veículo</button>
    </div>
    <figcaption>
      <p class="garage-viewer-status muted" data-viewer-status role="status"></p>
      <div class="garage-viewer-controls" data-viewer-controls hidden>
        <button type="button" class="button button--secondary" data-explore aria-expanded="false">${icon('car')}Explorar veículo</button>
        <button type="button" class="button button--secondary" data-spin>Pausar</button>
        <button type="button" class="button button--secondary" data-viewer-reset>Vista inicial</button>
        <button type="button" class="button button--secondary" data-viewer-hood hidden>Abrir capô</button>
        <button type="button" class="button button--secondary" data-viewer-install hidden>Ver bateria</button>
      </div>
    </figcaption>
  </figure>`;

export const pages = [{
  path: 'power-garage.html',
  title: 'Power Garage | Consulte a bateria do seu veículo',
  description: 'Consulte referências técnicas de baterias automotivas e confirme a aplicação com a Power Baterias em Brasília.',
  styles: ['garage'],
  scripts: ['garage'],
  message: garageMessage,
  body: `

    <section class="section garage-section" aria-label="Consulta e visualização automotiva">
      <div class="wrap">
        <div class="garage-grid">
          <div class="garage-title"><h1>Power Garage</h1><p>A bateria certa para o seu veículo.</p></div>
          ${garageForm}
          ${garageViewer}
          <section class="garage-result" id="garage-result" aria-label="Resultado da consulta" tabindex="-1" hidden></section>
        </div>
        <div class="garage-benefits">
          <a href="#garage-consulta">${icon('shield')}Compatibilidade</a>
          <a href="./contato.html">${icon('headset')}Orientação especializada</a>
          <a href="${wa(garageMessage)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}Atendimento pelo WhatsApp</a>
        </div>
    <details class="garage-manual" id="veiculo-fora-da-base">
      <summary>Meu veículo não aparece na consulta</summary>
      <p class="muted">Informe marca, modelo, ano e motorização à equipe. Se possível, mencione a tecnologia e o código da bateria atual.</p>
      ${consultButton}
    </details>
      <p class="garage-caption muted">Sedã, cofre e bateria ilustrativos. A demonstração é independente da consulta de compatibilidade.</p>
      <p class="garage-credit muted" data-viewer-credit>
        Executive Sedan de <a href="https://vinish.dev/free-3d-models/" target="_blank" rel="noopener noreferrer">vinish.dev</a>,
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Carroceria, rodas e capô adaptados pelo Power Garage.
      </p>
        <details class="garage-legend">
          <summary>Como interpretar o resultado</summary>
          <dl>
            <div><dt>Compatível com seu veículo</dt><dd>Existe aplicação específica indicada por fonte técnica.</dd></div>
            <div><dt>Encaixa, mas não é a recomendada</dt><dd>Há confirmação de encaixe físico, sem indicação elétrica para o veículo.</dd></div>
            <div><dt>Necessita confirmação técnica</dt><dd>Há uma indicação parcial ou requisitos que precisam de conferência.</dd></div>
            <div><dt>Incompatível</dt><dd>Foi identificada uma divergência em um requisito documentado.</dd></div>
            <div><dt>Dados indisponíveis</dt><dd>A base ainda não oferece evidência suficiente para essa consulta.</dd></div>
          </dl>
        </details>
      </div>
    </section>`
}];
