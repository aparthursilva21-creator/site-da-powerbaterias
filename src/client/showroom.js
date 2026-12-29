import * as THREE from 'three';

// The fixed plinth, the segmented collar and the car have separate transforms.
export function buildTurntable(scene, height, radius) {
  const base = new THREE.Group();
  base.position.y = height;
  scene.add(base);
  const collar = new THREE.Group();
  base.add(collar);
  const metal = new THREE.MeshStandardMaterial({ color: 0x161a1e, metalness: .8, roughness: .28 });
  const lip = new THREE.MeshStandardMaterial({ color: 0x566167, metalness: .95, roughness: .22 });
  const deck = new THREE.MeshPhysicalMaterial({ color: 0x0c1014, metalness: .18, roughness: .55, specularIntensity: .13 });
  const neon = new THREE.MeshBasicMaterial({ color: 0x4eca70, toneMapped: false });
  const green = neon.color.clone();
  function add(parent, geometry, material, y) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    parent.add(mesh);
    return mesh;
  }
  function drum(r, depth, top, material) {
    return add(base, new THREE.CylinderGeometry(r,r,depth,128), material, top - depth / 2);
  }
  drum(radius, .17, -.045, metal);
  drum(radius * .985, .012, -.035, lip);
  drum(radius * .98, .045, 0, deck).receiveShadow = true;
  drum(radius * 1.01, .03, -.18, lip);
  const line = add(base, new THREE.RingGeometry(radius * .95, radius * .963,128),neon,.001);
  line.rotation.x = -Math.PI / 2;
  const segment = new THREE.CylinderGeometry(radius+.004,radius+.004,.036,24,1,true,0,.55);
  for (let i=0; i<8; i++) add(collar,segment,neon,-.12).rotation.y = i * Math.PI/4;

  // Fixed studio lamps behind the plinth. Their spread fades into the fog.
  const wash = new THREE.ShaderMaterial({
    uniforms: { power: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p; uniform float power;
      void main(){
        float x=abs(p.x-.5);
        float haze=exp(-x*8.)*exp(-p.y*4.);
        float strip=exp(-x*240.)*smoothstep(.1,.3,p.y);
        float fade=smoothstep(.0,.18,p.y)*(1.-smoothstep(.69,1.,p.y));
        gl_FragColor=vec4(.13,.98,.44,power*fade*(strip+.18*haze+.09*exp(-x*30.)));
      }`,
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending
  });
  for (const side of [-1,1]) {
    const light = add(base,new THREE.PlaneGeometry(4,4),wash,1.8);
    light.position.x = -2.9 + side*2.53;
    light.position.z = -2.9 - side*2.53;
    light.rotation.y = .73;
  }

  // Radial falloff on the floor beneath the light strips.
  const glow = new THREE.ShaderMaterial({
    uniforms: { power: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p; uniform float power;
      void main(){
        float d=length(p);
        float spill=exp(-abs(d-.365)*44.);
        gl_FragColor=vec4(.07,.95,.34,power*spill*.38);
      }`,
    blending: THREE.AdditiveBlending, transparent:true, depthWrite:false
  });
  const spill = add(base,new THREE.PlaneGeometry(radius*2.74,radius*2.74),glow,-.213);
  spill.rotation.x = -Math.PI/2;
  return { collar, illuminate(value) {
    neon.color.copy(green).multiplyScalar(value);
    glow.uniforms.power.value = wash.uniforms.power.value = value;
  }};
}

// Split the download from parsing so the loading state covers GPU preparation too.
export async function loadSedan(loader, url, report) {
  const progress = event => {
    if (event.lengthComputable) report(Math.min(99, Math.round(event.loaded * 100 / event.total)));
  };
  if ('DecompressionStream' in window) {
    try {
      const bytes = await new THREE.FileLoader().setResponseType('arraybuffer').loadAsync(url+'.gz',progress);
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const buffer = await new Response(stream).arrayBuffer();
      return await loader.parseAsync(buffer, new URL('.',url).href);
    } catch {
      // Hosts without binary gzip support can still serve the source GLB.
    }
  }
  return loader.loadAsync(url,progress);
}

// Reflections from narrow softboxes outline the panel curves without lighting
// the entire upper hemisphere. Kept outside the visible scene.
export function studioRig() {
  const rig = new THREE.Scene();
  rig.background = new THREE.Color(0x353e49);
  const panel = (position, size, color, gain) => {
    const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    material.color.multiplyScalar(gain);
    const box = new THREE.Mesh(new THREE.PlaneGeometry(...size), material);
    box.position.set(...position);
    box.lookAt(0,0,0);
    rig.add(box);
  };
  for (const sign of [-1, 1]) {
    panel([sign*4, 2.5, 0], [10,.26], 0xe6efff, 8);
    panel([sign*4, .55, 0], [9,.09], 0x65ff94, 2);
    panel([sign*3, 1, -4], [.18,4], 0x66ff97, 6);
  }
  panel([0, 3, -4], [9,.32], 0xf2f6ff, 6);
  panel([0, .6, 5], [7,.48], 0xcbdfff, 3);
  panel([-2, 5, 1], [.16,7], 0xffffff, 4);
  panel([0,-1.3,5],[9,1.7],0xc6c9d0,.74);
  for (const side of [-1,1]) {
    panel([side*5,-.9,0],[10,1.05],0x9ca3ab,1.08);
    panel([side*4,.09,0],[10,.14],0xb5ffd4,1.25);
  }
  return rig;
}

// Follow the curved upper intake of the Sport Sedan in its own coordinates.
export function detailFront(car, lamps) {
  const graphite = new THREE.MeshStandardMaterial({color:0x494d52, metalness:.55, roughness:.35});
  const blades = new THREE.InstancedMesh(new THREE.BoxGeometry(.012,1,.018), graphite, 17);
  const blade = new THREE.Object3D();
  for (let i=-8; i<=8; i++) {
    const x = i * .047;
    const height = .216 - Math.max(0, Math.abs(x)-.31)*1.17;
    blade.position.set(x,.532,2.28-.28*x*x);
    blade.scale.set(i === 0 ? 1.9 : 1,height,1);
    blade.rotation.x = -.22;
    blade.updateMatrix();
    blades.setMatrixAt(i+8,blade.matrix);
  }
  car.add(blades);
  const white = new THREE.MeshStandardMaterial({color:0xe9f7ff,emissive:0xb8ddff,emissiveIntensity:3});
  lamps.add(white);
  // A shallow optical bloom follows each projector and vanishes from behind.
  const bloom = new THREE.ShaderMaterial({
    uniforms: { gain: { value: 0 } },
    vertexShader: `varying vec2 p; varying float facing;
      void main(){
        p=uv-.5;
        vec4 view=modelViewMatrix*vec4(position,1.);
        facing=max(dot(normalize(normalMatrix*normal),normalize(-view.xyz)),0.);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `varying vec2 p; varying float facing; uniform float gain;
      void main(){
        float glow=exp(-length(p)*10.)+.38*exp(-length(p*vec2(4.,45.)));
        gl_FragColor=vec4(.56,.78,1.,glow*gain*facing);
      }`,
    blending: THREE.AdditiveBlending, transparent:true, depthWrite:false
  });
  for (const sign of [-1,1]) {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(.64,.38),bloom);
    beam.position.set(sign*.61,.65,2.197);
    beam.rotation.y = sign*.45;
    car.add(beam);
    const points = [[.501,.652,2.194],[.545,.616,2.193],[.625,.615,2.161],
      [.665,.66,2.137],[.683,.616,2.13],[.749,.624,2.085],[.806,.664,2.026]];
    const path = new THREE.CatmullRomCurve3(points.map(([x,y,z])=>new THREE.Vector3(sign*x,y,z)));
    car.add(new THREE.Mesh(new THREE.TubeGeometry(path,36,.006,6,false),white));
  }
  return value => { bloom.uniforms.gain.value = value; };
}
