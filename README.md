# PlayGround

<!-- omgithub:readme:start -->
## 🔍 Pokéfolio — scanner & collection de cartes Pokémon

**Visez. Scannez. C’est ajouté.** Une application web (mobile-first, installable) pour scanner ses cartes Pokémon, brutes ou gradées, suivre leur cote et gérer sa collection.

### Fonctionnalités

- **Scan express** : import d’une photo, glisser-déposer, collage presse-papiers ou caméra avec capture automatique dès que la carte est stable.
- **Cartes brutes** : lecture locale du nom et du numéro en bas de carte (OCR Tesseract.js), comparaison avec le catalogue TCGdex et empreinte visuelle pour départager les cartes qui partagent un numéro.
- **Cartes gradées** : lecture de la labellisation (PSA, BGS, CGC, SGC, TAG + note), choix de la société et de la note, numéro de certification facultatif, estimation gradée avec fourchette.
- **Collection** : ajout en un geste, quantités, filtres brutes/gradées, recherche, tri, prix d’achat, plus-value latente, retrait avec annulation. Les données restent sur l’appareil (`localStorage`).
- **Marché** : recherche dans le catalogue TCGdex, cotes brutes Cardmarket en euros, tendance 30 jours, ajout direct à la collection.
- **Hors ligne partiel** : l’OCR tourne sur l’appareil et les 8 cartes de la sélection (visuels inclus) restent scannables sans réseau ; la recherche catalogue et les cotes en direct nécessitent une connexion et se rétablissent automatiquement.
- **Accessibilité** : navigation clavier, piège à focus dans les fenêtres, contrastes soignés, respect de `prefers-reduced-motion`.

### Lancer

```bash
./start.sh            # serveur local (PORT=3000 par défaut)
```

Ouvrir ensuite `http://localhost:3000`. Aucune étape de build n’est nécessaire : l’application est en HTML/CSS/JS natifs.

### Hypothèses & limites

- L’interface et le catalogue sont en français ; les cotes brutes viennent de Cardmarket via l’API publique TCGdex (`api.tcgdex.net/v2/fr`).
- Les **estimations gradées sont indicatives** : elles appliquent un multiplicateur de note et un palier de valeur à la cote brute, avec un plancher de marché. Elles ne remplacent pas une vente réelle.
- La caméra nécessite un contexte sécurisé (`https` ou `localhost`) et l’autorisation de l’utilisateur ; sans caméra, l’import de photo reste disponible.
- La collection d’exemple (4 cartes) est incluse au premier lancement pour montrer l’interface ; chaque carte peut être retirée depuis sa fiche.
- Le moteur OCR (Tesseract.js, modèle français) et les polices sont embarqués dans `vendor/` et `assets/` pour un fonctionnement sans CDN.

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
