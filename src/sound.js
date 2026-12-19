/**
 * Le son : trois vrais fichiers (voir public/sons/LICENCES.md). Web Audio ne fabrique rien,
 * il sert seulement à les jouer : volume, hauteur, filtre, boucle et fondus.
 */

/** Réglages : les seuls chiffres à toucher pour retoucher le son. */
export const MIX = {
  master: 1,
  ambience: { volume: 0.4, rate: 1, lowpass: 12000, crossfade: 6 }, // G5
  whoosh: { volumeMin: 0.8, volumeMax: 1.1, rate: 0.78, backward: 0.85, gap: 0.3 }, // W1a
  impact: { volume: 0.5 }, // I1
};

const FILES = { ambience: 'sons/ambiance.mp3', whoosh: 'sons/whoosh.mp3', impact: 'sons/impact.mp3' };

export function createSound() {
  const raw = {};
  const buffers = {};
  let ctx = null;
  let master = null;
  let ambienceInput = null;
  let ambienceOn = false;
  let enabled = false;
  let lastWhoosh = -Infinity;
  let suspendTimer = 0;

  /** Télécharge un son à l'avance. Un échec laisse simplement ce son muet. */
  async function fetchOne(name) {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}${FILES[name]}`);
      if (!response.ok) throw new Error(response.status);
      raw[name] = await response.arrayBuffer();
    } catch (error) {
      console.warn('Son introuvable :', FILES[name], error);
    }
  }

  function build() {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    ambienceInput = ctx.createBiquadFilter();
    ambienceInput.type = 'lowpass';
    ambienceInput.frequency.value = MIX.ambience.lowpass;
    ambienceInput.connect(master);

    Object.keys(raw).forEach(decode);
  }

  function decode(name) {
    ctx.decodeAudioData(raw[name]).then((buffer) => {
      buffers[name] = buffer;
      if (name === 'ambience' && enabled) startAmbience();
    }).catch((error) => console.warn('Son illisible :', name, error));
  }

  function play(buffer, { volume, rate = 1, to = master }) {
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain).connect(to);
    source.start();
  }

  // Boucle sans coupure : chaque passage démarre en fondu pendant que le précédent s'efface.
  function loopAmbience(at) {
    const { volume, rate, crossfade } = MIX.ambience;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffers.ambience;
    source.playbackRate.value = rate;
    const end = at + buffers.ambience.duration / rate;
    const next = end - crossfade;
    // fondus en quart de cercle : le volume total reste constant au raccord, sans creux
    const fade = (way) => Float32Array.from({ length: 64 }, (_, k) => volume * way((k / 63) * (Math.PI / 2)));
    gain.gain.setValueCurveAtTime(fade(Math.sin), at, crossfade);
    gain.gain.setValueCurveAtTime(fade(Math.cos), next, crossfade);
    source.connect(gain).connect(ambienceInput);
    source.start(at);
    source.stop(end);
    // on programme le passage suivant une seconde à l'avance
    setTimeout(() => loopAmbience(next), (next - ctx.currentTime - 1) * 1000);
  }

  function startAmbience() {
    if (ambienceOn || !buffers.ambience) return;
    ambienceOn = true;
    loopAmbience(ctx.currentTime);
  }

  // onglet masqué : on met le son en pause
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !enabled) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });

  return {
    files: Object.keys(FILES).filter((name) => name !== 'ambience'),
    fetchOne,

    get enabled() { return enabled; },

    /** Doit être appelé depuis un clic (règle des navigateurs). */
    setEnabled(on) {
      if (on && !ctx) build();
      // l'ambiance (2 Mo) ne se télécharge qu'au premier « Son on » : le site démarre muet
      if (on && !raw.ambience && !buffers.ambience) fetchOne('ambience').then(() => raw.ambience && decode('ambience'));
      enabled = on;
      if (!ctx) return;
      clearTimeout(suspendTimer);
      if (on) {
        ctx.resume();
        startAmbience();
      } else {
        suspendTimer = setTimeout(() => ctx.suspend(), 800);
      }
      master.gain.setTargetAtTime(on ? MIX.master : 0, ctx.currentTime, on ? 0.4 : 0.15);
    },

    /** Coupe le son du site le temps d'une vidéo, sans changer le réglage Son on / off. */
    duck(on) {
      if (ctx && enabled) master.gain.setTargetAtTime(on ? 0 : MIX.master, ctx.currentTime, 0.15);
    },

    /** direction : 1 vers l'avant, -1 vers l'arrière. intensity : 0 à 1. */
    whoosh(direction, intensity) {
      if (!enabled || !buffers.whoosh || ctx.currentTime - lastWhoosh < MIX.whoosh.gap) return;
      lastWhoosh = ctx.currentTime;
      const { volumeMin, volumeMax, rate, backward } = MIX.whoosh;
      play(buffers.whoosh, {
        volume: volumeMin + (volumeMax - volumeMin) * intensity,
        rate: rate * (direction > 0 ? 1 : backward) * (0.92 + 0.2 * intensity),
      });
    },

    impact() {
      if (!enabled || !buffers.impact) return;
      play(buffers.impact, { volume: MIX.impact.volume });
    },
  };
}
