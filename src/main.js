/**
 * Le scroll pilote tout : hero → plongée → 6 projets → sortie → footer.
 * On garde le scroll natif du navigateur (molette, doigt, clavier).
 */
import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/bricolage-grotesque/800.css';
import './style.css';
import { projects } from './projects.js';
import { createScene } from './scene.js';
import { createSound } from './sound.js';
import { createHud } from './hud.js';

const $ = (selector) => document.querySelector(selector);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const smooth = (t) => t * t * (3 - 2 * t);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const LAST = projects.length - 1;

const stage = $('#stage');
const root = document.documentElement;
const sound = createSound();
history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
const behindEntry = [$('main'), $('#foot'), $('#hud')];
behindEntry.forEach((el) => { el.inert = true; });

let scene = null;
try {
  scene = createScene($('#gl'), { reducedMotion });
} catch (error) {
  console.warn('WebGL indisponible', error);
  document.documentElement.classList.add('nogl');
}

/* ---------- repères de scroll ---------- */
let viewH = 0;   // hauteur de la fenêtre
let start = 0;   // scroll où l'écran 01 est au centre
let travel = 0;  // course entre l'écran 01 et le 06

function layout() {
  viewH = window.innerHeight;
  travel = LAST * viewH * 1.2;
  stage.style.height = `${travel + viewH}px`;
  start = stage.offsetTop;
  scene?.resize();
}
window.addEventListener('resize', layout);
layout();

const yOf = (i) => start + (i / LAST) * travel;
const scrollToY = (y) => window.scrollTo({ top: y, behavior: reducedMotion ? 'auto' : 'smooth' });
// sans 3D, il n'y a pas d'écran où aller : on ouvre directement la fiche
const goTo = (i) => (scene ? scrollToY(yOf(i)) : hud.open(i));
const footerTop = () => $('#foot').offsetTop;

/* ---------- HUD et fiche projet ---------- */
const hud = createHud({ goTo, onVideo: (playing) => sound.duck(playing), scene });
$('#brand').addEventListener('click', () => scrollToY(0));
$('#contact').addEventListener('click', () => scrollToY(footerTop()));

function updateHud() {
  const y = window.scrollY;
  // sur « Compétences » et « À propos », un fond derrière le nom et les boutons évite qu'ils se mélangent au texte
  const about = $('#about').getBoundingClientRect();
  const skills = $('#skills').getBoundingClientRect();
  $('#hud').classList.toggle('on-about', about.top < 40 || (skills.top < 40 && skills.bottom > 40));
  const max = root.scrollHeight - viewH;
  hud.update({
    inStage: Boolean(scene) && y > start - viewH * 0.25 && y < start + travel + viewH * 0.35,
    pastHero: y > viewH * 0.75,
    onFooter: $('#foot').getBoundingClientRect().top < 40,
    progress: max > 0 ? clamp(y / max, 0, 1) : 0,
  });
}
window.addEventListener('scroll', updateHud, { passive: true });
window.addEventListener('resize', updateHud);
updateHud();

/* ---------- footer ---------- */
projects.forEach((project, i) => {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.innerHTML = `<span>0${i + 1}</span>${project.title.replace(/^./, (c) => c.toUpperCase())}`;
  button.addEventListener('click', () => goTo(i));
  item.append(button);
  $('#index').append(item);
});
$('#up').addEventListener('click', () => scrollToY(0));
document.querySelectorAll('#about [data-project]').forEach((button) => {
  button.addEventListener('click', () => hud.open(Number(button.dataset.project)));
});

/* ---------- clavier : un appui = un projet ---------- */
const NEXT = ['ArrowRight', 'ArrowDown', 'PageDown', ' '];
const PREV = ['ArrowLeft', 'ArrowUp', 'PageUp'];
window.addEventListener('keydown', (event) => {
  const direction = NEXT.includes(event.key) ? 1 : PREV.includes(event.key) ? -1 : 0;
  if (!scene || root.classList.contains('pre') || hud.isOpen) return;
  // Espace et Entrée gardent leur rôle normal sur un bouton
  if ((event.key === ' ' || event.key === 'Enter') && event.target.closest('button, a')) return;
  const y = window.scrollY;
  const inStage = y > start - 2 && y < start + travel + 2;
  if (!inStage) return;
  if (event.key === 'Enter') { event.preventDefault(); hud.open(hud.active); return; }
  if (!direction) return;
  event.preventDefault();
  const next = Math.round(((y - start) / travel) * LAST) + direction;
  if (next < 0) scrollToY(start - viewH);
  else if (next > LAST) scrollToY($('#about').offsetTop);
  else goTo(next);
});
/* ---------- son ---------- */
const soundButton = $('#sound');
function setSound(on) {
  sound.setEnabled(on);
  soundButton.textContent = on ? 'Son on' : 'Son off';
  soundButton.setAttribute('aria-pressed', String(on));
}
soundButton.addEventListener('click', () => setSound(!sound.enabled));

/* ---------- écran d'entrée ---------- */
function enter() {
  root.classList.remove('pre');
  behindEntry.forEach((el) => { el.inert = false; });
  window.scrollTo(0, 0);
}
$('#enter').addEventListener('click', enter);

/** Affiche l'avancement, puis active les boutons quand tout est prêt. */
function trackLoading(tasks) {
  let done = 0;
  const step = () => {
    const ratio = ++done / tasks.length;
    $('#load-bar').style.transform = `scaleX(${ratio})`;
    $('#load-text').textContent = ratio < 1 ? `Chargement ${Math.round(ratio * 100)} %` : 'Prêt';
  };
  Promise.all(tasks.map((task) => task.catch((e) => console.warn(e)).then(step))).then(() => {
    $('#enter').disabled = false;
    $('#enter').focus({ preventScroll: true });
  });
}

const fontsReady = Promise.all([
  document.fonts.load("800 128px 'Bricolage Grotesque'"),
  document.fonts.load("700 32px 'Bricolage Grotesque'"),
]).catch(() => {});
const painted = fontsReady.then(() => scene?.paint());
trackLoading([fontsReady, painted, ...sound.files.map((name) => sound.fetchOne(name))]);

/* ---------- boucle d'animation ---------- */
if (scene) {
  const mouseTarget = { x: 0, y: 0 };
  const mouse = { x: 0, y: 0 };
  if (!reducedMotion) {
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      mouseTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseTarget.y = (e.clientY / window.innerHeight) * 2 - 1;
    });
  }

  let touching = false;
  window.addEventListener('touchstart', () => { touching = true; }, { passive: true });
  window.addEventListener('touchend', () => { touching = false; }, { passive: true });
  window.addEventListener('touchcancel', () => { touching = false; }, { passive: true });

  let pos = -2;
  let velocity = 0;
  let speed = 0;
  let lastY = window.scrollY;
  let lastMove = 0;
  let last = performance.now();
  let slowFrames = 0;
  let landed = 0;      // dernier écran posé

  /* ---------- clic sur un écran ---------- */
  const canvas = $('#gl');
  const onScreen = (e) => (hud.isOpen || window.scrollY < start - viewH * 0.1 || window.scrollY > start + travel + viewH * 0.2
    ? -1 : scene.pick(e.clientX, e.clientY));
  canvas.addEventListener('pointermove', (e) => { canvas.style.cursor = onScreen(e) >= 0 ? 'pointer' : ''; });
  canvas.addEventListener('click', (e) => {
    const i = onScreen(e);
    if (i < 0) return;
    // l'écran central s'ouvre ; un écran de côté vient d'abord au centre
    if (i === hud.active && Math.abs(pos - i) < 0.15) hud.open(i);
    else goTo(i);
  });

  function frame(now) {
    const raw = (now - last) / 1000;
    // plafond large : l'inertie garde la même durée même si la machine affiche peu d'images
    const dt = Math.min(raw, 0.25);
    last = now;

    // machine modeste : ~2 s cumulées sous 40 images/s (hors changements d'onglet)
    if (raw > 0.025 && raw < 0.2 && ++slowFrames === 80) scene.lowerQuality();

    const y = window.scrollY;
    const plunge = smooth(clamp((y - (start - viewH)) / viewH, 0, 1));
    const stageT = clamp((y - start) / travel, 0, 1);
    const exit = smooth(clamp((y - start - travel) / viewH, 0, 1));

    const scrolled = y - lastY;
    // aimantation : quand le scroll s'arrête, on se cale sur l'écran le plus proche
    if (Math.abs(scrolled) > 0.5) lastMove = now;
    lastY = y;
    const inStage = y > start - viewH * 0.15 && y < start + travel + viewH * 0.15;
    if (inStage && !touching && !hud.isOpen && now - lastMove > 220) {
      const snapY = yOf(Math.round(stageT * LAST));
      if (Math.abs(y - snapY) > 3) {
        scrollToY(snapY);
        lastMove = now + 500;
      }
    }

    // inertie : un ressort amorti entre la position affichée et le scroll
    const target = (plunge - 1) * 2 + stageT * LAST;
    const stiffness = 46;
    const damping = 2 * Math.sqrt(stiffness) * 0.96;
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    for (let s = 0; s < steps; s++) {
      velocity += ((target - pos) * stiffness - velocity * damping) * (dt / steps);
      pos += velocity * (dt / steps);
    }
    speed += (Math.min(Math.abs(velocity) * 0.22, 1) - speed) * Math.min(1, dt * 10);

    const shown = clamp(Math.round(pos), 0, LAST);
    if (shown !== hud.active) {
      // whoosh : seulement quand on passe d'un projet à un autre
      if (inStage) sound.whoosh(Math.sign(shown - hud.active), speed);
      hud.setActive(shown);
    }

    // impact : un nouvel écran vient de se poser au centre
    const nearest = Math.round(pos);
    if (inStage && nearest >= 0 && nearest !== landed && Math.abs(pos - nearest) < 0.05 && Math.abs(velocity) < 0.35) {
      landed = nearest;
      sound.impact();
    }

    mouse.x += (mouseTarget.x - mouse.x) * Math.min(1, dt * 3);
    mouse.y += (mouseTarget.y - mouse.y) * Math.min(1, dt * 3);

    // le footer recouvre tout : inutile de dessiner la 3D derrière
    if (y < start + travel + viewH) scene.render({ pos, speed, plunge, exit, mouse, dt });

    requestAnimationFrame(frame);
  }

  painted.catch(() => {}).then(() => requestAnimationFrame(frame));
}
