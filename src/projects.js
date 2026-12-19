/**
 * Les 6 projets. Pour mettre une vraie image : la placer dans public/projets/
 * et renseigner `image: 'projets/mon-image.jpg'` (format 16:10, ex. 1280x800).
 * Tant que `image` est vide, un fond coloré provisoire est dessiné.
 */
export const projects = [
  {
    title: 'Halles de Béziers', kind: 'Site et visite virtuelle 360°', pole: 'Web', accent: '#f4a259', ink: '#fff', image: 'projets/halles.jpg',
    role: 'J’ai tout fait de A à Z : les photos, le site, la recherche des images et les autorisations demandées aux commerçants.',
    tags: ['A-Frame', 'Visite 360°', 'JavaScript'],
    desc: 'Un site pour les Halles de Béziers, élues plus beau marché de France 2025 : accueil en images, page des commerçants, contact et visite virtuelle. La visite enchaîne quatorze points de vue à 360°, de la place Pierre Semard au fond des allées, avec des flèches pour avancer et un plan pour se repérer. Projet étudiant du BUT MMI.',
    url: 'https://web-mmi2.iutbeziers.fr/~alexandre.villiers/HallesBeziers/index.html',
    shots: [['projets/halles-accueil.jpg', 'Page d’accueil du site des Halles'], ['projets/halles-visite.jpg', 'Visite 360° avec le plan des points de vue']],
  },
  {
    title: 'Musée FABI', kind: 'Site de musée à Marseille', pole: 'Web', accent: '#8f6bff', ink: '#111', image: 'projets/fabi.jpg', veil: false,
    role: 'J’ai tout fait de A à Z : le site, de la collection filtrable à la frise et au quiz.',
    tags: ['Collection filtrable','Frise chronologique', 'Quiz', 'JavaScript'],
    desc: 'Le site d’un musée sur le Vieux-Port qui réunit des reproductions de vingt-huit œuvres célèbres. On parcourt le mur d’accrochage, on filtre la collection, on remonte deux mille ans sur une frise et un quiz en quatre questions désigne l’œuvre qui nous ressemble. La visite se prépare sur la même page : horaires, tarifs et réservation.',
    url: 'https://web-mmi2.iutbeziers.fr/~alexandre.villiers/Fabi/',
    shots: [['projets/fabi-accueil.jpg', 'Page d’accueil du Musée FABI'], ['projets/fabi-mur.jpg', 'Le mur d’accrochage et la présentation du musée']],
  },
  {
    title: 'way’s', kind: 'Charte graphique d’une marque de glaces', pole: 'Design', accent: '#e8402a', ink: '#0d4785', image: 'projets/ways-carte.jpg', veil: false,
    pdf: 'projets/Charte-graphique-ways.pdf',
    role: 'J’ai proposé plusieurs formes pour le logo. J’ai ensuite réalisé les mises en situation, les fonds, les formes géométriques, les déclinaisons du logo, les typographies, les stickers et les pastilles.',
    tags: ['Identité visuelle', 'Logotype', 'Charte graphique', 'Mockups'],
    desc: 'L’identité visuelle de way’s, une marque de glaces artisanales à savourer sur la route, réalisée à quatre. La charte couvre le logo et ses déclinaisons, les couleurs, la typographie, les motifs, les stickers et les icônes, puis les mises en situation sur Instagram, sur un site web et sur les pots.',
    shots: [
      ['projets/ways-logos.jpg', 'Le logo et ses déclinaisons'],
      ['projets/ways-couleurs.jpg', 'La palette de couleurs'],
      ['projets/ways-typo.jpg', 'Les typographies'],
      ['projets/ways-stickers.jpg', 'Les stickers'],
      ['projets/ways-instagram.jpg', 'Mise en situation sur Instagram'],
      ['projets/ways-pots.jpg', 'Les pots, un goût par couleur'],
    ],
  },
  {
    title: 'Monde onirique', kind: 'Affiche en photomontage', pole: 'Design', accent: '#12808a', ink: '#fff', image: 'projets/onirique.webp', poster: true, focusY: 0.82,
    role: 'J’ai cherché la plupart des photos sur internet. Les personnages (l’ours, l’héroïne de Rebelle, l’âme qui sort du corps de l’ours) sont générés par IA, pour obtenir exactement la bonne posture.',
    tags: ['Photoshop', 'Photomontage', 'Colorimétrie', 'IA générative'],
    desc: 'Une affiche sur le thème du monde onirique : faire passer un message avec des personnages de fiction dans un décor réel. Le montage assemble plusieurs images du web et des éléments générés par IA, pour obtenir les postures voulues par la mise en scène. La colorimétrie et l’exposition sont ensuite retravaillées pour fondre les personnages dans le décor.',
    shots: [['projets/onirique.webp', 'L’affiche en entier']],
  },
  {
    title: 'Pub Lindt', kind: 'Publicité vidéo fictive sur la famille', pole: 'Audiovisuel', accent: '#ff3b47', ink: '#fff', image: 'projets/lindt.jpg',
    video: 'projets/pub-lindt.mp4', still: 'projets/lindt-affiche.jpg',
    role: 'J’ai participé au choix des scènes, aux ambiances de couleurs et au cadrage, et j’ai assuré le transport du matériel.',
    tags: ['Publicité', 'Vidéo', 'Nostalgie', 'Famille'],
    desc: 'Le sujet : faire la campagne publicitaire vidéo d’une marque au choix. En groupe, nous avons choisi Lindt et réalisé une fausse publicité sur le thème de la nostalgie et de la famille, pour présenter Lindt comme une entreprise familiale. Un grand-père cuisine, les souvenirs reviennent, puis on le retrouve à table avec une petite fille. La pub se termine sur la signature « L’instant souvenir ». Projet étudiant, non commandé par la marque.',
  },
  {
    title: 'Pub Jimini’s', kind: 'Publicité vidéo pour une marque d’insectes à grignoter', pole: 'Audiovisuel', accent: '#2748ff', ink: '#fff', image: 'projets/jimini.jpg',
    video: 'projets/pub-jimini.mp4', still: 'projets/jimini-affiche.jpg',
    role: 'J’étais le cadreur : j’ai imaginé les plans et pris en charge tout ce qui touche à la caméra.',
    tags: ['Cadrage', 'Plans', 'Tournage', 'Publicité'],
    desc: 'Une publicité réalisée en équipe sur le thème d’une marque écoresponsable. Nous avons choisi Jimini’s, qui vend des insectes à grignoter aux goûts variés : on en sert à table sans que personne ne le remarque, tout le monde en prend et finit par adorer. Projet étudiant, non commandé par la marque.',
  },
];

export const CARD_W = 1280;
export const CARD_H = 800;
const FONT = "'Bricolage Grotesque', system-ui, sans-serif";

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => { console.warn('Image introuvable :', src); resolve(null); };
    img.src = src;
  });
}

/** Aplats géométriques provisoires, un motif différent par projet. */
function placeholder(g, i) {
  g.save();
  g.translate(CARD_W * 0.73, CARD_H * 0.36);
  g.fillStyle = g.strokeStyle = 'rgba(0,0,0,.28)';
  g.lineWidth = 56;
  g.beginPath();
  if (i === 0) { g.arc(0, 0, 210, Math.PI, 0); g.lineTo(210, 230); g.lineTo(-210, 230); g.fill(); }
  else if (i === 1) { for (let k = 0; k < 4; k++) g.rect(-260 + k * 140, 160 - k * 110, 130, 50); g.fill(); }
  else if (i === 4) { g.arc(0, 0, 200, 0, Math.PI * 2); g.fill(); }
  else { g.ellipse(0, 0, 260, 140, -0.3, 0, Math.PI * 2); g.stroke(); }
  g.restore();
}

/** Dessine la feuille d'un projet (image ou fond provisoire + titre) dans un canvas. */
export async function paintCard(canvas, project, i) {
  const g = canvas.getContext('2d');
  const img = project.image ? await loadImage(project.image) : null;
  let ink = project.ink;

  g.fillStyle = project.accent;
  g.fillRect(0, 0, CARD_W, CARD_H);

  if (img) {
    // recadrage "cover" ; focusY choisit la hauteur gardée (0 = haut, 1 = bas)
    const s = Math.max(CARD_W / img.width, CARD_H / img.height);
    g.drawImage(img, (CARD_W - img.width * s) / 2, (CARD_H - img.height * s) * (project.focusY ?? 0.5), img.width * s, img.height * s);
    if (project.veil !== false) {
      // voile en haut et en bas pour garder les textes lisibles sur une photo
      const top = g.createLinearGradient(0, 0, 0, 170);
      top.addColorStop(0, 'rgba(0,0,0,.6)');
      top.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = top;
      g.fillRect(0, 0, CARD_W, 170);
      const veil = g.createLinearGradient(0, CARD_H * 0.45, 0, CARD_H);
      veil.addColorStop(0, 'rgba(0,0,0,0)');
      veil.addColorStop(1, 'rgba(0,0,0,.75)');
      g.fillStyle = veil;
      g.fillRect(0, CARD_H * 0.45, CARD_W, CARD_H * 0.55);
      ink = '#fff';
    }
  } else {
    placeholder(g, i);
  }

  g.fillStyle = ink;
  g.font = `700 32px ${FONT}`;
  g.fillText(project.pole, 64, 82);
  g.textAlign = 'right';
  g.fillText(`0${i + 1} / 0${projects.length}`, CARD_W - 64, 82);
  g.textAlign = 'left';

  g.font = `800 128px ${FONT}`;
  const lines = [];
  for (const word of project.title.split(' ')) {
    const last = lines.length - 1;
    const attempt = last >= 0 ? `${lines[last]} ${word}` : word;
    if (last >= 0 && g.measureText(attempt).width <= CARD_W - 128) lines[last] = attempt;
    else lines.push(word);
  }
  lines.forEach((line, k) => g.fillText(line, 60, CARD_H - 128 - (lines.length - 1 - k) * 122));
  g.font = `700 36px ${FONT}`;
  g.fillText(project.kind, 64, CARD_H - 68);
}
