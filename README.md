# Portfolio d'Alexandre Villiers

```
npm install
npm run dev      # site en local : http://localhost:5173
npm run build    # version à mettre en ligne, dans dist/
```

Écoute des sons candidats : http://localhost:5173/sons/ecoute.html

## Où retoucher quoi

| Je veux changer | Fichier |
| --- | --- |
| Textes du hero et du footer | `index.html` |
| Titres, couleurs, images des projets | `src/projects.js` (images dans `public/projets/`) |
| La courbure des écrans | les réglages `BEND` en haut de `src/scene.js` |
| Vitesse du scroll, inertie, aimantation | `src/main.js` |
| Mise en page, typo | `src/style.css` |
| Volumes, hauteur, filtre des sons | les réglages `MIX` en haut de `src/sound.js` |

## Reste à faire

Vrais visuels et textes ; CV en PDF ; mesure de fluidité et Lighthouse.
