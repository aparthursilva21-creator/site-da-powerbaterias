import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import { buildTurntable, loadSedan, studioRig, detailFront } from './showroom.js';
import { buildEngineBay, buildBattery, updateBayClip } from './garage-engine-bay.js';

const heading = new THREE.Vector3(1.18, .137, 1.06).normalize();
const orbitInstructions = 'Arraste para girar ou use a pinça para aproximar. Com teclado, use as setas e as teclas + e −.';

function disposeObject(root) {
  const resources = new Set();
  root.traverse(object => {
    if (object.geometry) resources.add(object.geometry);
    if (!object.material) return;
    for (const material of [object.material].flat()) {
      resources.add(material);
      for (const value of Object.values(material)) {
        if (value?.isTexture) resources.add(value);
      }
    }
  });
  for (const resource of resources) resource.dispose();
}

// Telescoping supports are defined in the body frame. The upper sockets move
// with the hood while the lower sockets stay on the inner fenders.
function hoodSupports(car, hood) {
  const assembly = new THREE.Group();
  const barrel = new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: .67, roughness: .35 });
  const piston = new THREE.MeshStandardMaterial({ color: 0xbac2ce, metalness: .86, roughness: .22 });
  const up = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();
  const joints = [-1, 1].map(side => {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.31,12), barrel);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.006,.006,1,12), piston);
    assembly.add(tube, shaft);
    return { tube, shaft, base: new THREE.Vector3(side*.603,.79,1.69), side };
  });
  car.add(assembly);
  assembly.visible = false;
  return () => {
    assembly.visible = Math.abs(hood.rotation.x) > .01;
    for (const {tube, shaft, base, side} of joints) {
      direction.set(side*.603,-.031,.346).applyQuaternion(hood.quaternion).add(hood.position).sub(base);
      const length = direction.length();
      direction.normalize();
      tube.quaternion.setFromUnitVectors(up,direction);
      shaft.quaternion.copy(tube.quaternion);
      tube.position.copy(base).addScaledVector(direction,.155);
      shaft.scale.y = length-.30;
      shaft.position.copy(base).addScaledVector(direction,(length+.30)/2);
    }
  };
}

function studio(scene, renderer, floorHeight) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = studioRig();
  const environment = pmrem.fromScene(room, .02, .1, 100, { size: renderer.shadowMap.enabled ? 256 : 128 });
  disposeObject(room);
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .64;
  scene.background = new THREE.Color(0x0c1012);
  scene.fog = new THREE.Fog(0x0c1012, 14, 25);
  scene.add(new THREE.HemisphereLight(0xdbe4e0, 0x545963, 1.33));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(5, 7, -1);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = .028;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .5, far: 20 });
  const rim = new THREE.DirectionalLight(0xabffc8, 1.15);
  rim.position.set(-5, 1.3, -1.5);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 36),
    new THREE.MeshLambertMaterial({ color: 0x090c0e })
  );
  floor.rotateX(-Math.PI / 2);
  floor.position.y = floorHeight - .112;
  floor.receiveShadow = true;
  // Penumbra under the chassis keeps the tyres grounded even at grazing angles.
  const contact = document.createElement('canvas');
  contact.width = contact.height = 128;
  const ctx = contact.getContext('2d');
  const shade = ctx.createRadialGradient(64, 64, 20, 64, 64, 64);
  shade.addColorStop(0, '#000');
  shade.addColorStop(.58, '#000c');
  shade.addColorStop(1, '#0000');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 7.1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(contact), transparent: true, depthWrite: false }));
  shadow.rotateX(-Math.PI / 2);
  shadow.position.y = floorHeight + .002;
  // Wheel centres come from the four GLB nodes (x ±.8144, z ±1.49).
  const footprint = new THREE.PlaneGeometry(.62,.96);
  for (const x of [-.8144,.8144]) {
    for (const z of [-1.49,1.49]) {
      const patch = new THREE.Mesh(footprint,shadow.material);
      patch.position.set(x,z,.001);
      shadow.add(patch);
    }
  }
  scene.add(shadow);
  const bayLight = new THREE.SpotLight(0xffffff, 0, 8, .5, .55, 2);
  bayLight.position.set(1, 3.2, 3.8);
  bayLight.target.position.set(.25, .5, 1.6);
  scene.add(key, rim, floor, bayLight, bayLight.target);
  return { environment, key, bayLight, shadow, rim };
}

export async function mountViewer(viewer) {
  const stage = viewer.querySelector('[data-viewer-canvas]');
  const start = viewer.querySelector('[data-viewer-start]');
  const poster = viewer.querySelector('[data-viewer-poster]');
  const status = viewer.querySelector('[data-viewer-status]');
  const buttons = viewer.querySelector('[data-viewer-controls]');
  const reset = viewer.querySelector('[data-viewer-reset]');
  const hoodButton = viewer.querySelector('[data-viewer-hood]');
  const installButton = viewer.querySelector('[data-viewer-install]');
  const credit = viewer.querySelector('[data-viewer-credit]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const spin = viewer.querySelector('[data-spin]');
  const compact = matchMedia('(max-width: 768px)').matches || navigator.hardwareConcurrency <= 4;
  const renderer = new THREE.WebGLRenderer({ antialias: !compact, powerPreference: 'high-performance' });
  const gl = renderer.getContext();
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const software = debug && /swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const economical = compact || software;
  // Supersample small canvases without MSAA only when the scene settles.
  const fullScale = software || compact ? 1.65 : Math.min(devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(fullScale);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = !economical;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  const canvas = renderer.domElement;
  canvas.className = 'garage-viewer-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Sedã ilustrativo em 3D. Use as setas para girar e mais ou menos para aproximar ou afastar.');
  canvas.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown + -');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, .08, 80);
  let controls, resizeObserver, visibilityObserver, animation, lighting;
  let visible = true;
  let disposed = false;
  let request = 0, pendingFrame = null;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(request);
    if (pendingFrame) gl.deleteSync(pendingFrame);
    listeners.abort();
    resizeObserver?.disconnect();
    visibilityObserver?.disconnect();
    animation?.kill();
    controls?.dispose();
    disposeObject(scene);
    lighting?.environment.dispose();
    lighting?.key.shadow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  try {
    const loader = new GLTFLoader();
    const modelUrl = new URL(viewer.dataset.model, location.href);
    const meter = viewer.querySelector('[data-loading] progress');
    const asset = await loadSedan(loader, modelUrl.href, percent => {
      meter.value = percent;
      status.textContent = 'Carregando estúdio 3D… ' + percent + '%';
    });
    meter.value = 100;
    status.textContent = 'Preparando materiais e iluminação…';
    const car = asset.scene;
    scene.add(car);
    const bounds = new THREE.Box3().setFromObject(car);
    if (bounds.isEmpty()) throw new Error('O modelo não possui geometria.');
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const extent = Math.max(size.x, size.y, size.z);
    const hood = car.getObjectByName('Hood');
    const hoodBase = hood?.rotation.x ?? 0;
    const paint = new THREE.MeshPhysicalMaterial({
      color: 0x0c1017, metalness: .46, roughness: .39,
      clearcoat: .26, clearcoatRoughness: .32, specularIntensity: .48
    });

    const lamps = new Set();
    car.traverse(mesh => {
      const material = mesh.material;
      if (!material) return;
      if (material.name === 'Paint_Blue') {
        mesh.material = paint;

      }
      if (material.name === 'Glass') {
        material.roughness = .21;
        material.opacity = .35;
        material.color.set(0x101b25);
        material.depthWrite = false;
      }
      if (material.name.startsWith('Alloy')) {
        material.color.set(0x393f47);
        material.metalness = .84;
        material.roughness = .26;
      }
      if (material.name === 'Plate') {
        material.map = null;
        material.color.set(0x141619);
      }
      if (material.name === 'Mesh_Square') material.color.set(0x111417);
      if (material.name === 'Chrome') {
        material.color.set(0x777d85);
        material.roughness = .24;
      }
      if (material.name === 'Caliper_Grey') material.color.set(0x932a1b);
      if (['Tyre','Tread_Car','Sidewall'].includes(material.name)) {
        material.roughness = .83;
        material.metalness = 0;
      }
      if (['Seat','Seat_Insert','Headliner','Trim','Wood','Skin'].includes(material.name)) {
        material.color.set(0x383c42);
        material.roughness = .72;
      }

      if (material.name === 'LED_Red') material.emissive.set(0xcb0c05);
      if (['LED','Projector'].includes(material.name)) lamps.add(material);
      if (economical && material.normalMap && /Seat|Carpet|Trim|Skin/.test(material.name)) material.normalMap = null;
      if (material.name === 'LED') material.emissive.set(0xddeaff).multiplyScalar(2);
      if (material.name === 'Projector') material.emissive.set(0xa5cbfa).multiplyScalar(1.6);
    });
    const lightProjectors = detailFront(car);
    // The GLB only provides the outward-facing skin. Line its reverse with insulation.
    if (hood?.isMesh) {

      const lining = new THREE.Mesh(hood.geometry, new THREE.MeshStandardMaterial({
        color: 0x141619, roughness: .94, side: THREE.BackSide
      }));
      lining.position.y = -.006;
      hood.add(lining);
    }
    const struts = hood && hoodSupports(car, hood);
    const bay = hood && buildEngineBay();
    if (bay) {
      car.add(bay);
      bay.visible = false;
      updateBayClip(bay);
    }
    car.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = !object.material.isShaderMaterial;
      object.receiveShadow = true;
    });
    lighting = studio(scene, renderer, bounds.min.y - .002);
    controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minPolarAngle = .16;
    controls.maxPolarAngle = 1.53;
    controls.minDistance = extent * .28;
    controls.maxDistance = extent * 4;
    controls.rotateSpeed = .68;
    // The base supports the tyre footprint, leaving the bumper overhang visible.
    const radius = 2.33;
    const table = buildTurntable(scene, bounds.min.y - .002, radius);
    function illuminate(amount) {
      table.illuminate(amount);
      lightProjectors(THREE.MathUtils.smoothstep(amount, .28, .96));
      lighting.rim.intensity = 0.16 * amount;
      lighting.key.intensity = .26 + 1.38 * amount;
      scene.environmentIntensity = .15 + .49 * amount;
      for (const lamp of lamps) lamp.emissiveIntensity = 2.4 * THREE.MathUtils.smoothstep(amount, .28, .96);
    }
    const defaultTarget = new THREE.Vector3(center.x, bounds.min.y + size.y * .452, center.z);
    const openTarget = new THREE.Vector3(0, .88, 1.46);
    const installTarget = new THREE.Vector3(.36, .66, 1.69);
    const bayDirection = new THREE.Vector3(.24, .81, .7).normalize();
    const openPose = () => openTarget.clone().addScaledVector(bayDirection, 5.99 * Math.max(1, 1.15 / camera.aspect));
    const installPose = () => installTarget.clone().addScaledVector(bayDirection, 2.35 * Math.max(1, 1.15 / camera.aspect));
    const defaultPose = () => {
      const shortFov = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1.92, camera.aspect));
      return defaultTarget.clone().addScaledVector(heading, 2.71 / Math.sin(shortFov));
    };
    // Keep the model, turntable and camera on a single visible-time clock.
    // Sampling a paused timeline avoids stretching a slow GPU frame into minutes.
    let rotating = !motion.matches && !navigator.connection?.saveData;
    let opening = rotating;
    let elapsed = 0, last = 0, transitionStart = 0;
    let orbitTime = 0;
    const frameInterval = 1000 / (economical ? 24 : 60);
    let slowFrames = 0;
    let movingScale = software ? 1 : compact ? Math.min(devicePixelRatio || 1, 1.15) : fullScale;
    let open = false;
    let installed = false;
    let battery;

    let drawing = false, dragging = false;
    const render = () => {
      if (disposed || !visible || drawing) return;
      const scale = rotating || opening || animation || dragging ? movingScale : fullScale;
      if (renderer.getPixelRatio() !== scale) renderer.setPixelRatio(scale);
      renderer.render(scene, camera);
    };

    function refreshControls() {
      spin.textContent = rotating ? 'Pausar giro' : 'Retomar giro';
      spin.disabled = open || !!animation;
    }
    function schedule() {
      if (!disposed && visible && !request && (rotating || animation || opening)) request = requestAnimationFrame(tick);
    }
    function tick(now) {
      request = 0;
      if (!visible || disposed) return;
      if (last && now - last < frameInterval - 1) return schedule();
      // Do not enqueue a second automatic frame behind a busy mobile GPU.
      if (pendingFrame) {
        if (gl.clientWaitSync(pendingFrame, 0, 0) === gl.TIMEOUT_EXPIRED) return schedule();
        gl.deleteSync(pendingFrame);
        pendingFrame = null;
      }
      const delta = last ? (now - last) / 1000 : 0;
      last = now;
      // Reduce fill cost only during motion. Inspect a stationary car at full DPR.
      if (delta > .065 && ++slowFrames >= 4) {
        movingScale = Math.max(.75, movingScale * .84);
        slowFrames = 0;
      } else if (delta < .045) slowFrames = 0;
      drawing = true;
      if (animation) {
        transitionStart += delta;
        animation.time(transitionStart, false);
      } else if (opening) {
        elapsed += delta;
        const t = THREE.MathUtils.smootherstep(elapsed, 0, 2.5);
        illuminate(THREE.MathUtils.smoothstep(elapsed, 0, 1.8));
        const pose = defaultPose().sub(defaultTarget).multiplyScalar(1.052 - .052*t);
        pose.applyAxisAngle(axis, -.13 * (1-t));
        setCamera(pose.add(defaultTarget), defaultTarget);
        if (t === 1) opening = false;
      } else if (rotating) {
        const dt = Math.min(delta, .15);
        orbitTime += dt;
        car.rotation.y = (car.rotation.y + dt * .058) % (2*Math.PI);
        table.collar.rotation.y -= dt * .042;
        lighting.shadow.rotation.z = car.rotation.y;
        // Integrate a shallow crane sweep without overriding a user's orbit.
        camera.position.y += .055 * (Math.sin(orbitTime*.32) - Math.sin((orbitTime-dt)*.32));
        controls.update();
      }
      drawing = false;
      render();
      if (economical && (rotating || animation)) pendingFrame = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      schedule();
    }
    const axis = new THREE.Vector3(0,1,0);
    function stopSpin() {
      opening = rotating = false;
      illuminate(1);
      refreshControls();
      render();
    }
    spin.addEventListener('click', () => {
      if (rotating) return stopSpin();
      rotating = true;
      last = 0;
      refreshControls();
      schedule();
    }, options);
    controls.addEventListener('start', () => { dragging = true; stopSpin(); });
    controls.addEventListener('end', () => { dragging = false; render(); });
    const setCamera = (position, target) => {
      camera.position.copy(position);
      controls.target.copy(target);
      controls.update();
    };

    const viewport = new THREE.Vector2();
    function resize() {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (!w || !h || (viewport.x === w && viewport.y === h)) return;
      viewport.set(w, h);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (animation) animation.progress(1);
      setCamera(installed ? installPose() : open ? openPose() : defaultPose(),
        installed ? installTarget : open ? openTarget : defaultTarget);
      render();
    }

    function showScene(openHood, install = false, focus = hoodButton) {
      animation?.kill();
      animation = null;
      const braking = rotating && !opening;
      stopSpin();
      const yaw = THREE.MathUtils.euclideanModulo(car.rotation.y + Math.PI, 2*Math.PI) - Math.PI;
      const closed = !open;
      open = openHood;
      installed = install;
      const initialPosition = camera.position.clone();
      // Follow the shortest orbit, including when returning from behind the vehicle.
      const from = new THREE.Spherical().setFromVector3(initialPosition.sub(controls.target));
      const initialTarget = controls.target.clone();
      const initialHood = hood ? hood.rotation.x : 0;
      const nextHood = hoodBase - (openHood ? 1.22 : 0);
      const staged = install && closed;
      const target = install && !staged ? installTarget : openHood ? openTarget : defaultTarget;
      const position = install && !staged ? installPose() : openHood ? openPose() : defaultPose();

      const to = new THREE.Spherical().setFromVector3(position.sub(target));
      const turn = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
      // Keep the seated battery in place until the lid conceals the bay.
      if (battery && openHood) battery.visible = false;
      if (install && !battery) {
        battery = buildBattery({ L: .24, W: .16, H: .16 });
        battery.rotation.y = -Math.PI / 2;
        bay.add(battery);
      }
      controls.enabled = false;
      const closeUp = staged ? installPose() : null;
      const progress = { approach: 0, camera: 0, hood: 0, battery: 0, align: 0, brake: 0 };
      const initialCollar = table.collar.rotation.y % (Math.PI / 4);
      function frame() {
        car.rotation.y = (yaw + progress.brake) * (1-progress.align);
        lighting.shadow.rotation.z = car.rotation.y;
        table.collar.rotation.y = initialCollar * (1-progress.align);
        controls.target.lerpVectors(initialTarget, target, progress.camera);
        camera.position.setFromSphericalCoords(
          THREE.MathUtils.lerp(from.radius, to.radius, progress.camera),
          THREE.MathUtils.lerp(from.phi, to.phi, progress.camera),
          from.theta + turn * progress.camera
        ).add(controls.target);
        if (staged) {
          controls.target.lerp(installTarget, progress.approach);
          camera.position.lerp(closeUp, progress.approach);
        }
        camera.lookAt(controls.target);
        if (hood) {
          hood.rotation.x = THREE.MathUtils.lerp(initialHood, nextHood, progress.hood);
          struts();
          bay.visible = Math.abs(hood.rotation.x - hoodBase) > .005;
          if (bay.visible) updateBayClip(bay);
          bay.userData.setGlow(0xa4e879, .35 * (1 - progress.battery));
          lighting.bayLight.intensity = 30 * Math.max(0, (Math.abs(hood.rotation.x - hoodBase) - .28) / .94);
        }
        if (install) {
          const tray = bay.userData.trayPos;
          battery.visible = progress.battery > 0 && bay.visible;
          battery.position.set(tray.x, bay.userData.trayTop + .64 * (1 - progress.battery), tray.z);
        }
        render();
      }
      function finish() {
        animation = null;
        controls.enabled = true;
        refreshControls();
        hoodButton.textContent = open ? 'Fechar capô' : 'Abrir capô';
        hoodButton.setAttribute('aria-expanded', String(open));
        controls.update();
        status.textContent = install
          ? 'Demonstração ilustrativa concluída. Consulte a equipe para confirmar a instalação do seu veículo.'
          : orbitInstructions;
        if (document.activeElement === document.body) focus?.focus({ preventScroll: true });
      }
      if (motion.matches) {
        Object.assign(progress, { approach: 1, align: 1, camera: 1, hood: 1, battery: install ? 1 : 0 });
        frame();
        finish();
        return;
      }
      transitionStart = last = 0;
      const brakeTime = braking ? .38 : 0;
      const align = brakeTime + (Math.abs(yaw) > .02 || braking ? .45 + Math.abs(yaw)*.39 : 0);
      animation = gsap.timeline({ paused: true, onUpdate: frame, onComplete: finish });
      if (braking) animation.to(progress, { brake: .02, duration: brakeTime, ease: 'power1.out' }, 0);
      animation.to(progress, { align: 1, duration: align - brakeTime, ease: 'power2.inOut' }, brakeTime);
      animation.to(progress, { camera: 1, duration: 1.65, ease: 'power2.inOut' }, align*.65);
      animation.to(progress, { hood: 1, duration: 1.08, ease: 'power2.inOut' }, align + (openHood && closed ? .45 : .14));
      if (staged) animation.to(progress, { approach: 1, duration: 1.1, ease: 'sine.inOut' }, align + 1.65);
      if (install) animation.to(progress, { battery: 1, duration: 1.08, ease: 'sine.inOut' }, align + (staged ? 2.6 : 1.67));
      refreshControls();
      schedule();
    }

    viewer.addEventListener('garage:consult', () => {
      if (hood) showScene(true, false, null);
    }, options);
    reset.addEventListener('click', () => showScene(false, false, reset), options);
    hoodButton.addEventListener('click', () => showScene(!open), options);
    installButton.addEventListener('click', () => showScene(true, true, installButton), options);
    controls.addEventListener('change', render);
    // A roda de um mouse comum continua rolando a página sobre a cena.
    canvas.addEventListener('wheel', event => {
      if (!event.ctrlKey) event.stopImmediatePropagation();
    }, { ...options, capture: true, passive: true });

    canvas.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || !controls.enabled) return;
      const angle = .12;
      const offset = camera.position.clone().sub(controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      const keys = {
        ArrowLeft: () => { spherical.theta -= angle; },
        ArrowRight: () => { spherical.theta += angle; },
        ArrowUp: () => { spherical.phi -= angle; },
        ArrowDown: () => { spherical.phi += angle; },
        '+': () => { spherical.radius *= .89; },
        '=': () => { spherical.radius *= .89; },
        '-': () => { spherical.radius *= 1.11; }
      };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      stopSpin();
      keys[event.key]();
      spherical.phi = THREE.MathUtils.clamp(spherical.phi, controls.minPolarAngle, controls.maxPolarAngle);
      spherical.radius = THREE.MathUtils.clamp(spherical.radius, controls.minDistance, controls.maxDistance);
      camera.position.setFromSpherical(spherical).add(controls.target);
      controls.update();
    }, options);

    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      dispose();
      stage.hidden = true;
      buttons.hidden = true;
      poster.hidden = !poster.naturalWidth;
      start.hidden = false;
      credit.hidden = true;
      status.textContent = 'A visualização 3D foi interrompida. A consulta técnica continua disponível.';
      start.focus({ preventScroll: true });
    }, options);
    window.addEventListener('pagehide', event => { if (!event.persisted) dispose(); }, options);
    let inView = true;
    const syncVisibility = () => {
      if (visible === (inView && !document.hidden)) return;
      visible = inView && !document.hidden;
      last = 0;
      if (!visible) {
        cancelAnimationFrame(request);
        request = 0;
      } else schedule();
      render();
    };
    motion.addEventListener('change', () => {
      if (motion.matches) { stopSpin(); animation?.progress(1); }
    }, options);
    document.addEventListener('visibilitychange', syncVisibility, options);
    visibilityObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncVisibility();
    });
    resizeObserver = new ResizeObserver(resize);

    const requestedFocus = document.activeElement === start;
    stage.append(canvas);
    stage.hidden = false;
    poster.hidden = true;
    start.hidden = true;
    buttons.hidden = false;
    credit.hidden = !hood;
    hoodButton.hidden = !hood;
    hoodButton.setAttribute('aria-expanded', 'false');
    installButton.hidden = !hood;
    status.textContent = orbitInstructions;
    visibilityObserver.observe(stage);
    resizeObserver.observe(stage);
    drawing = true;
    resize();
    drawing = false;
    if (requestedFocus) canvas.focus({ preventScroll: true });
    illuminate(opening ? 0 : 1);
    refreshControls();
    render();
    schedule();
  } catch (error) {
    dispose();
    stage.hidden = true;
    buttons.hidden = true;
    poster.hidden = !poster.naturalWidth;
    start.hidden = false;
    credit.hidden = true;
    throw error;
  }
}
