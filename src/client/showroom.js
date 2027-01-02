import * as THREE from 'three';
// Analytic reflections on brushed concrete. The two soft light footprints
// are anchored to the front lamps in world space, without a second scene pass.
export function buildFloor(scene, height) {
  const uniforms = { light: {value: 0}, beam: {value: 0} };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26,26), new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader: `
      varying vec3 world;
      varying vec4 clip;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        clip=projectionMatrix*viewMatrix*vec4(world,1.);
        gl_Position=clip;
      }`,
    fragmentShader: `
      varying vec3 world;
      varying vec4 clip;
      uniform float light,beam;
      float noise(vec2 p){
        vec3 v=fract(vec3(p.xyx)*.1031);
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float lamp(vec2 pos,vec2 eye){
        vec2 axis=normalize(eye-pos);
        vec2 delta=world.xz-pos;
        float u=clamp(dot(delta,axis),0.,20.);
        float v=dot(delta,vec2(-axis.y,axis.x));
        return smoothstep(.05,.55,u)*exp(-u*.64-v*v*23.)*smoothstep(-.1,.7,axis.y);
      }
      void main(){
        vec2 p=world.xz;
        vec2 edges=abs(clip.xy/clip.w);
        float fade=(1.-smoothstep(.62,.998,length(edges*vec2(.87,.76))))
          *(1.-smoothstep(.85,.995,max(edges.x,edges.y)))*(1.-smoothstep(2.4,6.,length(p)));
        float grain=.65+.20*noise(floor(p*130.))+.28*noise(floor(p*vec2(14.,165.)));
        float shine=lamp(vec2(.71,2.18),cameraPosition.xz)+lamp(vec2(-.71,2.18),cameraPosition.xz);
        vec3 c=vec3(.155,.169,.16)*light+vec3(.53,.55,.53)*shine*beam;
        gl_FragColor=vec4(c*grain,fade*.78);
      }`
  }));
  floor.rotation.x=-Math.PI/2;
  floor.position.y=height;
  floor.renderOrder=-1;
  scene.add(floor);
  return uniforms;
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
  rig.background = new THREE.Color(0x525862);
  const panel = (position, size, color, gain) => {
    const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    material.color.multiplyScalar(gain);
    const box = new THREE.Mesh(new THREE.PlaneGeometry(...size), material);
    box.position.set(...position);
    box.lookAt(0,0,0);
    rig.add(box);
  };
  for (const sign of [-1, 1]) {
    panel([sign*4, 2.5, 0], [10,.26], 0xe6efff, 5);
    panel([sign*4, .55, 0], [9,.12], 0xe0fff4, 4.1);
    panel([sign*3, 1, -4], [.18,4], 0xb3ffd1, 1.95);
  }
  panel([0, 3, -4], [9,.32], 0xf2f6ff, 6);
  panel([0, .6, 5], [7,.48], 0xcbdfff, 3);
  panel([-2, 5, 1], [.16,7], 0xffffff, 4);
  panel([0,-1.3,5],[9,1.7],0xc6c9d0,.74);
  for (const side of [-1,1]) {
    panel([side*5,-.9,0],[10,1.05],0x9ca3ab,1.08);
    panel([side*4,.09,0],[10,.2],0xe2f3ff,2.45);
  }
  return rig;
}

// Optical falloff only. The guides and projectors are geometry in the GLB.
export function detailFront(car) {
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
    beam.position.set(sign*.59,.657,2.277);
    beam.rotation.y = sign*.43;
    car.add(beam);
  }
  return value => { bloom.uniforms.gain.value = value; };
}
