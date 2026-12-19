/**
 * Courbure d'une carte au survol (vue d'ensemble) : même forme et même éclairage que les feuilles
 * de la scène 3D (voir scene.js), mais sur une seule carte à la fois, là où se trouve la souris.
 * Un seul canvas WebGL transparent, posé par-dessus la grille ; la carte survolée est masquée
 * dans la page et redessinée ici, plane au repos puis pliée.
 */
import * as THREE from 'three';

const RADIUS = 14; // coins arrondis, comme les cartes de la grille (px)

const vertex = /* glsl */ `
  uniform vec2 uSize;
  uniform float uAmp, uCx;
  varying vec2 vUv;
  varying float vShade;

  // hauteur vers la caméra au point p (de -0.5 à 0.5 sur la carte) ; même formule que la scène 3D
  float lift(vec2 p) {
    float x = (p.x * 2.0 - uCx) * 3.2;
    float env = exp(-x * x / 80.0);
    float shape = 1.5 * cos(x * 0.38) + 0.85 * sin(x * 0.76) + 0.07 * (p.x * 6.4) * (p.y * 4.0);
    return env * shape * uAmp * uSize.x / 6.4;
  }

  void main() {
    vUv = uv;
    const float e = 0.01;
    float h  = lift(position.xy);
    float hx = lift(position.xy + vec2(e, 0.0));
    float hy = lift(position.xy + vec2(0.0, e));
    vec3 n = normalize(vec3((h - hx) / (e * uSize.x), (h - hy) / (e * uSize.y), 1.0));
    float diffuse = max(dot(n, normalize(vec3(-0.35, 0.3, 0.88))), 0.0);
    float shine = pow(max(dot(n, normalize(vec3(0.25, 0.2, 0.94))), 0.0), 30.0);
    // à plat, la carte garde exactement ses couleurs ; l'éclairage arrive avec la courbure
    vShade = mix(1.0, 0.55 + 0.5 * diffuse + 0.1 * shine, min(uAmp * 1.5, 1.0));
    vec3 pos = position;
    pos.z += h;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec2 uSize;
  varying vec2 vUv;
  varying float vShade;

  void main() {
    vec2 q = abs((vUv - 0.5) * uSize) - uSize * 0.5 + ${RADIUS.toFixed(1)};
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ${RADIUS.toFixed(1)};
    float alpha = clamp(0.5 - d / max(fwidth(d), 0.0005), 0.0, 1.0);
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(texture2D(uTex, vUv).rgb * vShade, alpha);
  }
`;

export function createCurve(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const FOV = 30;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 6000);
  const geometry = new THREE.PlaneGeometry(1, 1, 64, 32);

  // une feuille par carte : chacune se courbe et se redresse à son rythme, même si la souris est déjà ailleurs
  const slots = new Map();
  let current = null;
  let raf = 0;
  let last = 0;
  let size = '';

  function slotFor(button, art) {
    let slot = slots.get(button);
    if (slot) return slot;
    const texture = new THREE.CanvasTexture(art);
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const uniforms = { uTex: { value: texture }, uSize: { value: new THREE.Vector2(1, 1) }, uAmp: { value: 0 }, uCx: { value: 0 } };
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment, transparent: true, side: THREE.DoubleSide }),
    );
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    slot = { button, mesh, uniforms, hovering: false, amp: 0, cx: 0, cy: 0, tx: 0, ty: 0 };
    slots.set(button, slot);
    return slot;
  }

  function fit() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (size === `${w}x${h}`) return;
    size = `${w}x${h}`;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // à cette distance, une unité de la scène vaut un pixel de la page
    camera.position.z = h / 2 / Math.tan((FOV * Math.PI) / 360);
    camera.updateProjectionMatrix();
  }

  function stop(slot) {
    slot.mesh.visible = false;
    slot.button.classList.remove('curving');
  }

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    fit();
    let busy = false;
    for (const slot of slots.values()) {
      if (!slot.mesh.visible) continue;
      // la carte se courbe vite, mais revient à plat lentement
      slot.amp += ((slot.hovering ? 0.55 : 0) - slot.amp) * (1 - Math.exp(-dt * (slot.hovering ? 9 : 3.2)));
      slot.cx += (slot.tx - slot.cx) * (1 - Math.exp(-dt * 12));
      slot.cy += (slot.ty - slot.cy) * (1 - Math.exp(-dt * 12));
      if (!slot.hovering && slot.amp < 0.01) { stop(slot); continue; }
      busy = true;
      const r = slot.button.getBoundingClientRect();
      slot.mesh.scale.set(r.width, r.height, 1);
      slot.mesh.position.set(r.left + r.width / 2 - window.innerWidth / 2, window.innerHeight / 2 - (r.top + r.height / 2), 0);
      slot.mesh.rotation.set(slot.cy * 0.07 * slot.amp, slot.cx * 0.1 * slot.amp, 0);
      slot.uniforms.uSize.value.set(r.width, r.height);
      slot.uniforms.uAmp.value = slot.amp;
      slot.uniforms.uCx.value = slot.cx;
    }
    renderer.render(scene, camera);
    if (busy) raf = requestAnimationFrame(frame);
    else { raf = 0; renderer.clear(); }
  }

  return {
    /** La souris entre sur une carte (button) dont le dessin est `art`. */
    enter(button, art) {
      const slot = slotFor(button, art);
      if (!slot.mesh.visible) { slot.cx = slot.tx; slot.cy = slot.ty; }
      slot.hovering = true;
      slot.mesh.visible = true;
      button.classList.add('curving');
      current = slot;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    },
    /** x et y de la souris sur la carte, de -1 à 1. */
    move(x, y) { if (current) { current.tx = x; current.ty = y; } },
    leave(button) { const slot = slots.get(button); if (slot) slot.hovering = false; },
    /** Remet tout à plat tout de suite (fermeture de la vue d'ensemble). */
    reset() {
      cancelAnimationFrame(raf);
      raf = 0;
      for (const slot of slots.values()) { slot.hovering = false; slot.amp = 0; stop(slot); }
      renderer.clear();
    },
  };
}
