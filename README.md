# PlayGround

<!-- omgithub:readme:start -->
## 🚀 Build, play, and remix with OMGithub

**Created using [OMGithub.com](https://go.ondev.store/).**

[![OMGithub](https://img.shields.io/badge/OMGithub-Open%20project-orange?style=for-the-badge)](https://go.ondev.store/jaydenpelletier530-code/PlayGround)
[![GitHub](https://img.shields.io/badge/GitHub-Source-181717?logo=github&style=for-the-badge)](https://github.com/jaydenpelletier530-code/PlayGround)

- 🎮 [Open the project](https://go.ondev.store/jaydenpelletier530-code/PlayGround).
- ✨ [Remix this project](https://go.ondev.store/jaydenpelletier530-code/PlayGround?remix=1).
- 💻 [Explore the source](https://github.com/jaydenpelletier530-code/PlayGround).
- 🛠️ [Check build runs](https://github.com/jaydenpelletier530-code/PlayGround/actions).
- 🐛 [Report an issue](https://github.com/jaydenpelletier530-code/PlayGround/issues).
- 👤 [Explore the creator's projects](https://go.ondev.store/jaydenpelletier530-code).
- 🌍 [Create with OMGithub](https://go.ondev.store/).
<!-- omgithub:readme:end -->

## 🃏 Pokémon TCG Pocket — Set de Base · 1ʳᵉ Édition (jeu de fan)

Expérience de fan, 100 % statique et sans compte : ouvre des boosters Set de Base 1ʳᵉ Édition, révèle tes 11 cartes et complète les 102 cartes du classeur. Aucun compte, aucune base de données, aucune dépendance : la progression est sauvegardée dans le `localStorage` du navigateur.

### Lancer le jeu

```bash
python3 -m http.server 3002
# puis ouvrir http://localhost:3002
```

### Fonctionnalités

- **Ouverture de boosters** : 3 artworks (Dracaufeu, Tortank, Florizarre), déchirure au glisser ou au toucher, révélation carte par carte ou en un clic, animation spéciale pour les rares et rares holo.
- **Boîtes scellées** : 36 boosters par boîte, dont 12 contenant une rare holo répartie au hasard. Une nouvelle boîte est proposée à la fin.
- **Collection** : classeur complet des 102 cartes, compteur de doublons, progression, filtres (possédées, manquantes, holos, Pokémon, Dresseurs, Énergies) et recherche par nom, numéro ou type.
- **Détail des cartes** : visuel grand format, attaques, talents, faiblesses, illustration, texte français (TCGdex) et scan original (Pokémon TCG API).
- **Confort** : navigation clavier, modales accessibles, préférence de son, prise en charge de `prefers-reduced-motion`, mise en page responsive mobile / tablette / desktop.
- **Sons** synthétisés en WebAudio (aucun fichier audio externe).

### Structure

| Chemin | Rôle |
| --- | --- |
| `index.html` | Structure de l'application, overlay d'ouverture et modales |
| `js/app.js` | Logique de jeu, collection, rendu et persistance |
| `js/cards-data.js` | Données des 102 cartes et métadonnées du set |
| `css/` | Styles (base, accueil, ouverture, collection, modales, responsive) |
| `assets/cards/` | Scans des cartes (full + miniatures) |
| `assets/packs/` | Visuels des boosters et de la boîte |
| `assets/fonts/` | Polices locales Outfit et Barlow Condensed |

### Crédits & mention

Projet de fan non officiel, sans affiliation avec Nintendo, Creatures, GAME FREAK ou The Pokémon Company. Scans des cartes : Pokémon TCG API · Textes français : TCGdex · Visuels des boosters et de la boîte : trouvés en ligne (MonkelTCG, Blazing Cards).

