import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import { buildFloor, loadSedan, studioRig, detailFront } from './showroom.js';
import { duration, playback, reveal } from './garage-director.js';
import { buildHarness, buildEngineBay, buildBattery, updateBayClip } from './garage-engine-bay.js';

const heading = new THREE.Vector3(.99, .112, 1.21).normalize();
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
      direction.set(side*.603,-.030,.471).applyQuaternion(hood.quaternion).add(hood.position).sub(base);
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
  // PMREM lights the surfaces only. Empty pixels belong to the page.
  scene.background = null;
  scene.add(new THREE.HemisphereLight(0xdbe4e0, 0x545963, 1.33));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(5, 7, -1);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = .028;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .5, far: 20 });
  const rim = new THREE.DirectionalLight(0xabffc8, 1.15);
  rim.position.set(-5, 1.3, -1.5);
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
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 4.48),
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
  scene.add(key, rim, bayLight, bayLight.target);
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
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const spin = viewer.querySelector('[data-spin]');
  const compact = matchMedia('(max-width: 768px)').matches || navigator.hardwareConcurrency <= 4;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !compact, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const gl = renderer.getContext();
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const software = debug && /swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const economical = compact || software;
  // Supersample small canvases without MSAA only when the scene settles.
  const fullScale = software ? 1.18 : Math.min(devicePixelRatio || 1, compact ? 1.4 : 1.5);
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
    viewer.dataset.state = 'DISPOSED';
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
    window.addEventListener('pagehide', event => { if (!event.persisted) dispose(); }, options);
    const asset = await loadSedan(loader, modelUrl.href, percent => {
      meter.value = percent;
      status.textContent = 'Carregando estúdio 3D… ' + percent + '%';
    });
    if (disposed) { disposeObject(asset.scene); return; }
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
    // Move the hinge behind the trailing lip without moving the closed skin.
    if (hood?.isMesh) {
      hood.geometry.translate(0,.001,.125);
      hood.position.y -= .001;
      hood.position.z -= .125;
    }
    const hoodBase = hood?.rotation.x ?? 0;
    const paint = new THREE.MeshPhysicalMaterial({
      color: 0x005d24, metalness: .69, roughness: .245,
      clearcoat: .79, clearcoatRoughness: .115, specularIntensity: .65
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
      if (material.name.startsWith('Alloy') || material.name === 'Forged') {
        material.color.set(0x34383b);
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
    controls.minDistance = extent * .65;
    controls.maxDistance = extent * 4;
    controls.rotateSpeed = .68;
    const floor = buildFloor(scene, bounds.min.y - .005);
    function illuminate(amount, beam = amount) {
      floor.light.value = amount;
      floor.beam.value = beam;
      lightProjectors(beam);
      lighting.rim.intensity = .48 * amount;
      lighting.key.intensity = .26 + 1.38 * amount;
      scene.environmentIntensity = .15 + .49 * amount;
      for (const lamp of lamps) lamp.emissiveIntensity = 2.4 * beam;
    }
    const defaultTarget = new THREE.Vector3(center.x - .23, bounds.min.y + size.y * .425, center.z + .19);
    const openTarget = new THREE.Vector3(0, .72, .28);
    const installTarget = new THREE.Vector3(.36, .66, 1.69);
    const bayDirection = new THREE.Vector3(.24, .81, .7).normalize();
    const hoodDirection = new THREE.Vector3(.50, .57, 1).normalize();
    const openPose = () => openTarget.clone().addScaledVector(hoodDirection, 9.55 * Math.max(1, 1.34 / camera.aspect));
    const installPose = () => installTarget.clone().addScaledVector(bayDirection, 2.35 * Math.max(1, 1.15 / camera.aspect));
    const defaultPose = () => {
      const shortFov = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1.92, camera.aspect));
      return defaultTarget.clone().addScaledVector(heading, 2.16 / Math.sin(shortFov));
    };
    const clock = playback();
    viewer.querySelector('[data-explore]').setAttribute('aria-expanded','false');
    const skip = viewer.querySelector('[data-skip-reveal]');
    const axis = new THREE.Vector3(0,1,0);
    const reduced = () => motion.matches || navigator.connection?.saveData;
    let opening = !reduced(), elapsed = 0, transitionStart = 0;
    let open = false, installed = false, battery, harness;
    let drawing = false, dragging = false;
    let slow = 0, fast = 0;
    const maxScale = economical ? 1 : fullScale;
    let movingScale = software ? .8 : maxScale;
    clock.enter(opening ? 'REVEAL' : 'SHOWROOM_IDLE');

    function refreshControls() {
      viewer.dataset.state = clock.state;
      skip.hidden = !opening;
      spin.textContent = clock.paused ? 'Continuar' : opening || animation ? 'Pausar' : 'Reapresentar';
      spin.disabled = !animation && (open || reduced());
      hoodButton.textContent = open ? 'Fechar capô' : 'Abrir capô';
      installButton.textContent = installed ? 'Ver cofre' : 'Ver bateria';
    }
    function render() {
      if (disposed || !visible || drawing) return;
      const moving = dragging || (clock.active && (opening || animation));
      const scale = moving ? movingScale : fullScale;
      if (renderer.getPixelRatio() !== scale) renderer.setPixelRatio(scale);
      renderer.render(scene, camera);
    }
    function schedule() {
      if (!disposed && clock.active && !request && (opening || animation)) request = requestAnimationFrame(tick);
    }
    function aim(position, target) {
      camera.position.copy(position);
      controls.target.copy(target);
      controls.update();
    }
    function present() {
      const pose = reveal(elapsed);
      illuminate(pose.light, pose.lamps);
      const offset = defaultPose().sub(defaultTarget).multiplyScalar(pose.distance).applyAxisAngle(axis, pose.arc);
      offset.y += pose.rise;
      aim(offset.add(defaultTarget), defaultTarget);
      if (pose.done) {
        opening = false;
        clock.enter('SHOWROOM_IDLE');
        refreshControls();
      }
    }
    function tick(now) {
      request = 0;
      if (!clock.active || disposed || !(opening || animation)) return;
      if (pendingFrame) {
        if (gl.clientWaitSync(pendingFrame, 0, 0) === gl.TIMEOUT_EXPIRED) return schedule();
        gl.deleteSync(pendingFrame);
        pendingFrame = null;
      }
      const dt = clock.delta(now, 1000/(economical ? 30 : 60));
      if (dt === null) return schedule();
      if (dt > .057) {
        fast = 0;
        if (++slow >= 3) {
          movingScale = Math.max(software ? .58 : .75, movingScale*.84);
          slow = 0;
        }
      } else if (dt > 0 && dt < .04) {
        slow = 0;
        if (++fast >= 45) {
          movingScale = Math.min(maxScale, movingScale*1.1);
          fast = 0;
        }
      }
      drawing = true;
      if (animation) {
        transitionStart += dt;
        animation.time(transitionStart, false);
      } else {
        elapsed += dt;
        present();
      }
      drawing = false;
      viewer.dataset.state = clock.state;
      render();
      if (economical && (opening || animation)) pendingFrame = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      schedule();
    }
    function cancel() {
      opening = false;
      animation?.kill();
      animation = null;
      cancelAnimationFrame(request);
      request = 0;
      clock.enter('MANUAL_INSPECT');
      status.textContent = orbitInstructions;
      illuminate(1);
      if (battery?.visible && !harness.visible) battery.visible = false;
      if (hood) {
        open = Math.abs(hood.rotation.x-hoodBase) > .005;
        hoodButton.setAttribute('aria-expanded', String(open));
      }
      refreshControls();
    }
    skip.addEventListener('click', () => {
      if (!opening) return;
      elapsed = duration;
      present();
      render();
      viewer.querySelector('[data-explore]').focus({preventScroll:true});
    }, options);
    spin.addEventListener('click', () => {
      if (animation || opening) clock.pause(!clock.paused);
      else {
        showScene(false, false, spin, true);
        return;
      }
      refreshControls();
      render();
      schedule();
    }, options);
    controls.addEventListener('start', () => { dragging = true; cancel(); });
    controls.addEventListener('end', () => { dragging = false; render(); });

    const viewport = new THREE.Vector2();
    function resize() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h || (viewport.x === w && viewport.y === h)) return;
      const previous = camera.aspect;
      viewport.set(w, h);
      renderer.setSize(w, h, false);
      camera.aspect = w/h;
      camera.updateProjectionMatrix();
      if (opening) present();
      else if (animation) animation.eventCallback('onUpdate')();
      else if (clock.state === 'MANUAL_INSPECT') {
        const delta = camera.position.clone().sub(controls.target);
        aim(delta.multiplyScalar(Math.min(previous,1.92)/Math.min(camera.aspect,1.92)).add(controls.target), controls.target);
      } else aim(installed ? installPose() : open ? openPose() : defaultPose(),
        installed ? installTarget : open ? openTarget : defaultTarget);
      render();
    }

    function showScene(openHood, install = false, focus = hoodButton, replay = false) {
      const wasInstalled = installed;
      cancel();
      const initialHood = hood?.rotation.x ?? 0;
      const needsLift = openHood && Math.abs(initialHood-hoodBase) < 1.21;
      open = openHood;
      installed = install;
      controls.minDistance = extent * (install ? .31 : .65);
      const initialTarget = controls.target.clone();
      const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(initialTarget));
      const destination = open ? openTarget : defaultTarget;
      const progress = { orbit: 0, lift: 0, zoom: 0, seat: 0, connect: 0 };
      if (install && !battery) {
        battery = buildBattery({ L:.24, W:.16, H:.16 });
        battery.rotation.y = -Math.PI/2;
        bay.add(battery);
        harness = buildHarness(bay,battery);
      }
      const alreadySeated = !!harness?.visible;
      const endHood = hoodBase - (open ? 1.22 : 0);
      const openingTime = needsLift ? 3.6 : 0;
      const closing = !open && Math.abs(initialHood-hoodBase) > .005;
      const closeStart = closing && wasInstalled ? 1 : 0;
      const zoomStart = needsLift ? openingTime : .06;
      const targetPosition = () => {
        if (open) return openPose();
        const pos = defaultPose();
        if (replay) {
          const first = reveal(0);
          pos.sub(defaultTarget).multiplyScalar(first.distance).applyAxisAngle(axis, first.arc).add(defaultTarget);
          pos.y += first.rise;
        }
        return pos;
      };
      function frame() {
        const to = new THREE.Spherical().setFromVector3(targetPosition().sub(destination));
        const angle = Math.atan2(Math.sin(to.theta-from.theta), Math.cos(to.theta-from.theta));
        const t = progress.orbit;
        controls.target.lerpVectors(initialTarget, destination, t);
        camera.position.setFromSphericalCoords(
          THREE.MathUtils.lerp(from.radius,to.radius,t),
          THREE.MathUtils.lerp(from.phi,to.phi,t),from.theta+angle*t
        ).add(controls.target);
        if (install) {
          camera.position.lerp(installPose(),progress.zoom);
          controls.target.lerp(installTarget,progress.zoom);
        }
        camera.lookAt(controls.target);
        if (replay) illuminate(1-.82*t,1-t);
        if (hood) {
          hood.rotation.x = THREE.MathUtils.lerp(initialHood,endHood,progress.lift);
          struts();
          const lift = Math.abs(hood.rotation.x-hoodBase);
          bay.visible = lift > .005;
          if (bay.visible) updateBayClip(bay);
          lighting.bayLight.intensity = 24 * THREE.MathUtils.smoothstep(lift,.18,1.22);
          if (install && !alreadySeated) {
            const tray = bay.userData.trayPos;
            battery.visible = progress.seat > 0 && bay.visible;
            battery.position.set(tray.x,bay.userData.trayTop+.24*(1-progress.seat),tray.z);
            harness.visible = progress.connect > 0;
            harness.position.y = .021*(1-progress.connect);
          }
          bay.userData.setGlow(0x91e4a8, alreadySeated ? 0 : .16*(1-progress.seat));
        }
        clock.phase(!open ? (closing && progress.lift<1 ? 'HOOD_CLOSING' : 'RETURNING')
          : progress.lift<1 && needsLift ? (progress.lift ? 'HOOD_OPENING':'HOOD_APPROACH')
          : install ? (progress.seat>0 ? 'INSTALLING':'BATTERY_FOCUS') : 'ENGINE_OVERVIEW');
      }
      function finish() {
        animation = null;
        if (!open && battery) harness.visible = battery.visible = false;
        if (harness?.visible) harness.position.y = 0;
        opening = replay && !reduced();
        elapsed = 0;
        if (!opening) illuminate(1);
        clock.enter(opening ? 'REVEAL' : installed ? 'BATTERY_INSPECT' : open ? 'ENGINE_OVERVIEW' : 'SHOWROOM_IDLE');
        controls.update();
        hoodButton.setAttribute('aria-expanded',String(open));
        status.textContent = install ? 'Demonstração ilustrativa concluída. O encaixe não confirma a aplicação no seu veículo.' : orbitInstructions;
        refreshControls();
        if (document.activeElement === document.body) focus?.focus({preventScroll:true});
        render();
        schedule();
      }
      if (reduced()) {
        Object.keys(progress).forEach(k => progress[k] = 1);
        frame();
        finish();
        return;
      }
      transitionStart = 0;
      clock.enter(open ? 'HOOD_APPROACH' : 'RETURNING');
      animation = gsap.timeline({paused:true, onUpdate:frame, onComplete:finish, defaults:{ease:'power2.inOut'}});
      if (needsLift) {
        animation.to(progress,{orbit:.57,duration:1.04},0)
          .to(progress,{lift:.025,duration:.22},1.02)
          .to(progress,{lift:1,duration:1.36},1.24)
          .to(progress,{orbit:1,duration:1.42},2.18);
      } else {
        if (closing) animation.to(progress,{lift:1,duration:1.36},closeStart);
        animation.to(progress,{orbit:1,duration:replay ? .82 : 1.32},0);
      }
      if (install) {
        animation.to(progress,{zoom:1,duration:1.24},zoomStart);
        if (!alreadySeated) animation.to(progress,{seat:1,duration:1.08,ease:'sine.inOut'},zoomStart+1.14)
          .to(progress,{connect:1,duration:.38},zoomStart+2.24);
      }
      refreshControls();
      schedule();
    }

    viewer.addEventListener('garage:consult', () => {
      if (hood) showScene(true, false, null);
    }, options);
    const explore = viewer.querySelector('[data-explore]');
    explore.addEventListener('click', () => {
      const expanded = explore.getAttribute('aria-expanded') !== 'true';
      explore.setAttribute('aria-expanded', String(expanded));
      if (expanded) {
        cancel();
        canvas.focus({preventScroll:true});
        render();
      } else showScene(false, false, explore);
    }, options);
    reset.addEventListener('click', () => showScene(false, false, reset), options);
    hoodButton.addEventListener('click', () => showScene(!open), options);
    installButton.addEventListener('click', () => showScene(true, !installed, installButton), options);
    // Ease back as the long side swings towards the edge of the lens.
    // Scale by the change in angle only, preserving deliberate pinch zoom.
    const viewAxis = new THREE.Vector3();
    let framing = 1;
    controls.addEventListener('change', () => {
      viewAxis.subVectors(camera.position, controls.target);
      const radius = viewAxis.length();
      const turn = 1 - viewAxis.normalize().dot(heading);
      const next = 1 + .38 * THREE.MathUtils.smoothstep(turn, 0, .30);
      if (!open && clock.state === 'MANUAL_INSPECT' && framing !== next) {
        const distance = THREE.MathUtils.clamp(radius * next / framing, controls.minDistance, controls.maxDistance);
        camera.position.copy(controls.target).addScaledVector(viewAxis, distance);
      }
      framing = next;
      render();
    });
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
      cancel();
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
      skip.hidden = true;
      viewer.dataset.state = 'CONTEXT_LOST';
      start.textContent = 'Reativar 3D';
      start.hidden = false;
      status.textContent = 'A visualização 3D foi interrompida. A consulta técnica continua disponível.';
      start.focus({ preventScroll: true });
    }, options);
    let inView = true;
    const syncVisibility = () => {
      if (visible === (inView && !document.hidden)) return;
      visible = inView && !document.hidden;
      clock.visibility(visible);
      refreshControls();
      if (!visible) {
        cancelAnimationFrame(request);
        request = 0;
      } else schedule();
      render();
    };
    function preference() {
      if (reduced()) {
        if (opening) { elapsed=duration; present(); }
        animation?.progress(1);
        render();
      }
      refreshControls();
    }
    viewer.addEventListener('keydown', event => {
      if (event.key === 'Escape') showScene(false, false, reset);
    },options);
    motion.addEventListener('change', preference, options);
    navigator.connection?.addEventListener('change', preference, options);
    document.addEventListener('visibilitychange', syncVisibility, options);
    if (window.IntersectionObserver) visibilityObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncVisibility();
    });
    if (window.ResizeObserver) resizeObserver = new ResizeObserver(resize);
    else window.addEventListener('resize',resize,options);

    const requestedFocus = document.activeElement === start;
    stage.append(canvas);
    stage.hidden = false;
    poster.hidden = true;
    start.hidden = true;
    buttons.hidden = false;
    hoodButton.hidden = !hood;
    hoodButton.setAttribute('aria-expanded', 'false');
    installButton.hidden = !hood;
    status.textContent = orbitInstructions;
    visibilityObserver?.observe(stage);
    resizeObserver?.observe(stage);
    drawing = true;
    resize();
    drawing = false;
    if (requestedFocus) canvas.focus({ preventScroll: true });
    if (!opening) illuminate(1);
    refreshControls();
    render();
    schedule();
  } catch (error) {
    dispose();
    stage.hidden = true;
    buttons.hidden = true;
    poster.hidden = !poster.naturalWidth;
    start.hidden = false;
    throw error;
  }
}
