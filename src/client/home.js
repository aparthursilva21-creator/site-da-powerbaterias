const prefersMotion = matchMedia('(prefers-reduced-motion: no-preference)');
let motionRequested = false;
function startMotion() {
  if (navigator.connection?.saveData || motionRequested || !prefersMotion.matches) return;
  motionRequested = true;
  import('./home-motion.js').catch(() => {});
}
// The hero uses Web Animations. Defer GSAP until the editorial section
// actually approaches the viewport, even on a fast connection.
const editorial = document.querySelector('[data-reveal]');
if (editorial && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      startMotion();
      if (motionRequested) observer.disconnect();
    }
  }, { rootMargin: '100px' });
  observer.observe(editorial);
  const refresh = () => {
    if (!motionRequested) {
      observer.unobserve(editorial);
      observer.observe(editorial);
    }
  };
  prefersMotion.addEventListener('change', refresh);
  navigator.connection?.addEventListener('change', refresh);
}

const video = document.querySelector('#hero-film');
if (video) {
  const controls = document.querySelector('.hero-note');
  const play = controls.querySelector('[data-film-play]');
  const replay = controls.querySelector('[data-film-replay]');
  const label = play.querySelector('[data-film-label]');
  const status = controls.querySelector('[data-film-status]');
  const connection = navigator.connection;
  const slowConnections = new Set(['slow-2g', '2g', '3g']);
  let intention = 'autoplay';
  let visibility = 0;
  let autoplayReady = false;
  let sources;
  let nextSource = 0;
  let failed = false;

  function renderButton() {
    const playing = !video.paused && !video.ended && !failed;
    play.toggleAttribute('data-playing', playing);
    label.textContent = playing ? 'Pausar filme'
      : video.currentTime > 0 ? 'Continuar filme' : 'Reproduzir filme';
  }

  function showPoster() {
    failed = true;
    video.pause();
    video.classList.remove('is-visible');
    video.removeAttribute('src');
    video.load();
    play.disabled = true;
    replay.hidden = true;
    status.textContent = 'O filme está indisponível. A imagem da campanha continua disponível.';
    status.hidden = false;
    renderButton();
  }

  function loadNextSource() {
    if (!sources) {
      const mobile = matchMedia('(max-width: 940px)').matches;
      sources = [
        [mobile && video.dataset.mobileWebm || video.dataset.webm, 'video/webm; codecs="vp9"'],
        [mobile && video.dataset.mobileMp4 || video.dataset.mp4, 'video/mp4']
      ].filter(([url, type]) => url && video.canPlayType(type));
    }
    const source = sources[nextSource++];
    if (!source) {
      showPoster();
      return false;
    }
    video.src = source[0];
    video.load();
    return true;
  }

  function synchronize() {
    const allowAutoplay = autoplayReady && visibility >= .25 && prefersMotion.matches &&
      !connection?.saveData && !slowConnections.has(connection?.effectiveType);
    const shouldPlay = !failed && !document.hidden && visibility > 0 &&
      (intention === 'manual' || (intention === 'autoplay' && allowAutoplay));

    if (!shouldPlay) {
      video.pause();
      return;
    }
    if (!video.getAttribute('src') && !loadNextSource()) return;
    if (!video.paused) return;

    const source = video.src;
    video.play().catch(error => {
      if (source !== video.src || error.name === 'AbortError' || video.error) return;
      if (error.name === 'NotAllowedError') {
        intention = 'paused';
        renderButton();
      } else if (loadNextSource()) {
        synchronize();
      }
    });
  }

  play.hidden = false;
  video.muted = true;
  play.addEventListener('click', () => {
    intention = video.paused ? 'manual' : 'paused';
    synchronize();
  });
  replay.addEventListener('click', () => {
    video.currentTime = 0;
    intention = 'manual';
    synchronize();
  });
  video.addEventListener('loadedmetadata', () => { replay.hidden = false; });
  video.addEventListener('playing', () => {
    video.classList.add('is-visible');
    renderButton();
  });
  video.addEventListener('pause', renderButton);
  video.addEventListener('error', () => {
    video.classList.remove('is-visible');
    if (!failed && loadNextSource()) synchronize();
  });

  document.addEventListener('visibilitychange', synchronize);
  connection?.addEventListener?.('change', synchronize);
  prefersMotion.addEventListener('change', () => {
    if (!prefersMotion.matches) {
      if (intention === 'manual') intention = 'paused';
      video.classList.remove('is-visible');
    }
    synchronize();
  });
  const observer = new IntersectionObserver(([entry]) => {
    visibility = entry.isIntersecting ? entry.intersectionRatio : 0;
    synchronize();
  }, { threshold: [0, .25] });
  observer.observe(video);

  function enableAutoplay() {
    requestAnimationFrame(() => {
      autoplayReady = true;
      synchronize();
    });
  }
  if (document.readyState === 'complete') enableAutoplay();
  else addEventListener('load', enableAutoplay, { once: true });
}

const stage = document.querySelector('.exposure');
const toggle = document.querySelector('.scene-toggle');
if (stage && toggle && !video && stage.animate && 'IntersectionObserver' in window) {
  let visible = false;
  let paused = false;
  let sequence = [];
  const cycle = { duration: 14000, iterations: Infinity };
  function compose() {
    // Movimento rígido da câmera. O recorte móvel só altera a luz refletida.
    const photo = stage.querySelector('img');
    const reflection = photo.cloneNode();
    reflection.alt = '';
    reflection.src = photo.currentSrc || photo.src;
    reflection.className = 'body-glint';
    reflection.setAttribute('aria-hidden', 'true');
    stage.querySelector('picture').after(reflection);
    // Each track shares a clock. The end matches the first frame, including the floor.
    const track = (element, frames) => element.animate(
      frames.map(([offset, values]) => ({ offset, easing: 'ease-in-out', ...values })), cycle
    );
    const light = (element, levels) => track(element, levels.map(([time, opacity]) => [time, { opacity }]));
    const wide = { transform: 'scale(1)' };
    sequence = [
      track(stage, [
        [0, wide], [.54, { transform: 'translate(-1%, -.45%) scale(1.078)' }], [1, wide]
      ]),
      light(photo, [[0,.57],[.2,.94],[.35,1],[.82,1],[1,.57]]),
      track(reflection, [
        [0,{maskPosition:'100% 0',opacity:0}], [.12,{maskPosition:'85% 0',opacity:.28}],
        [.53,{maskPosition:'0% 0',opacity:.22}], [.6,{maskPosition:'0% 0',opacity:0}],
        [1,{maskPosition:'100% 0',opacity:0}]
      ]),
      light(stage.querySelector('.headlights'), [[0,0],[.12,0],[.18,.92],[.26,.52],[.8,.48],[1,0]]),
      light(stage.querySelector('.wet-floor'), [[0,0],[.12,0],[.19,.82],[.28,.5],[.8,.45],[1,0]]),
      track(stage.querySelector('.mist'), [
        [0,{opacity:0,translate:'-7% 3%'}],[.42,{opacity:.74,translate:'0% 0%'}],
        [1,{opacity:0,translate:'6% -4%'}]
      ]),
      track(stage.querySelector('.low-fog'), [
        [0,{opacity:0,translate:'9% 0%'}],[.62,{opacity:.64,translate:'0% 0%'}],
        [1,{opacity:0,translate:'-9% 0%'}]
      ])
    ];
    return reflection;
  }
  let overlay;
  function sync() {
    const enabled = prefersMotion.matches && !navigator.connection?.saveData;
    toggle.hidden = !enabled;
    if (!enabled) {
      sequence.forEach(track => track.cancel());
      overlay?.remove();
      sequence = [];
      return;
    }
    if (!sequence.length && visible) overlay = compose();
    for (const track of sequence) {
      if (paused || !visible || document.hidden) track.pause();
      else track.play();
    }
  }
  stage.querySelector('img').addEventListener('load', event => {
    if (overlay) overlay.src = event.target.currentSrc;
  });
  toggle.addEventListener('click', () => {
    paused = !paused;
    toggle.classList.toggle('paused', paused);
    toggle.setAttribute('aria-label', (paused ? 'Retomar' : 'Pausar') + ' animação da BMW');
    sync();
  });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(stage);
  document.addEventListener('visibilitychange', sync);
  prefersMotion.addEventListener('change', sync);
  navigator.connection?.addEventListener('change', sync);
}
