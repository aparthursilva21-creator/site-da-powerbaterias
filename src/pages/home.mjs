import { action, escape, icon, photo, site, wa } from '../shared.mjs';
import { batterySection } from './battery.mjs';

const intro = 'Baterias Heliar e Moura, instalação e testes. Consulte a aplicação para o seu veículo.';
const hasVideo = Boolean(site.heroVideo.webm || site.heroVideo.mp4);
const budget = wa('Olá, Power Baterias! Gostaria de consultar opções de bateria e solicitar um orçamento.');

function heroVideo() {
  if (!hasVideo) return '';
  const { webm, mp4, mobileWebm, mobileMp4 } = site.heroVideo;
  return `<video id="hero-film" class="hero-video" width="896" height="504" muted loop playsinline preload="none" aria-hidden="true"
    data-webm="${escape(webm ?? '')}" data-mp4="${escape(mp4 ?? '')}"
    data-mobile-webm="${escape(mobileWebm ?? '')}" data-mobile-mp4="${escape(mobileMp4 ?? '')}"></video>`;
}

function heroFilmControls() {
  return `<a class="hero-film-label" href="./assets/videos/home-cinematic-creditos.txt" target="_blank" rel="noopener noreferrer" aria-label="Créditos do filme 3D ilustrativo">Filme 3D ilustrativo</a>
  <p class="hero-sr" id="hero-film-description">A câmera se aproxima de um sedã parado em uma garagem escura. Os faróis e o painel oscilam. Com névoa discreta atrás do veículo, o capô abre para mostrar a bateria encaixando no cofre. Os faróis voltam a acender e o carro sai da garagem. O filme é silencioso.</p>
  <button class="hero-film-button" type="button" data-film-play aria-controls="hero-film" aria-describedby="hero-film-description" hidden>
    <span class="hero-play-icon">${icon('play')}</span>
    <span class="hero-pause-icon">${icon('pause')}</span>
    <span class="hero-film-button-text" data-film-label>Reproduzir filme</span>
  </button>
  <button class="hero-film-button hero-film-replay" type="button" data-film-replay aria-controls="hero-film" aria-label="Reiniciar filme" title="Reiniciar filme" hidden>${icon('replay')}</button>
  <span data-film-status role="status" hidden></span>`;
}

export const pages = [{
  path: 'index.html',
  title: 'Power Baterias | Baterias automotivas em Brasília',
  description: 'Baterias Heliar e Moura em Samambaia Norte, Brasília. Consulte a aplicação no Power Garage e fale com a equipe para instalação, testes e atendimento emergencial.',
  styles: ['home', 'battery'],
  scripts: ['home', 'battery'],
  image: './assets/images/loja/fachada-entrada.webp',
  body: `
<section class="hero" aria-labelledby="home-title">
  <div class="hero-media">
    <div class="exposure">
    <picture>
      <source media="(max-width: 940px)" srcset="./assets/images/loja/fachada-frontal.webp" width="1200" height="1600">
      <img src="./assets/images/loja/fachada-entrada.webp" width="1200" height="1600" alt="Fachada da Power Baterias em Samambaia Norte, com a placa Heliar e a entrada da loja" fetchpriority="high" decoding="async">
    </picture>
    </div>
    ${heroVideo()}
  </div>
  <button class="scene-toggle" type="button" hidden aria-label="Pausar animação da fachada">${icon('pause')}</button>
  <div class="hero-veil"></div>
  <div class="wrap hero-main">
    <div class="hero-content">
      <p class="hero-kicker">${icon('pin')}<span>Power Baterias · Samambaia Norte / DF</span></p>
      <h1 id="home-title">Seu carro<br><em>não pode parar.</em></h1>
      <p class="lede">${intro}</p>
      <div class="actions hero-actions">
        ${action('./power-garage.html', 'Encontrar minha bateria', { icon: 'bolt' })}
        ${action('./power-sos.html', 'Meu carro não liga', { variant: 'outline', icon: 'car' })}
      </div>
    </div>
    <ul class="hero-benefits" aria-label="Serviços e informações da loja">
      <li><a href="./baterias.html">${icon('shield')}<span>Baterias<br>Heliar e Moura</span></a></li>
      <li><a href="./power-sos.html">${icon('phone')}<span>Atendimento<br>especializado</span></a></li>
      <li><a href="./servicos.html">${icon('wrench')}<span>Instalação<br>e testes</span></a></li>
      <li><a href="./contato.html">${icon('pin')}<span>Loja em<br>Samambaia</span></a></li>
    </ul>
    ${hasVideo ? `<div class="hero-note">${heroFilmControls()}</div>` : ''}
  </div>
</section>

<section class="section home-editorial">
  <div class="wrap home-editorial-grid">
    <div class="home-copy" data-reveal>
      <p class="kicker">A Power Baterias</p>
      <h2>Mais que energia.<br><em>Movimento.</em></h2>
      <p class="lede">Seu veículo precisa de confiança em cada partida. A Power Baterias oferece soluções automotivas com atendimento especializado, produtos de qualidade e orientação para encontrar a bateria adequada.</p>
      <a class="text-link" href="./sobre.html">Conhecer a Power Baterias</a>
    </div>
    <figure class="home-install">
      ${photo('./assets/images/loja/heliar-america-expositor-1.jpg', 'Baterias Heliar e América nas prateleiras da Power Baterias', { width: 1200, height: 1600 })}
      <figcaption>Power Baterias · Samambaia Norte</figcaption>
    </figure>
  </div>
</section>

${batterySection()}

<section class="section home-brands">
  <div class="wrap">
    <div class="home-brands-heading">
      <div class="home-copy" data-reveal><p class="kicker">Marcas e baterias</p><h2>Conheça as linhas.</h2></div>
      ${action('./baterias.html', 'Conhecer baterias', { variant: 'outline' })}
    </div>
    <div class="brand-lines">
      <div class="brand-line">
        <div class="brand-line-copy"><h3>Heliar</h3><p>Confira no catálogo as tecnologias e especificações publicadas pelo fabricante.</p><a class="text-link" href="./baterias.html?marca=Heliar">Explorar Heliar</a></div>
        ${photo('./assets/images/loja/heliar-he60dd-frente.jpg', 'Bateria Heliar HE60DD no expositor', { width: 1200, height: 1600, className: 'brand-photo' })}
      </div>
      <div class="brand-line brand-line--moura">
        <div class="brand-line-copy"><h3>Moura</h3><p>Explore as linhas convencionais, EFB e AGM e consulte a aplicação adequada.</p><a class="text-link" href="./baterias.html?marca=Moura">Explorar Moura</a></div>
        ${photo('./assets/images/loja/moura-efb-frame-frontal.jpg', 'Detalhe da embalagem de uma bateria Moura EFB', { width: 576, height: 1024, className: 'brand-photo' })}
      </div>
    </div>
    <div class="actions brand-actions">${action('./power-garage.html', 'Consultar compatibilidade', { variant: 'outline' })}${action(budget, 'Solicitar orçamento', { external: true, icon: 'whatsapp' })}</div>
  </div>
</section>

<section class="home-garage">
  ${photo('./assets/images/garage-studio.webp', '', { width: 1200, height: 645, className: 'home-garage-image' })}
  <div class="wrap home-garage-inner">
    <div class="home-copy" data-reveal><p class="kicker">Power Garage</p><h2>A bateria certa para o seu veículo.</h2><p class="lede">Consulte as aplicações documentadas e envie os dados do veículo para confirmar a escolha com a equipe.</p>${action('./power-garage.html', 'Entrar no Power Garage', { icon: 'battery' })}</div>
    <span class="home-garage-caption">Visualização ilustrativa</span>
  </div>
</section>

<section class="section home-services">
  <div class="wrap">
    <div class="home-copy" data-reveal><p class="kicker">Serviços</p><h2>Da escolha à instalação.</h2></div>
    <ul class="home-service-list">
      ${[site.services[1], site.services[2], site.services[4], site.services[3]].map((service, index) => `<li>${icon(['wrench', 'shield', 'battery', 'bolt'][index])}<div><h3>${escape(service.title)}</h3><p>${escape(service.description)}</p></div></li>`).join('')}
    </ul>
    ${action('./servicos.html', 'Ver todos os serviços', { variant: 'outline' })}
  </div>
</section>

<section class="home-location">
  <div class="wrap grid-2">
    <div class="home-copy"><p class="kicker">A loja</p><h2>Power Baterias em Samambaia Norte.</h2><address>${escape(site.address)}<br>CEP ${escape(site.postalCode)}</address></div>
    <div class="home-location-actions">
      ${site.verifiedRating ? `<p>${escape(site.verifiedRating.stars)} estrelas · ${escape(site.verifiedRating.count)} avaliações no Google</p>` : ''}
      ${action(site.googleBusinessUrl || site.mapsUrl, 'Ver no Google Maps', { variant: 'outline', external: true, icon: 'pin' })}
      ${action('./contato.html', 'Contato e localização')}
    </div>
  </div>
</section>`
}];
