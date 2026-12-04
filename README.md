# BPMN 2.0 : ce que le métier dessine, la machine l'exécute

Présentation et démo de l'épisode 28 de *Tech | Data | Intelligence Artificielle* (Togo AI Lab,
4 décembre 2026), rubrique Open Source.

**Le replay** : [l'intervention sur YouTube, à partir de 39:34](https://www.youtube.com/live/bUrbjmWhjhw?t=2374).

| Dossier | Contenu |
|---|---|
| [`demo/`](demo/) | Le guichet BPMN : un processus dessiné avec bpmn-js et exécuté par bpmn-server. Voir son [README](demo/README.md). |
| [`presentation/`](presentation/) | La présentation, une page web à ouvrir dans le navigateur. |

## Essayer la démo

**Sans rien installer, avec votre propre copie** (compte GitHub requis, gratuit dans la limite du quota
mensuel de Codespaces) :

[![Ouvrir dans GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/tchabana/togoailab-ep28)

La démo démarre seule et s'ouvre dans un onglet. Vous pouvez y modifier le processus et le déployer.

**Sur la démo publique partagée** (adresse à venir). Tous les visiteurs y voient les
mêmes dossiers, elle est remise à zéro toutes les heures, et le processus n'y est pas modifiable.

**Sur votre poste**, avec Node.js 22.5 ou plus récent :

```bash
cd demo
npm install
npm start          # http://localhost:3000
```

## Héberger la démo publique

Le dossier `demo/` contient un `Dockerfile`. En mode exposé, la démo exige un jeton pour redéployer le
schéma, se remet à zéro toutes les heures et accepte au plus 100 dossiers (voir
[`demo/README.md`](demo/README.md#mettre-la-démo-en-ligne)).

- **Render** (offre gratuite) : New, Blueprint, choisir ce dépôt (`render.yaml`). Renseigner
  `HOTES_PUBLICS` avec l'adresse attribuée, par exemple `guichet-bpmn.onrender.com`. Le service
  s'endort après un quart d'heure sans visite ; le réveil prend environ une minute.
- **Hugging Face Spaces** : créer un Space de type Docker, vide, puis
  `deploiement/huggingface/publier.sh <utilisateur>/<space>` (git-lfs requis). Dans les réglages du
  Space, ajouter les secrets `JETON_EDITION` et `HOTES_PUBLICS` (`<utilisateur>-<space>.hf.space`).

## Ouvrir la présentation

Ouvrir `presentation/index.html` dans Chrome ou Firefox (aucun serveur nécessaire).

- Flèches ou espace : avancer ; F : plein écran ; P : vue présentateur.
- `index.html?longue` : version longue, avec deux diapositives de plus.

## Licence

Code sous licence MIT (voir [`LICENSE`](LICENSE)). Polices IBM Plex sous licence SIL Open
Font License.
