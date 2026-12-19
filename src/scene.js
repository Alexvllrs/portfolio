/**
 * La scène 3D : une feuille par projet (les écrans) + un sol en grille.
 *
 * L'idée de la courbure : la déformation est fixée à un endroit de la scène
 * (BEND.center), pas à un écran. Chaque feuille se plie en passant à cet endroit,
 * comme du papier qui glisse sur une forme.
 */
import * as THREE from 'three';
import { projects, paintCard, CARD_W, CARD_H } from './projects.js';

/** Réglages de la courbure : les seuls chiffres à toucher pour la retoucher. */
export const BEND = {
  center: 0.0,      // position horizontale du pli dans la scène
  spread: 80,       // largeur de la zone pliée (plus grand = plus large)
  bulge: 1.5,       // bombé vers la caméra au centre
  wave: 0.85,       // force de la forme en S
  saddle: 0.07,     // torsion en selle (coins opposés relevés)
  speedBoost: 1.3,  // courbure ajoutée quand on scrolle vite
};

const SHEET_W = 6.4;
const SHEET_H = 4.0;
const SPACING = 7.4;

const sheetVertex = /* glsl */ `
  uniform float uAmp, uCenter, uSpread, uBulge, uWave, uSaddle;
  varying vec2 vUv;
  varying float vShade;

  // hauteur de la feuille (vers la caméra) au point (x dans la scène, x/y sur la feuille)
  float lift(float worldX, vec2 local) {
    float x = worldX - uCenter;
    float env = exp(-x * x / uSpread);
    float shape = uBulge * cos(x * 0.38) + uWave * sin(x * 0.76);
    return env * (shape + uSaddle * local.x * local.y) * uAmp;
  }

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);

    // la pente, mesurée avec deux points voisins, donne l'éclairage
    const float e = 0.02;
    float h  = lift(wp.x, position.xy);
    float hx = lift(wp.x + e, position.xy + vec2(e, 0.0));
    float hy = lift(wp.x, position.xy + vec2(0.0, e));
    vec3 n = normalize(vec3(h - hx, h - hy, e));

    float diffuse = max(dot(n, normalize(vec3(-0.35, 0.3, 0.88))), 0.0);
    float shine = pow(max(dot(n, normalize(vec3(0.25, 0.2, 0.94))), 0.0), 30.0);
    vShade = 0.55 + 0.5 * diffuse + 0.1 * shine;

    wp.z += h;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const sheetFragment = /* glsl */ `
  uniform sampler2D uTex;
  uniform float uActive, uFade;
  varying vec2 vUv;
  varying float vShade;

  void main() {
    // coins arrondis, avec un bord lissé sur un pixel
    vec2 half_ = vec2(${(SHEET_W / 2).toFixed(1)}, ${(SHEET_H / 2).toFixed(1)});
    vec2 q = abs((vUv - 0.5) * half_ * 2.0) - half_ + 0.22;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.22;
    float alpha = clamp(0.5 - d / max(fwidth(d), 0.0005), 0.0, 1.0) * uFade;
    if (alpha < 0.002) discard;

    vec3 col = texture2D(uTex, vUv).rgb * vShade * mix(0.38, 1.0, uActive);
    gl_FragColor = vec4(col, alpha);
  }
`;

const floorVertex = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const floorFragment = /* glsl */ `
  uniform float uScroll;
  uniform vec3 uAccent;
  varying vec3 vW;

  void main() {
    float dist = length(vW.xz - vec2(0.0, 12.0));
    vec2 cell = vec2(vW.x + uScroll, vW.z) / 1.4;
    vec2 lines = abs(fract(cell - 0.5) - 0.5) / max(fwidth(cell), vec2(0.0001));
    float grid = 1.0 - min(min(lines.x, lines.y), 1.0);
    float fade = clamp(1.0 - dist / 38.0, 0.0, 1.0);
    fade *= fade * smoothstep(16.0, 9.0, vW.z);
    float glow = exp(-vW.x * vW.x / 60.0) * exp(-abs(vW.z + 1.0) / 6.0) * 0.1;
    gl_FragColor = vec4(vec3(grid * fade * 0.14) + uAccent * glow, 1.0);
  }
`;

// Les couleurs sont passées telles quelles aux shaders (pas de conversion d'espace).
const rawColor = (hex) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);

export function createScene(canvas, { reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x060607, 1);
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 140);
  let camDistance = 10;

  const shared = {
    uAmp: { value: 1 },
    uCenter: { value: BEND.center },
    uSpread: { value: BEND.spread },
    uBulge: { value: BEND.bulge },
    uWave: { value: BEND.wave },
    uSaddle: { value: BEND.saddle },
    uFade: { value: 0 },
  };

  const geometry = new THREE.PlaneGeometry(SHEET_W, SHEET_H, 96, 48);
  const sheets = projects.map((project, i) => {
    const art = document.createElement('canvas');
    art.width = CARD_W;
    art.height = CARD_H;
    const texture = new THREE.CanvasTexture(art);
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const material = new THREE.ShaderMaterial({
      uniforms: { ...shared, uTex: { value: texture }, uActive: { value: 0 } },
      vertexShader: sheetVertex,
      fragmentShader: sheetFragment,
      transparent: true,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false; // la courbure sort de la boîte englobante d'origine
    scene.add(mesh);
    return { mesh, art, texture, project, i };
  });

  const floorUniforms = { uScroll: { value: 0 }, uAccent: { value: rawColor(projects[0].accent) } };
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 70),
    new THREE.ShaderMaterial({
      uniforms: floorUniforms,
      vertexShader: floorVertex,
      fragmentShader: floorFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -2.5, -10);
  scene.add(floor);

  const accentTarget = rawColor(projects[0].accent);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const corner = new THREE.Vector3();
  let seen = { pos: 0, plunge: 0, exit: 0 }; // dernier état affiché, pour savoir où est chaque feuille
  let hidden = -1; // feuille détachée de la bande (affichée en grand par la fiche projet)

  return {
    /** Le dessin de la feuille i (le même que sa texture). */
    art: (i) => sheets[i].art,
    /** Cache la feuille i (elle s'est détachée), ou la remet (sans argument). */
    hide(i) { hidden = i; sheets[i].mesh.visible = false; },
    show() { hidden = -1; },

    /**
     * La forme réelle de la feuille i à l'écran, en (nu+1) x (nv+1) sommets (de gauche à droite, du haut vers le bas) :
     * pour chacun x et y en pixels et l'éclairage. Même calcul que le shader de la feuille, pour que la carte volante
     * puisse s'y substituer sans qu'on voie la différence.
     */
    shapeOf(i, nu, nv) {
      const { mesh } = sheets[i];
      mesh.updateMatrixWorld();
      const amp = shared.uAmp.value;
      const lift = (wx, lx, ly) => {
        const x = wx - BEND.center;
        return Math.exp(-x * x / BEND.spread) * (BEND.bulge * Math.cos(x * 0.38) + BEND.wave * Math.sin(x * 0.76) + BEND.saddle * lx * ly) * amp;
      };
      const e = 0.02;
      const out = new Float32Array((nu + 1) * (nv + 1) * 3);
      let k = 0;
      for (let iv = 0; iv <= nv; iv++) {
        for (let iu = 0; iu <= nu; iu++) {
          const lx = (iu / nu - 0.5) * SHEET_W;
          const ly = (0.5 - iv / nv) * SHEET_H;
          corner.set(lx, ly, 0).applyMatrix4(mesh.matrixWorld);
          const h = lift(corner.x, lx, ly);
          const nx = h - lift(corner.x + e, lx + e, ly);
          const ny = h - lift(corner.x, lx, ly + e);
          const inv = 1 / Math.hypot(nx, ny, e);
          const diffuse = Math.max((-0.35 * nx + 0.3 * ny + 0.88 * e) * inv / 0.9935, 0);
          const shine = Math.max((0.25 * nx + 0.2 * ny + 0.94 * e) * inv / 0.9930, 0) ** 30;
          corner.z += h;
          corner.project(camera);
          out[k++] = (corner.x + 1) / 2 * window.innerWidth;
          out[k++] = (1 - corner.y) / 2 * window.innerHeight;
          out[k++] = 0.55 + 0.5 * diffuse + 0.1 * shine;
        }
      }
      return out;
    },

    /**
     * Les 4 coins de la feuille i à l'écran, en pixels (haut-gauche, haut-droit, bas-gauche, bas-droit),
     * pliure comprise (ou à plat si flat). null si cette feuille n'est pas affichée au centre.
     */
    cornersOf(i, flat = false) {
      if (Math.abs(seen.pos - i) > 0.5 || seen.plunge < 0.9 || seen.exit > 0.1) return null;
      const { mesh } = sheets[i];
      mesh.updateMatrixWorld();
      return [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => {
        const lx = sx * SHEET_W / 2;
        const ly = sy * SHEET_H / 2;
        corner.set(lx, ly, 0).applyMatrix4(mesh.matrixWorld);
        const x = corner.x - BEND.center;
        // même formule que le shader : la feuille est bombée vers la caméra
        if (!flat) corner.z += Math.exp(-x * x / BEND.spread)
          * (BEND.bulge * Math.cos(x * 0.38) + BEND.wave * Math.sin(x * 0.76) + BEND.saddle * lx * ly) * shared.uAmp.value;
        corner.project(camera);
        return [(corner.x + 1) / 2 * window.innerWidth, (1 - corner.y) / 2 * window.innerHeight];
      });
    },

    async paint() {
      await Promise.all(sheets.map(async ({ art, texture, project, i }) => {
        await paintCard(art, project, i);
        texture.needsUpdate = true;
      }));
    },

    resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const aspect = w / h;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(w, h, false);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      // part de la largeur prise par l'écran central. Sur un écran large et peu haut,
      // on la réduit pour que l'image ne passe pas sous le menu.
      const fill = aspect < 1 ? 0.9 : Math.min(0.52, 0.84 / aspect);
      const tan = Math.tan((camera.fov * Math.PI) / 360);
      camDistance = Math.max(SHEET_W / (fill * 2 * tan * aspect), 8);
    },

    /** Numéro de l'écran sous le pointeur, ou -1. (Approximation : on ignore la courbure.) */
    pick(x, y) {
      pointer.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(sheets.filter((s) => s.mesh.visible).map((s) => s.mesh));
      return hit.length ? sheets.findIndex((s) => s.mesh === hit[0].object) : -1;
    },

    /** Machine lente : on réduit la résolution une bonne fois. */
    lowerQuality() {
      if (pixelRatio <= 1) return;
      pixelRatio = 1;
      this.resize();
    },

    /**
     * pos    : écran au centre (0 à 5, valeurs intermédiaires pendant le mouvement)
     * speed  : vitesse du défilement, entre 0 et 1
     * plunge : 0 sur le hero, 1 quand on est arrivé dans la scène
     * exit   : 0 dans la scène, 1 quand on en est sorti
     */
    render({ pos, speed, plunge, exit, mouse, dt }) {
      seen = { pos, plunge, exit };
      shared.uAmp.value = (reducedMotion ? 0.2 : 1) * (1 + speed * BEND.speedBoost);
      shared.uFade.value = THREE.MathUtils.smoothstep(plunge, 0.1, 0.7);
      floorUniforms.uScroll.value = pos * SPACING;

      const active = THREE.MathUtils.clamp(Math.round(pos), 0, sheets.length - 1);
      accentTarget.setStyle(projects[active].accent, THREE.LinearSRGBColorSpace);
      floorUniforms.uAccent.value.lerp(accentTarget, 1 - Math.exp(-dt * 4));

      for (const { mesh, i } of sheets) {
        const rel = i - pos;
        mesh.visible = Math.abs(rel) < 3.6 && i !== hidden;
        mesh.position.set(rel * SPACING, 0.3, -Math.abs(rel));
        mesh.rotation.y = THREE.MathUtils.clamp(-rel * 0.16, -0.6, 0.6);
        mesh.material.uniforms.uActive.value = Math.max(0, 1 - Math.abs(rel));
      }

      camera.position.set(
        mouse.x * 1.6 * (1 - exit),
        0.55 - mouse.y * 0.55 + (1 - plunge) * 2.6 + exit * 3.4,
        camDistance + (1 - plunge) * 14 + exit * 10,
      );
      camera.lookAt(0, -exit * 0.8, 0);
      renderer.render(scene, camera);
    },
  };
}
