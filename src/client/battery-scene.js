import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addBatteryDetails } from './battery-details.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const easing = (value, start, end) => {
  const progress = THREE.MathUtils.clamp((value - start) / (end - start), 0, 1);
  return progress * progress * (3 - 2 * progress);
};

export function setupBattery(destination, section, onPosition, onFailure) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true, powerPreference: 'low-power' });
  if (!context) throw new Error('WebGL 2 indisponível');
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#101410');
  const camera = new THREE.OrthographicCamera(-3, 3, 2, -2, .1, 40);
  camera.position.set(3.8, 3.35, 7.2);
  camera.lookAt(0, .1, 0);
  scene.add(new THREE.HemisphereLight('#edfff2', '#151914', 1.3));
  const key = new THREE.DirectionalLight('#f6fcf3', 2.4);
  key.position.set(-2, 8, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#91d16c', 2.3);
  rim.position.set(3, 3, -5);
  scene.add(rim);
  const softbox = new THREE.DirectionalLight('#d9e3ff', 2.1);
  softbox.position.set(5, 4, 1);
  scene.add(softbox);
  const materials = {
    red: new THREE.MeshStandardMaterial({ color: '#b82e1f', roughness: .42 }),
    polymer: new THREE.MeshStandardMaterial({ color: '#e9ede8', roughness: .5, metalness: .06 }),
    casing: new THREE.MeshStandardMaterial({ color: '#bdc5c2', roughness: .47, metalness: .06 }),
    lead: new THREE.MeshStandardMaterial({ color: '#a7ada7', roughness: .43, metalness: .75 }),
    platePositive: new THREE.MeshStandardMaterial({ color: '#676658', roughness: .58, metalness: .4 }),
    plateNegative: new THREE.MeshStandardMaterial({ color: '#6b7775', roughness: .53, metalness: .38 }),
    separator: new THREE.MeshStandardMaterial({ color: '#c5c7ad', roughness: .94 }),
    electrolyte: new THREE.MeshStandardMaterial({ color: '#a9c474', roughness: .4, transparent: true, opacity: .25, depthWrite: false }),
    connection: new THREE.MeshStandardMaterial({ color: '#858f80', roughness: .45, metalness: .7, emissive: '#78cf3e', emissiveIntensity: 0 })
  };
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: '#131913', roughness: .71, metalness: .1 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.625;
  scene.add(floor);

  const shell = new THREE.Group();
  const top = new THREE.Group();
  const battery = new THREE.Group();
  battery.add(shell, top);
  scene.add(battery);

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 256;
  const paint = shadowCanvas.getContext('2d');
  paint.filter = 'blur(10px)';
  paint.fillRect(30, 31, 196, 194);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.55),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -.623;
  battery.add(contact);

  const geometries = new Map();
  function box(parent, x, y, z, w, h, d, material, radius = .018) {
    const id = [w, h, d, radius].join('/');
    if (!geometries.has(id)) geometries.set(id, new RoundedBoxGeometry(w, h, d, 2, radius));
    const mesh = new THREE.Mesh(geometries.get(id), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  // Open vessel, six internal compartments and ribbed polypropylene housing.
  box(shell, 0, -.55, 0, 3.38, .14, 1.84, materials.casing, .05);
  for (const z of [-.87, .87]) {
    box(shell, 0, -.03, z, 3.35, 1.04, .1, materials.polymer, .03);
    for (const x of [-1.56, -1.48, 1.48, 1.56]) box(shell, x, -.12, z * 1.064, .027, .65, .035, materials.casing);
  }
  for (const x of [-1.63, 1.63]) {
    box(shell, x, -.03, 0, .11, 1.04, 1.74, materials.polymer, .03);
    box(shell, x, -.47, 0, .17, .11, 1.82, materials.casing);
  }
  for (const x of [-.534, .534]) box(shell, x, -.05, 0, .065, .87, 1.68, materials.casing);
  box(shell, 0, -.05, 0, 3.16, .87, .07, materials.casing);

  box(top, 0, .56, 0, 3.43, .17, 1.89, materials.polymer, .055);
  box(top, 0, .662, .05, 3.25, .055, 1.76, materials.casing, .025);
  addBatteryDetails(shell, top, { length: 3.37, width: 1.84, height: 1.095, lid: .69, base: -.62, lengthOnX: true });
  for (const z of [-.34, .34]) {
    for (const x of [-.63, 0, .63]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(.106, .12, .06, 24), materials.polymer);
      cap.position.set(x, .713, z);
      top.add(cap);
      box(top, x, .743, z, .16, .008, .028, materials.casing);
    }
  }
  const posts = new THREE.Group();
  top.add(posts);
  for (const x of [-1.33, 1.33]) {
    const terminal = new THREE.Mesh(new THREE.CylinderGeometry(.085, .11, .15, 24), materials.lead);
    terminal.position.set(x, .754, .62);
    posts.add(terminal);
    box(top, x, .693, .62, .27, .05, .27, x > 0 ? materials.red : materials.polymer, .025);
    box(top, x, .692, .39, .14, .019, .027, materials.lead);
    if (x > 0) box(top, x, .693, .39, .027, .019, .14, materials.lead);
  }

  const cells = [];
  for (const z of [-.43, .43]) {
    for (const x of [-1.06, 0, 1.06]) {
      const pack = new THREE.Group();
      pack.position.set(x, 0, z);
      battery.add(pack);
      const liquid = box(pack, 0, -.14, 0, .88, .64, .68, materials.electrolyte);
      liquid.renderOrder = 1;
      const layers = [];
      for (let i = 0; i < 9; i += 1) {
        const separator = i % 2 !== 0;
        const plateMaterial = i % 4 === 0 ? materials.platePositive : materials.plateNegative;
        const layer = box(pack, (i - 4) * .074, 0, 0, separator ? .018 : .042, .76, .57, separator ? materials.separator : plateMaterial);
        layers.push(layer);
      }
      cells.push({ pack, layers, x, z });
    }
  }

  // Series leads are schematic. Highlighting shows a conceptual electrical path.
  const bridges = new THREE.Group();
  battery.add(bridges);
  for (const z of [-.43, .43]) {
    for (const x of [-.53, .53]) box(bridges, x, .42, z, .43, .047, .09, materials.connection);
  }
  box(bridges, 1.21, .42, 0, .078, .047, .64, materials.connection);

  let visible = true;
  let position = 0;
  let rotation = 0;
  let aspect = 1;
  function frame(opened) {
    // Track the lid halfway so the plates and base stay in frame at any angle.
    camera.position.y = 3.35 + 1.18 * opened;
    const vertical = Math.max(1.54 + 1.08 * opened, 2.24 / aspect);
    camera.left = -vertical * aspect;
    camera.right = vertical * aspect;
    camera.top = vertical;
    camera.bottom = -vertical;
    camera.updateProjectionMatrix();
  }
  let disposed = false;
  let scrollTrigger;
  let scrollTween;
  const render = () => {
    if (!disposed && visible && !document.hidden) renderer.render(scene, camera);
  };

  function setPosition(value) {
    position = THREE.MathUtils.clamp(value, 0, 1);
    const opened = easing(position, 0, .65);
    const exposed = easing(position, .22, .86);
    const separated = easing(position, .56, 1);
    top.position.y = 2.25 * opened;
    posts.position.y = .28 * separated;
    battery.rotation.y = rotation - .16 * opened;
    frame(opened);
    bridges.position.y = 1.42 * exposed;
    materials.connection.emissiveIntensity = .65 * exposed;
    for (const { pack, layers, x, z } of cells) {
      pack.position.set(x * (1 + separated * .045), 1.12 * exposed, z * (1 + separated * .1));
      layers.forEach((layer, i) => { layer.position.x = (i - 4) * (.074 + .022 * separated); });
    }
    render();
  }

  function resize() {
    if (disposed) return;
    const { width, height } = destination.getBoundingClientRect();
    if (!width || !height) return;
    aspect = width / height;
    frame(easing(position, 0, .65));
    renderer.setSize(width, height, false);
    render();
  }

  function followScroll(enabled) {
    scrollTrigger?.kill();
    scrollTween?.kill();
    if (!enabled || disposed) return;
    const travel = { phase: 0 };
    scrollTween = gsap.to(travel, {
      phase: 1,
      ease: 'none',
      onUpdate: () => {
        setPosition(Math.sin(Math.PI * travel.phase));
        onPosition(position);
      },
      scrollTrigger: { trigger: section, start: 'top 82%', end: 'bottom 22%', scrub: .35 }
    });
    scrollTrigger = scrollTween.scrollTrigger;
  }

  let cycle;
  let playing = false;
  function syncCycle() {
    cycle?.paused(!playing || !visible || document.hidden);
  }
  function stopCycle() {
    cycle?.kill();
    cycle = null;
    playing = false;
  }
  function animate(onFrame, onEnd) {
    stopCycle();
    const state = { angle: THREE.MathUtils.radToDeg(rotation), opening: position };
    playing = true;
    cycle = gsap.timeline({
      paused: true,
      defaults: { ease: 'sine.inOut' },
      onUpdate() {
        rotation = THREE.MathUtils.degToRad(state.angle);
        setPosition(state.opening);
        onFrame(position, Math.round(state.angle));
      },
      onComplete() {
        stopCycle();
        onEnd();
      }
    });
    cycle.to(state, { angle: -36, opening: 0, duration: 2.6 })
      .to(state, { opening: 1, duration: 3 }, 2.6)
      .to(state, { angle: 25, duration: 5.8 }, 2.6)
      .to(state, { opening: 0, angle: 0, duration: 3 }, 8.4);
    syncCycle();
  }
  function pauseCycle(paused) {
    playing = !paused;
    syncCycle();
  }
  document.addEventListener('visibilitychange', syncCycle);
  const resizeObserver = new ResizeObserver(resize);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncCycle();
    render();
  });
  destination.appendChild(renderer.domElement);
  resizeObserver.observe(destination);
  visibility.observe(destination);
  document.addEventListener('visibilitychange', render);

  function dispose() {
    if (disposed) return;
    disposed = true;
    stopCycle();
    document.removeEventListener('visibilitychange', syncCycle);
    followScroll(false);
    resizeObserver.disconnect();
    visibility.disconnect();
    document.removeEventListener('visibilitychange', render);
    canvas.removeEventListener('webglcontextlost', contextLost);
    const usedGeometries = new Set(), usedMaterials = new Set();
    scene.traverse(node => {
      if (node.isMesh) {
        usedGeometries.add(node.geometry);
        usedMaterials.add(node.material);
      }
    });
    usedGeometries.forEach(geometry => geometry.dispose());
    usedMaterials.forEach(material => { material.map?.dispose(); material.dispose(); });
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  function contextLost(event) {
    event.preventDefault();
    dispose();
    destination.dispatchEvent(new Event('battery-webgl-lost'));
    onFailure();
  }

  canvas.addEventListener('webglcontextlost', contextLost);
  resize();
  function turn(degrees) {
    rotation = THREE.MathUtils.degToRad(degrees);
    setPosition(position);
  }
  return { animate, pauseCycle, stopCycle, setPosition, turn, followScroll, dispose };
}
