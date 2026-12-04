# Guichet BPMN

Une démarche administrative fictive (demande d'extrait d'acte de naissance) **dessinée en BPMN 2.0** et
**exécutée par un moteur libre**. Démo présentée à l'épisode 28 de *Tech | Data | Intelligence
Artificielle* (Togo AI Lab, 4 décembre 2026), rubrique Open Source.

![Le guichet : citoyen, processus, agent](docs/guichet.png)

## Lancer

Il faut Node.js 22.5 ou plus récent. Aucune base de données à installer : les dossiers sont enregistrés
dans un fichier SQLite (`data/guichet.db`).

```bash
npm install
npm start          # http://localhost:3000
```

- `npm run reset` remet le schéma d'origine et efface tous les dossiers.
- `npm run demo` fait les deux : remise à zéro puis démarrage.
- `PORT=4000 npm start` pour un autre port ; `PAUSE_MS=300` pour des tâches automatiques plus rapides.

### Mettre la démo en ligne

Par défaut, le serveur n'écoute que sur ce poste (127.0.0.1) et refuse les noms d'hôte inconnus. Pour
l'exposer, derrière un proxy HTTPS par exemple :

```bash
HOST=0.0.0.0 HOTES_PUBLICS=demo.exemple.org JETON_EDITION=un-secret-long npm start
```

- Exposée, la démo devient une **démo publique partagée** : un bandeau prévient les visiteurs, tout est
  remis à zéro toutes les heures (`REMISE_MINUTES`, 0 pour jamais) et 100 dossiers au plus sont
  acceptés (`MAX_DOSSIERS`). Le formulaire de dépôt ne garde que ses quatre champs, tronqués.
- Exposée, la démo exige un jeton pour redéployer le schéma : celui de `JETON_EDITION`, ou un jeton
  tiré au hasard et affiché au démarrage. L'éditeur ne peut enregistrer que s'il est ouvert avec
  `/modeler.html?jeton=…` ; les visiteurs peuvent dessiner, pas déployer.
- `HOTES_PUBLICS` liste les noms d'hôte acceptés (séparés par des virgules) ; l'éditeur n'enregistre
  que depuis l'un d'eux.
- Les conditions et scripts des schémas s'exécutent dans le bac à sable du moteur (QuickJS), sans accès
  à Node.js, aux fichiers ni au réseau. Les schémas contenant une tâche de script sont refusés.
- Tous les visiteurs partagent les mêmes dossiers : la démo n'a pas de comptes.

## Ce que vous voyez

Le guichet reprend la matière d'un vrai guichet : formulaire papier, chemise cartonnée, tampons,
parapheur, téléphone à touches. Ce qui se passe à l'écran vient du moteur, rien n'est simulé côté
navigateur.

| Zone | Rôle |
|---|---|
| Le citoyen (à gauche) | Remplir le formulaire, payer les frais, recevoir les SMS (simulés) sur un téléphone à touches |
| Le processus (au centre) | Le schéma BPMN ; le dossier, une chemise jaune, avance au rythme du moteur. Dessous, sa fiche de suivi : chaque étape franchie y appose un tampon daté |
| Le bureau de l'état civil (à droite) | Le parapheur de l'agent : instruire, et toute tâche que vous ajoutez au schéma |

L'ancienne interface reste disponible sur `/classique.html`.

Le schéma est dans [`processes/ExtraitNaissance.bpmn`](processes/ExtraitNaissance.bpmn) :

- tâches automatiques (engrenage) : calculer les frais, établir l'extrait, envoyer les SMS ;
- tâches humaines (bonhomme) : payer (citoyen), instruire (agent) ;
- une passerelle exclusive « Demande conforme ? » avec deux conditions symétriques ;
- un minuteur de 2 minutes sur le paiement : sans paiement, la demande est annulée.

## Modifier le processus sans écrire de code

1. Cliquez sur **Modifier le processus** (éditeur bpmn-js).
2. Dans la palette, prenez une tâche et déposez-la sur la flèche entre « Établir l'extrait » et
   « Prévenir le citoyen par SMS » : elle s'insère dans le flux.
3. Nommez-la, par exemple « Signer l'extrait ». Avec la clé à molette, choisissez **Tâche utilisateur**.
4. **Enregistrer et déployer.** Les nouveaux dossiers passent par cette étape ; elle apparaît chez l'agent.

Les dossiers déjà en cours gardent le schéma avec lequel ils ont démarré.

Cliquez sur un élément : le **panneau de droite** montre ce que le moteur exécute et permet de le
modifier. Sur une flèche qui sort de la passerelle, la condition (`data.decision == 'conforme'`) ; sur une
tâche humaine, l'acteur (`agent`, `citoyen`) et les champs du formulaire ; sur une tâche automatique, le
service appelé (`etablirExtrait`).

## Comment c'est fait

| Brique | Rôle | Licence |
|---|---|---|
| [bpmn-server](https://github.com/bpmnServer/bpmn-server) | Le moteur : exécute le schéma, garde l'état des dossiers, gère les minuteurs | MIT |
| [bpmn-js](https://github.com/bpmn-io/bpmn-js) | Afficher et modifier le schéma dans le navigateur | [bpmn.io](https://bpmn.io/license/) (le logo bpmn.io doit rester visible) |
| [Express](https://expressjs.com) | Le petit serveur HTTP | MIT |
| [IBM Plex](https://github.com/IBM/plex) | Polices | SIL Open Font License |

Le code tient dans trois fichiers :

- [`server.js`](server.js) : le moteur, les services appelés par les tâches automatiques, l'API HTTP et
  la diffusion des événements du moteur vers le navigateur (Server-Sent Events) ;
- [`public/app.js`](public/app.js) : le guichet, qui fait avancer le jeton à chaque événement ;
- [`public/modeler.html`](public/modeler.html) : l'éditeur, construit à partir de
  [`src/modeleur.js`](src/modeleur.js) (bpmn-js et son panneau de propriétés Camunda). Le résultat est
  déjà dans `public/modeleur/` ; après une modification de `src/modeleur.js`, lancer `npm run build`.

Le cycle de vie d'un dossier :

1. Le citoyen dépose sa demande : `POST /api/dossiers` appelle `engine.start('ExtraitNaissance', données)`.
   Le moteur crée une instance et avance jusqu'à la première attente.
2. Une tâche automatique appelle le service nommé dans le schéma (`camunda:delegateExpression`), une
   méthode de la classe `Services` de `server.js`.
3. Une tâche humaine met le dossier en attente. `GET /api/taches` liste les tâches en attente ;
   `POST /api/taches/:id` appelle `engine.invoke(...)` avec les champs du formulaire, et le moteur repart.
4. À la passerelle, le moteur évalue les conditions des flèches sur les données du dossier.
5. Chaque pas du moteur est diffusé au navigateur (`GET /api/evenements`), qui déplace le jeton.
6. `PUT /api/modele` enregistre le schéma modifié et le redéploie : le dossier suivant suit ce schéma.

## Pour aller plus loin

- Dessiner sans rien installer : <https://demo.bpmn.io>
- La norme : [BPMN 2.0 sur le site de l'OMG](https://www.omg.org/spec/BPMN/2.0/)
- La documentation du moteur : <https://bpmnserver.github.io/bpmn-server/>

Les noms, numéros, montants et SMS de cette démo sont fictifs.

## Licence

MIT, voir [LICENSE](LICENSE).
