/** L'habillage fixe (nom, pôles, son, compteur, points, progression) et la fiche projet. */
import { projects, paintCard, CARD_W, CARD_H } from './projects.js';
import { createCurve } from './curve.js';
import { createFlyer } from './flyer.js';

const $ = (selector) => document.querySelector(selector);

export function createHud({ goTo, onVideo, scene }) {
  const hud = $('#hud');
  const dialog = $('#detail');
  const overview = $('#overview');
  const video = $('#detail-video');
  const poles = [...document.querySelectorAll('.poles button')];
  let active = 0;

  const dots = projects.map((project, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.textContent = `0${i + 1}`;
    dot.setAttribute('aria-label', project.title);
    dot.addEventListener('click', () => goTo(i));
    $('#dots').append(dot);
    return dot;
  });
  poles.forEach((button) => button.addEventListener('click', () => goTo(Number(button.dataset.first))));

  function setActive(i) {
    active = i;
    const project = projects[i];
    $('#count-num').textContent = `0${i + 1}`;
    $('#count-title').textContent = project.title;
    $('#count-kind').textContent = project.kind;
    dots.forEach((dot, k) => dot.classList.toggle('on', k === i));
    poles.forEach((b) => b.classList.toggle('on', projects[Number(b.dataset.first)].pole === project.pole));
  }

  /** from : le bouton d'une carte de « Tout voir », null (aucun point de départ), ou rien (la feuille au centre de la bande 3D). */
  function open(i, from) {
    const project = projects[i];
    $('#detail-meta').textContent = `${project.pole} · 0${i + 1} / 0${projects.length}`;
    $('#detail-title').textContent = project.title;
    $('#detail-kind').textContent = project.kind;
    $('#detail-desc').textContent = project.desc;
    $('#detail-role').hidden = !project.role;
    $('#detail-role-text').textContent = project.role ?? '';
    dialog.style.setProperty('--accent', project.accent);
    $('#detail-tags').replaceChildren(...project.tags.map((tag) => {
      const item = document.createElement('li');
      item.textContent = tag;
      return item;
    }));
    const link = $('#detail-link');
    const href = project.pdf ?? project.url;
    link.hidden = !href;
    if (href) {
      link.href = href;
      link.textContent = project.pdf ? 'Consulter la charte complète (PDF) ↗' : 'Voir le site ↗';
    }
    $('#detail-shots').replaceChildren(...(project.shots ?? []).map(([src, alt]) => {
      const img = document.createElement('img');
      img.src = src;
      img.alt = alt;
      img.width = 960;
      img.height = 600;
      return img;
    }));
    // la vidéo ne se télécharge et ne démarre que si on clique sur lecture
    video.hidden = !project.video;
    if (project.video) {
      video.poster = project.still ?? project.image;
      video.src = project.video;
    } else video.removeAttribute('src');
    $('#detail-pending').hidden = Boolean(project.shots || project.video);
    // une affiche passe en tête de fiche, pour être vue en entier dès l'ouverture
    dialog.classList.toggle('poster', Boolean(project.poster));
    dialog.insertBefore($('#detail-shots'), project.poster ? $('#detail-meta') : $('#detail-pending'));
    document.documentElement.classList.add('lock');
    dialog.showModal();
    dialog.scrollTop = 0;
    startFlight(i, from);
  }

  /* la fiche défile : un bouton rappelle qu'il y a une suite tant qu'on n'est pas en bas */
  const more = $('#detail-more');
  const checkMore = () => { more.hidden = !dialog.open || dialog.scrollHeight - dialog.scrollTop - dialog.clientHeight < 48; };
  dialog.addEventListener('scroll', checkMore, { passive: true });
  more.querySelector('button').addEventListener('click', () => dialog.scrollBy({ top: dialog.clientHeight * 0.8, behavior: 'smooth' }));
  const watch = new ResizeObserver(checkMore);
  [dialog, $('#detail-shots'), video].forEach((el) => watch.observe(el));
  window.addEventListener('resize', checkMore);

  dialog.addEventListener('close', () => {
    more.hidden = true;
    video.pause();
    if (!overview.open) document.documentElement.classList.remove('lock');
    landBack();
  });

  /* ---------- la carte se détache, vient se poser à gauche de la fiche, puis revient ---------- */
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let flyer = null;
  let flight = null; // { i, src, art } : le vol en cours ou la carte posée à côté de la fiche
  const arts = new Map();

  /** La zone libre à gauche de la fiche, avec de l'air autour. null si la fenêtre est trop étroite. */
  function targetCorners() {
    const free = window.innerWidth - Math.min(460, window.innerWidth);
    if (free < 360) return null;
    const m = Math.max(28, Math.min(free, window.innerHeight) * 0.1);
    const w = Math.min(free - 2 * m, (window.innerHeight - 2 * m) * 1.6);
    const x = (free - w) / 2;
    const y = (window.innerHeight - w / 1.6) / 2;
    return [[x, y], [x + w, y], [x, y + w / 1.6], [x + w, y + w / 1.6]];
  }
  /** Même carte, un peu plus petite et plus bas : sert quand il n'y a pas de point de départ. */
  const shrunk = (c) => {
    const cx = (c[0][0] + c[3][0]) / 2;
    const cy = (c[0][1] + c[3][1]) / 2;
    return c.map(([x, y]) => [cx + (x - cx) * 0.94, cy + (y - cy) * 0.94 + 44]);
  };
  async function artFor(i) {
    const known = scene?.art(i) ?? arts.get(i);
    if (known) return known;
    const art = document.createElement('canvas');
    art.width = CARD_W;
    art.height = CARD_H;
    await paintCard(art, projects[i], i);
    arts.set(i, art);
    return art;
  }
  /** D'où part la carte : une carte de « Tout voir », la feuille centrale de la bande, ou nulle part. */
  function sourceOf(i, from) {
    if (from instanceof Element) {
      const rect = () => { const r = from.getBoundingClientRect(); return [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]]; };
      return { art: from.querySelector('canvas'), at: () => ({ corners: rect() }), away: (on) => from.classList.toggle('away', on) };
    }
    if (from === undefined && scene?.cornersOf(i)) {
      return { art: scene.art(i), at: () => { const corners = scene.cornersOf(i, true); return corners && { corners, shape: (nu, nv) => scene.shapeOf(i, nu, nv) }; }, away: (on) => (on ? scene.hide(i) : scene.show()) };
    }
    return null;
  }

  function startFlight(i, from) {
    const to = reduced ? null : targetCorners();
    if (!to) return;
    try { flyer ??= createFlyer($('#flyer')); } catch (error) { console.warn('Animation indisponible', error); return; }
    const src = sourceOf(i, from);
    const mine = { i, src, art: src?.art };
    flight = mine;
    (async () => {
      const art = mine.art ?? (mine.art = await artFor(i));
      if (flight !== mine) return;
      if (src) {
        src.away(true);
        await flyer.go(art, src.at, to, { duration: 420 });
      } else await flyer.go(art, shrunk(to), to, { duration: 340, fade: 'in' });
    })();
  }

  async function landBack() {
    const mine = flight;
    if (!mine) return;
    flight = null;
    const from = targetCorners();
    if (!from) { mine.src?.away(false); return; }
    const art = mine.art ?? await artFor(mine.i);
    const back = mine.src?.at() && mine.src.at;
    let done;
    if (back) {
      let shown = false;
      // la vraie carte reprend sa place un instant avant l'arrivée, pour que le raccord ne se voie pas
      done = await flyer.go(art, from, back, { duration: 370, onProgress: (t) => { if (t > 0.85 && !shown) { shown = true; mine.src.away(false); } } });
      mine.src.away(false);
    } else {
      done = await flyer.go(art, from, shrunk(from), { duration: 300, fade: 'out' });
      mine.src?.away(false);
    }
    if (done) flyer.hide();
  }
  window.addEventListener('resize', () => {
    if (!flight?.art || !dialog.open) return;
    const to = targetCorners();
    if (to) flyer.place(flight.art, to); else flyer.hide();
  });

  /* ---------- vue d'ensemble : les 6 cartes, dessinées par le même code que la scène 3D ---------- */
  let built = null;
  let curve = null;
  function buildOverview() {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      try { curve = createCurve($('#overview-gl')); } catch (error) { console.warn('Courbure indisponible', error); }
    }
    if (!curve) overview.classList.add('flat');
    return Promise.all(projects.map((project, i) => {
      const canvas = document.createElement('canvas');
      canvas.width = CARD_W;
      canvas.height = CARD_H;
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', `${project.title} : ${project.kind}`);
      button.addEventListener('click', () => { curve?.reset(); open(i, button); });
      if (curve) {
        // au survol, la carte se courbe là où est la souris, comme les feuilles de la scène 3D
        const follow = (e) => {
          const r = button.getBoundingClientRect();
          curve.move(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
        };
        button.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { curve.enter(button, canvas); follow(e); } });
        button.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') follow(e); });
        button.addEventListener('pointerleave', () => curve.leave(button));
      }
      button.append(canvas);
      const item = document.createElement('li');
      item.style.setProperty('--i', i);
      item.append(button);
      $('#overview-grid').append(item);
      return paintCard(canvas, project, i);
    }));
  }
  async function openOverview() {
    if (overview.open) return;
    built ??= buildOverview();
    await built; // les cartes sont peintes avant l'animation d'entrée
    overview.classList.remove('closing');
    document.documentElement.classList.add('lock');
    overview.showModal();
  }
  function closeOverview() {
    if (!overview.open || overview.classList.contains('closing')) return;
    overview.classList.add('closing');
    setTimeout(() => overview.close(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 380);
  }
  overview.addEventListener('close', () => {
    curve?.reset();
    overview.classList.remove('closing');
    if (!dialog.open) document.documentElement.classList.remove('lock');
  });
  $('#overview-open').addEventListener('click', openOverview);
  $('#overview-close').addEventListener('click', closeOverview);
  // l'ambiance du site se tait pendant la vidéo
  video.addEventListener('play', () => onVideo(true));
  video.addEventListener('pause', () => onVideo(false));
  $('#detail-close').addEventListener('click', () => dialog.close());
  // un clic à côté du panneau le ferme
  dialog.addEventListener('click', (e) => { if (e.target === dialog && e.offsetX < 0) dialog.close(); });
  $('#open-project').addEventListener('click', () => open(active));
  setActive(0);

  return {
    setActive,
    open,
    get active() { return active; },
    get isOpen() { return dialog.open || overview.open; },
    /** Montre ou cache les éléments selon l'endroit de la page. */
    update({ inStage, pastHero, onFooter, progress }) {
      hud.classList.toggle('in-stage', inStage);
      hud.classList.toggle('past-hero', pastHero);
      hud.classList.toggle('on-footer', onFooter);
      $('#bar').style.transform = `scaleX(${progress})`;
    },
  };
}
