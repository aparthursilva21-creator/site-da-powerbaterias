const prefersMotion = matchMedia('(prefers-reduced-motion: no-preference)');
let motionRequested = false;
function startMotion() {
  if (motionRequested || !prefersMotion.matches) return;
  motionRequested = true;
  import('./home-motion.js').catch(() => {});
}
function scheduleMotion() {
  requestAnimationFrame(() => {
    if ('requestIdleCallback' in window) requestIdleCallback(startMotion, { timeout: 1300 });
    else setTimeout(startMotion, 300);
  });
}
if (document.readyState === 'complete') scheduleMotion();
else addEventListener('load', scheduleMotion, { once: true });
prefersMotion.addEventListener('change', () => {
  if (document.readyState === 'complete') scheduleMotion();
});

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
