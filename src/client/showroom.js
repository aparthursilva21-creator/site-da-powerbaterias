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
  const neon = new THREE.MeshBasicMaterial({ color: 0x52ff80, toneMapped: false });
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
    light.position.x = -2.6 + side*2.85;
    light.position.z = -2.9 - side*2.54;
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
