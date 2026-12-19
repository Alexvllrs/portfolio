/**
 * La feuille qui se détache : une carte de projet quitte sa place (la bande 3D ou la grille « Tout voir »)
 * et vient se poser en grand à côté de la fiche, puis fait le chemin inverse à la fermeture.
 *
 * En plein vol, la feuille est rigide (elle glisse et grandit sans s'étirer) et se courbe avec la même forme
 * que les feuilles de la scène 3D. Au départ et à l'arrivée, elle reprend point par point la forme réelle de la
 * feuille de la scène (positions à l'écran et éclairage fournis par scene.shapeOf) : le passage de l'une à l'autre
 * est invisible. Le canvas est un `popover`, donc au-dessus de la fiche et de son fond.
 */
import * as THREE from 'three';

const NU = 64; // finesse de la feuille (segments en largeur et en hauteur)
const NV = 32;

const vertex = /* glsl */ `
  attribute vec3 aSrc;   // forme de départ : x, y en px, éclairage
  attribute vec3 aDst;   // forme d'arrivée
  uniform vec2 uSrcC, uSrcS, uDstC, uDstS, uView;
  uniform float uT, uDir, uPeak, uCamZ;
  varying vec2 vUv;
  varying float vShade;

  float ease(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }
  float fold(float x, float y) { return exp(-x * x / 80.0) * (1.5 * cos(x * 0.38) + 0.85 * sin(x * 0.76) + 0.07 * x * y); }

  // Plein vol : la feuille est rigide, seule sa courbure change. Le bord resté derrière (opposé au sens du
  // mouvement) est celui qui se soulève, comme une feuille qu'on tire.
  vec3 surf(vec2 p) {
    float e = ease(uT);
    vec2 c = mix(uSrcC, uDstC, e);
    vec2 s = mix(uSrcS, uDstS, e);
    float x = ((uDir > 0.0 ? 1.0 - p.x : p.x) * 2.0 - 1.0) * 3.2;
    float y = (0.5 - p.y) * 4.0;
    float z = fold(x, y) * uPeak * sin(3.14159 * uT) * s.x / 6.4;
    float tilt = 0.05 * uDir * sin(3.14159 * uT);
    vec2 o = (p - 0.5) * s;
    return vec3(c + vec2(o.x * cos(tilt) - o.y * sin(tilt), o.x * sin(tilt) + o.y * cos(tilt)), z);
  }
  // la même perspective que la caméra de la scène : ce qui se rapproche grandit
  vec2 screen(vec3 q) { return (q.xy - uView * 0.5) * (uCamZ / (uCamZ - q.z)) + uView * 0.5; }

  void main() {
    vUv = uv;
    vec2 p = vec2(uv.x, 1.0 - uv.y);
    vec3 s = surf(p);
    const float e = 0.004;
    vec3 du = surf(p + vec2(e, 0.0)) - s;
    vec3 dv = surf(p + vec2(0.0, e)) - s;
    du.y = -du.y;
    dv.y = -dv.y;
    vec3 n = normalize(cross(dv, du));
    float diffuse = max(dot(n, normalize(vec3(-0.35, 0.3, 0.88))), 0.0);
    float shine = pow(max(dot(n, normalize(vec3(0.25, 0.2, 0.94))), 0.0), 30.0);
    float flight = mix(1.0, 0.55 + 0.5 * diffuse + 0.1 * shine, clamp(uPeak * sin(3.14159 * uT) * 1.6, 0.0, 1.0));

    // au départ et à l'arrivée, on prend exactement la forme et l'éclairage de la vraie feuille
    float ws = 1.0 - smoothstep(0.0, 0.4, uT);
    float wd = smoothstep(0.6, 1.0, uT);
    vec2 pos = mix(mix(screen(s), aSrc.xy, ws), aDst.xy, wd);
    vShade = mix(mix(flight, aSrc.z, ws), aDst.z, wd);
    gl_Position = vec4(pos.x / uView.x * 2.0 - 1.0, 1.0 - pos.y / uView.y * 2.0, 0.0, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uTex;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vShade;

  void main() {
    // coins arrondis : exactement le calcul des feuilles de la scène (unités de la feuille : 6,4 x 4)
    vec2 half_ = vec2(3.2, 2.0);
    vec2 q = abs((vUv - 0.5) * half_ * 2.0) - half_ + 0.22;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.22;
    float alpha = clamp(0.5 - d / max(fwidth(d), 0.0005), 0.0, 1.0) * uOpacity;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(texture2D(uTex, vUv).rgb * vShade, alpha);
  }
`;

const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const dist = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
/** Centre, largeur et hauteur d'une carte donnée par ses 4 coins. */
const rectOf = (c) => ({
  x: (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4,
  y: (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4,
  w: (dist(c[0], c[1]) + dist(c[2], c[3])) / 2,
  h: (dist(c[0], c[2]) + dist(c[1], c[3])) / 2,
});
/** Une carte plate à ces 4 coins, au format des sommets de la feuille (x, y, éclairage). */
function flat(c, out) {
  let k = 0;
  for (let iv = 0; iv <= NV; iv++) {
    const v = iv / NV;
    for (let iu = 0; iu <= NU; iu++) {
      const u = iu / NU;
      out[k++] = (c[0][0] * (1 - u) + c[1][0] * u) * (1 - v) + (c[2][0] * (1 - u) + c[3][0] * u) * v;
      out[k++] = (c[0][1] * (1 - u) + c[1][1] * u) * (1 - v) + (c[2][1] * (1 - u) + c[3][1] * u) * v;
      out[k++] = 1;
    }
  }
}

export function createFlyer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.Camera(); // inutile : le shader écrit directement les positions à l'écran
  const vec = () => new THREE.Vector2();
  const uniforms = {
    uTex: { value: null },
    uSrcC: { value: vec() }, uSrcS: { value: vec() },
    uDstC: { value: vec() }, uDstS: { value: vec() },
    uView: { value: vec() },
    uT: { value: 0 },
    uDir: { value: 1 },
    uPeak: { value: 0.6 },
    uCamZ: { value: 1000 },
    uOpacity: { value: 1 },
  };
  const geometry = new THREE.PlaneGeometry(1, 1, NU, NV);
  const count = (NU + 1) * (NV + 1);
  const srcAttr = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const dstAttr = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  srcAttr.setUsage(THREE.DynamicDrawUsage);
  dstAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aSrc', srcAttr);
  geometry.setAttribute('aDst', dstAttr);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment, transparent: true, side: THREE.DoubleSide }),
  );
  mesh.frustumCulled = false;
  scene.add(mesh);

  const textures = new Map();
  let token = 0;
  let size = '';

  function fit() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (size === `${w}x${h}`) return;
    size = `${w}x${h}`;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    uniforms.uView.value.set(w, h);
    uniforms.uCamZ.value = h / 2 / Math.tan((30 * Math.PI) / 360);
  }

  function texture(art) {
    if (!textures.has(art)) {
      const t = new THREE.CanvasTexture(art);
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      textures.set(art, t);
    }
    return textures.get(art);
  }

  function show() {
    if (canvas.matches(':popover-open')) canvas.hidePopover(); // pour repasser au-dessus de la fiche
    canvas.showPopover();
  }

  /** Un point de départ ou d'arrivée : 4 coins, une fonction qui les renvoie, ou { corners, shape } (voir scene.shapeOf). */
  const resolve = (x) => (typeof x === 'function' ? x() : Array.isArray(x) ? { corners: x } : x);
  function fill(attr, spot) {
    if (spot.shape) attr.array.set(spot.shape(NU, NV)); else flat(spot.corners, attr.array);
    attr.needsUpdate = true;
  }

  return {
    /**
     * Fait voler la carte `art` de `from` vers `to` (voir `resolve`). Les deux sont relus à chaque image : la
     * vraie feuille bouge un peu avec la souris. Résout true à l'arrivée, false si un autre vol l'a remplacé.
     * La carte reste affichée à l'arrivée.
     * fade : 'in' ou 'out' pour un vol sans point de départ (la carte apparaît ou disparaît en glissant).
     */
    go(art, from, to, { duration = 480, fade = null, onProgress } = {}) {
      fit();
      uniforms.uTex.value = texture(art);
      let a = resolve(from);
      let b = resolve(to);
      uniforms.uDir.value = rectOf(b.corners).x >= rectOf(a.corners).x ? 1 : -1;
      show();
      const id = ++token;
      const start = performance.now();
      const draw = (t) => {
        a = resolve(from) ?? a;
        b = resolve(to) ?? b;
        const ra = rectOf(a.corners);
        const rb = rectOf(b.corners);
        uniforms.uSrcC.value.set(ra.x, ra.y);
        uniforms.uSrcS.value.set(ra.w, ra.h);
        uniforms.uDstC.value.set(rb.x, rb.y);
        uniforms.uDstS.value.set(rb.w, rb.h);
        fill(srcAttr, a);
        fill(dstAttr, b);
        uniforms.uT.value = t;
        uniforms.uOpacity.value = fade === 'in' ? smooth(0, 0.5, t) : fade === 'out' ? 1 - smooth(0.5, 1, t) : 1;
        renderer.render(scene, camera);
        onProgress?.(t);
      };
      return new Promise((resolvePromise) => {
        const step = (now) => {
          if (id !== token) { resolvePromise(false); return; }
          const t = Math.min((now - start) / duration, 1);
          draw(t);
          if (t < 1) requestAnimationFrame(step); else resolvePromise(true);
        };
        draw(0);
        requestAnimationFrame(step);
      });
    },

    /** Reposer la carte à plat à cet endroit (par exemple quand la fenêtre change de taille). */
    place(art, at) {
      fit();
      uniforms.uTex.value = texture(art);
      const r = rectOf(at);
      uniforms.uSrcC.value.set(r.x, r.y);
      uniforms.uSrcS.value.set(r.w, r.h);
      uniforms.uDstC.value.set(r.x, r.y);
      uniforms.uDstS.value.set(r.w, r.h);
      fill(srcAttr, { corners: at });
      fill(dstAttr, { corners: at });
      uniforms.uT.value = 1;
      uniforms.uOpacity.value = 1;
      renderer.render(scene, camera);
    },

    hide() {
      token++;
      if (canvas.matches(':popover-open')) canvas.hidePopover();
      renderer.clear();
    },
  };
}
