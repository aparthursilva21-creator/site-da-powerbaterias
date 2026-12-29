import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// The showroom uses Z for length. The cutaway uses X and has a detachable lid.
export function addBatteryDetails(shell, top, { length, width, height, lid, base = 0, lengthOnX = false }) {
  const frame = (parent, y) => {
    const group = new THREE.Group();
    group.position.y = y;
    group.rotation.y = lengthOnX ? 0 : -Math.PI / 2;
    group.scale.set(length, height, width);
    parent.add(group);
    return group;
  };
  const walls = frame(shell, base);
  const handle = frame(top, lid);
  const nylon = new THREE.MeshStandardMaterial({ color: 0x171a1e, roughness: .39 });
  const ribs = new THREE.MeshStandardMaterial({ color: 0x33383c, roughness: .5 });
  function block(parent, x, y, z, w, h, d, material) {
    const part = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 1, .008), material);
    part.position.set(x, y, z);
    parent.add(part);
  }
  // Folded U handle rests behind the cell plugs.
  block(handle, 0, .031, -.36, .61, .059, .093, nylon);
  block(handle, 0, .035, -.36, .33, .067, .105, ribs);
  for (const s of [-1, 1]) {
    block(handle, s * .29, .031, -.175, .032, .057, .38, nylon);
    block(handle, s * .31, .033, 0, .045, .075, .105, ribs);
    for (const z of [-.32, -.24, .24, .32]) {
      block(walls, s * .503, .46, z, .011, .73, .027, ribs);
    }
  }

  // Generic educational label. No product-specific ratings or manufacturer marks.
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#161a1e';
  ctx.fillRect(0, 0, 1024, 320);
  ctx.fillStyle = '#88d451';
  ctx.fillRect(0, 0, 18, 320);
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText('MODELO ILUSTRATIVO', 62, 77);
  ctx.fillStyle = '#edf0f2';
  ctx.font = 'bold 88px sans-serif';
  ctx.fillText('CHUMBO-ÁCIDO', 56, 196, 690);
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText('BATERIA AUTOMOTIVA', 63, 267);
  ctx.strokeStyle = '#70797f';
  ctx.strokeRect(791, 51, 178, 218);
  ctx.font = 'bold 82px sans-serif';
  ctx.fillText('Pb', 820, 191);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const sticker = new THREE.MeshStandardMaterial({ map, roughness: .48 });
  for (const s of [-1, 1]) {
    block(walls, 0, .535, s * .504, .86, .49, .014, nylon);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(.842, .46), sticker);
    label.position.set(0, .535, s * .512);
    label.rotation.y = s > 0 ? 0 : Math.PI;
    walls.add(label);
  }
}
