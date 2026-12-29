import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { buildEngineBay, buildBattery, updateBayClip } from './garage-engine-bay.js';

const heading = new THREE.Vector3(1, .29, 1.22).normalize();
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

// The existing articulated GLB was split along triangles. Smooth only shared
// boundary points and move both halves together, keeping the closed seam flush.
function refineSeam(hood, body) {
  const skin = hood.geometry;
  const points = skin.attributes.position;
  const edges = new Set();
  const indices = skin.index.array;
  for (let i = 0; i < indices.length; i++) {
    const a = indices[i];
    const b = indices[i % 3 === 2 ? i - 2 : i + 1];
    const edge = Math.min(a, b) * points.count + Math.max(a, b);
    if (!edges.delete(edge)) edges.add(edge);
  }
  const neighbors = Array.from({ length: points.count }, () => []);
  for (const edge of edges) {
    const a = Math.floor(edge / points.count), b = edge % points.count;
    neighbors[a].push(b);
    neighbors[b].push(a);
  }
  const key = p => p.toArray().map(x => Math.round(x * 10000)).join(',');
  const shell = body.geometry.attributes.position;
  const shared = new Map();
  const v = new THREE.Vector3();
  for (let i = 0; i < shell.count; i++) {
    v.fromBufferAttribute(shell, i);
    if (v.z > .88 && v.y > .65) {
      const k = key(v);
      if (!shared.has(k)) shared.set(k, []);
      shared.get(k).push(i);
    }
  }
  for (let i = 0; i < points.count; i++) {
    const adj = neighbors[i];
    if (adj.length !== 2) continue;
    v.fromBufferAttribute(points, i).add(hood.position);
    const matches = shared.get(key(v));
    if (!matches) continue;
    const mid = new THREE.Vector3().fromBufferAttribute(points, adj[0])
      .lerp(new THREE.Vector3().fromBufferAttribute(points, adj[1]), .5).add(hood.position);
    v.lerp(mid, .6);
    for (const j of matches) shell.setXYZ(j, v.x, v.y, v.z);
    v.sub(hood.position);
    points.setXYZ(i, v.x, v.y, v.z);
  }
}

function studio(scene, renderer, floorHeight) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, .02);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .64;
  scene.background = new THREE.Color(0x080a0b);
  scene.fog = new THREE.Fog(0x080a0b, 6, 14);
  scene.add(new THREE.HemisphereLight(0xdbe4e0, 0x202623, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = .028;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .5, far: 20 });
  const rim = new THREE.DirectionalLight(0xa6f388, 1.15);
  rim.position.set(-2, 2, -4);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 36),
    new THREE.MeshStandardMaterial({ color: 0x101418, roughness: .64, metalness: .94, envMapIntensity: .12 })
  );
  floor.rotateX(-Math.PI / 2);
  floor.position.y = floorHeight;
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
  scene.add(shadow);
  const bayLight = new THREE.SpotLight(0xffffff, 0, 8, .5, .55, 2);
  bayLight.position.set(1, 3.2, 3.8);
  bayLight.target.position.set(.25, .5, 1.6);
  scene.add(key, rim, floor, bayLight, bayLight.target);
  return { environment, key, bayLight };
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
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  const canvas = renderer.domElement;
  canvas.className = 'garage-viewer-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Sedã ilustrativo em 3D. Use as setas para girar e mais ou menos para aproximar ou afastar.');
  canvas.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown + -');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(33, 1, .08, 80);
  let controls, resizeObserver, visibilityObserver, animation, lighting;
  let visible = true;
  let disposed = false;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };

  function dispose() {
    if (disposed) return;
    disposed = true;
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
    const asset = await loader.loadAsync(modelUrl.href, event => {
      if (event.lengthComputable) {
        status.textContent = 'Carregando estúdio 3D… ' + Math.min(99, Math.round(event.loaded / event.total * 100)) + '%';
      }
    });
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
      color: 0x171c22, metalness: .72, roughness: .29, clearcoat: .88, clearcoatRoughness: .14
    });
    let body;
    car.traverse(mesh => {
      const material = mesh.material;
      if (!material) return;
      if (material.name === 'Paint_Grey') {
        mesh.material = paint;
        if (mesh !== hood) body = mesh;
      }
      if (material.name === 'Glass') material.opacity = .74;
      if (material.name === 'LED') material.emissive.set(0xddeaff).multiplyScalar(2);
      if (material.name === 'Projector') material.emissive.set(0xa5cbfa).multiplyScalar(1.6);
    });
    // The GLB only provides the outward-facing skin. Line its reverse with insulation.
    if (hood?.isMesh) {
      if (body && hood.geometry.index) refineSeam(hood, body);
      const lining = new THREE.Mesh(hood.geometry, new THREE.MeshStandardMaterial({
        color: 0x141619, roughness: .94, side: THREE.BackSide
      }));
      lining.position.y = -.006;
      hood.add(lining);
    }
    const bay = hood && buildEngineBay();
    if (bay) {
      car.add(bay);
      bay.visible = false;
      updateBayClip(bay);
    }
    car.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = true;
      object.receiveShadow = true;
    });
    lighting = studio(scene, renderer, bounds.min.y - .01);
    controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minPolarAngle = .16;
    controls.maxPolarAngle = 1.48;
    controls.minDistance = extent * .28;
    controls.maxDistance = extent * 4;
    controls.rotateSpeed = .68;
    const modelRadius = Math.hypot(size.x, size.z) / 2;
    const defaultTarget = new THREE.Vector3(center.x, bounds.min.y + size.y * .44, center.z);
    const openTarget = new THREE.Vector3(0, .88, 1.46);
    const installTarget = new THREE.Vector3(.36, .66, 1.69);
    const bayDirection = new THREE.Vector3(.24, .81, .7).normalize();
    const openPose = () => openTarget.clone().addScaledVector(bayDirection, 3.98 * Math.max(1, 1.15 / camera.aspect));
    const installPose = () => installTarget.clone().addScaledVector(bayDirection, 1.69 * Math.max(1, 1.15 / camera.aspect));
    const defaultPose = () => {
      const shortFov = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1.53, camera.aspect));
      return defaultTarget.clone().addScaledVector(heading, modelRadius / Math.tan(shortFov) * 1.09);
    };
    let open = false;
    let installed = false;
    let battery;

    const render = () => {
      if (disposed || !visible) return;
      renderer.render(scene, camera);
    };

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
      if (animation && animation.progress() < 1) animation.progress(1);
      setCamera(installed ? installPose() : open ? openPose() : defaultPose(),
        installed ? installTarget : open ? openTarget : defaultTarget);
      render();
    }

    function showScene(openHood, install = false, focus = hoodButton) {
      animation?.kill();
      open = openHood;
      installed = install;
      const initialPosition = camera.position.clone();
      // Follow the shortest orbit, including when returning from behind the vehicle.
      const from = new THREE.Spherical().setFromVector3(initialPosition.sub(controls.target));
      const initialTarget = controls.target.clone();
      const initialHood = hood ? hood.rotation.x : 0;
      const nextHood = hoodBase - (openHood ? 1.22 : 0);
      const target = install ? installTarget : openHood ? openTarget : defaultTarget;
      const position = install ? installPose() : openHood ? openPose() : defaultPose();

      const to = new THREE.Spherical().setFromVector3(position.sub(target));
      const turn = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
      if (battery) battery.visible = false;
      if (install && !battery) {
        battery = buildBattery({ L: .24, W: .16, H: .16 });
        battery.rotation.y = -Math.PI / 2;
        bay.add(battery);
      }
      controls.enabled = false;
      const progress = { camera: 0, hood: 0, battery: 0 };
      function frame() {
        controls.target.lerpVectors(initialTarget, target, progress.camera);
        camera.position.setFromSphericalCoords(
          THREE.MathUtils.lerp(from.radius, to.radius, progress.camera),
          THREE.MathUtils.lerp(from.phi, to.phi, progress.camera),
          from.theta + turn * progress.camera
        ).add(controls.target);
        camera.lookAt(controls.target);
        if (hood) {
          hood.rotation.x = THREE.MathUtils.lerp(initialHood, nextHood, progress.hood);
          bay.visible = Math.abs(hood.rotation.x - hoodBase) > .005;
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
        controls.enabled = true;
        hoodButton.textContent = open ? 'Fechar capô' : 'Abrir capô';
        hoodButton.setAttribute('aria-expanded', String(open));
        controls.update();
        status.textContent = install
          ? 'Demonstração ilustrativa concluída. Consulte a equipe para confirmar a instalação do seu veículo.'
          : orbitInstructions;
        if (document.activeElement === document.body) focus?.focus({ preventScroll: true });
      }
      if (motion.matches) {
        Object.assign(progress, { camera: 1, hood: 1, battery: install ? 1 : 0 });
        frame();
        finish();
        return;
      }
      animation = gsap.timeline({ paused: !visible, onUpdate: frame, onComplete: finish });
      animation.to(progress, { camera: 1, duration: 1.45, ease: 'power2.inOut' }, 0);
      animation.to(progress, { hood: 1, duration: 1.1, ease: 'power2.inOut' }, openHood ? .38 : 0);
      if (install) animation.to(progress, { battery: 1, duration: 1.1, ease: 'sine.inOut' }, 1.5);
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
      visible = inView && !document.hidden;
      animation?.paused(!visible);
      render();
    };
    motion.addEventListener('change', () => {
      if (motion.matches) animation?.progress(1);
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
    resize();
    if (requestedFocus) canvas.focus({ preventScroll: true });
    if (!motion.matches && !navigator.connection?.saveData && stage.clientWidth > 520) {
      const arc = { angle: -.14 };
      const offset = defaultPose().sub(defaultTarget);
      const axis = new THREE.Vector3(0, 1, 0);
      setCamera(offset.clone().applyAxisAngle(axis, arc.angle).add(defaultTarget), defaultTarget);
      const intro = gsap.to(arc, {
        angle: 0, duration: 4, ease: 'sine.inOut',
        onUpdate: () => setCamera(offset.clone().applyAxisAngle(axis, arc.angle).add(defaultTarget), defaultTarget)
      });
      animation = intro;
      controls.addEventListener('start', () => intro.kill());
      canvas.addEventListener('keydown', () => intro.kill(), options);
    }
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
