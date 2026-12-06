// Guichet BPMN : démo d'un processus administratif exécuté par bpmn-server.
// Un seul processus (processes/ExtraitNaissance.bpmn), trois rôles à l'écran : citoyen, agent, suivi.
// Données en SQLite (data/guichet.db), aucun serveur de base de données à installer.

import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {
  BPMNServer, Configuration, Logger, ModelsDatastore, DefaultAppDelegate, SqliteDocumentStore,
  SandboxScriptHandler,
} from 'bpmn-server';
import crypto from 'node:crypto';

const ICI = import.meta.dirname;
const PORT = Number(process.env.PORT ?? 3000);
// par défaut, la démo n'écoute que sur ce poste ; HOST=0.0.0.0 pour l'exposer sur le réseau
const HOST = process.env.HOST ?? '127.0.0.1';
const LOCAL = ['127.0.0.1', 'localhost', '::1'].includes(HOST);
// Sur ce poste, l'éditeur enregistre sans jeton. Exposée, la démo exige un jeton d'édition : celui de
// JETON_EDITION, ou un jeton tiré au hasard au démarrage. Sans lui, personne ne redéploie le schéma.
const JETON_EDITION = process.env.JETON_EDITION || (LOCAL ? '' : crypto.randomBytes(18).toString('base64url'));
// Noms d'hôte acceptés : ce poste, plus ceux de HOTES_PUBLICS (ex. demo.exemple.org) quand elle est exposée.
const HOTES = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`, `[::1]:${PORT}`,
  ...(process.env.HOTES_PUBLICS ?? '').split(',').map((h) => h.trim()).filter(Boolean)]);
// GitHub Codespaces : la démo est servie sous <codespace>-<port>.app.github.dev
if (process.env.CODESPACE_NAME && process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN) {
  HOTES.add(`${process.env.CODESPACE_NAME}-${PORT}.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`);
}
// Instance publique partagée (démo exposée) : remise à zéro périodique et nombre de dossiers plafonné.
const PUBLIC = !LOCAL;
const REMISE_MINUTES = Number(process.env.REMISE_MINUTES ?? (PUBLIC ? 60 : 0));
const MAX_DOSSIERS = Number(process.env.MAX_DOSSIERS ?? (PUBLIC ? 100 : 0));
const MODELE = 'ExtraitNaissance';
// Pause dans chaque tâche automatique, pour que le public voie le jeton avancer.
const PAUSE_MS = Number(process.env.PAUSE_MS ?? 1100);

fs.mkdirSync(path.join(ICI, 'data'), { recursive: true });

// --- Diffusion des événements vers les navigateurs (Server-Sent Events) ---------------------
const abonnes = new Set();
function diffuser(evenement) {
  const ligne = `data: ${JSON.stringify(evenement)}\n\n`;
  for (const res of abonnes) res.write(ligne);
}

// --- SMS simulés : affichés sur le téléphone du citoyen -------------------------------------
const sms = [];
function envoyerSms(dossier, telephone, texte) {
  const message = { dossier, telephone, texte, date: new Date().toISOString() };
  sms.unshift(message);
  diffuser({ type: 'sms', ...message });
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// --- Les services appelés par les tâches automatiques (camunda:delegateExpression) ----------
class Services {
  async calculerFrais(_entree, ctx) {
    await pause(PAUSE_MS);
    ctx.item.data.frais = 500; // montant fictif, en FCFA
  }

  async etablirExtrait(_entree, ctx) {
    await pause(PAUSE_MS);
    const annee = new Date().getFullYear();
    ctx.item.data.numeroExtrait = `EXT-${annee}-${String(Math.floor(Math.random() * 90000) + 10000)}`;
  }

  async envoyerSmsDelivre(_entree, ctx) {
    await pause(PAUSE_MS);
    const d = ctx.item.data;
    envoyerSms(d.dossier, d.telephone,
      `Bonjour ${d.prenom}, votre extrait n° ${d.numeroExtrait} est prêt. Dossier ${d.dossier}.`);
  }

  async notifierRejet(_entree, ctx) {
    await pause(PAUSE_MS);
    const d = ctx.item.data;
    envoyerSms(d.dossier, d.telephone,
      `Bonjour ${d.prenom}, votre demande ${d.dossier} n'a pas été acceptée : ${d.motif || 'motif non précisé'}.`);
  }

  async annulerDemande(_entree, ctx) {
    await pause(PAUSE_MS);
    const d = ctx.item.data;
    envoyerSms(d.dossier, d.telephone,
      `Bonjour ${d.prenom}, la demande ${d.dossier} est annulée : frais non réglés dans le délai.`);
  }
}

class Delegue extends DefaultAppDelegate {
  services = new Services();
  async getServicesProvider() { return this.services; }
}

const configuration = new Configuration({
  definitionsPath: path.join(ICI, 'processes') + path.sep,
  timers: { precision: 1000 },
  logger: new Logger({ toConsole: false }),
  documentStore: () => new SqliteDocumentStore(path.join(ICI, 'data', 'guichet.db')),
  definitions: (server) => new ModelsDatastore(server),
  appDelegate: (server) => new Delegue(server),
  // conditions et scripts du schéma s'exécutent dans un bac à sable (QuickJS), jamais dans Node.js :
  // un schéma déployé depuis l'éditeur ne peut ni lire les fichiers ni appeler le réseau
  // 200 ms par défaut : trop court sur une petite machine d'hébergement gratuite (le délai compte aussi
  // la création du contexte QuickJS). 2 s arrêtent toujours une boucle infinie.
  scriptHandler: () => new SandboxScriptHandler({ timeLimit: Number(process.env.SCRIPT_TIME_LIMIT_MS || 2000) }),
});

const server = await BPMNServer.create(configuration, new Logger({ toConsole: false }));
await server.definitions.rebuild();

// Remise à zéro sans redémarrer : schéma d'origine, aucun dossier, aucun SMS. Les navigateurs rechargent.
let prochaineRemise = null;
async function remettreAZero() {
  const xml = fs.readFileSync(path.join(ICI, 'modeles', `${MODELE}.origine.bpmn`), 'utf8');
  await server.dataStore.deleteInstances({ name: MODELE });
  await server.definitions.save(MODELE, xml);
  sms.length = 0;
  compteur = 0;
  diffuser({ type: 'reinitialise' });
}
if (REMISE_MINUTES > 0) {
  const periode = REMISE_MINUTES * 60_000;
  prochaineRemise = Date.now() + periode;
  setInterval(() => {
    prochaineRemise = Date.now() + periode;
    remettreAZero().catch((e) => console.error('Remise à zéro :', e));
  }, periode);
}

// Chaque pas du moteur part vers les navigateurs : c'est ce qui fait avancer le jeton à l'écran.
const SUIVIS = new Set(['start', 'wait', 'end', 'take', 'process.end', 'process.start']);
server.listener.on('all', ({ event, context }) => {
  if (!SUIVIS.has(event)) return;
  const item = context.item;
  diffuser({
    type: 'moteur',
    evenement: event,
    instance: context.instance?.id,
    dossier: context.instance?.data?.dossier,
    element: item?.element?.id,
    typeElement: item?.element?.type,
    nom: item?.element?.name,
    statut: item?.status,
  });
});

// --- API HTTP ----------------------------------------------------------------------------
const app = express();
// pour la sonde de l'hébergeur, qui n'utilise pas forcément le nom d'hôte public
app.get('/sante', (_req, res) => res.send('ok'));
// refuse les noms d'hôte inconnus : protège contre le « DNS rebinding » quand la démo tourne sur ce poste
app.use((req, res, next) => (HOTES.has(req.get('host') ?? '') || !LOCAL && !process.env.HOTES_PUBLICS
  ? next() : res.status(421).send('Hôte non reconnu')));
// un schéma peut peser lourd ; le reste (dossiers, tâches) tient en quelques lignes
const lireJsonModele = express.json({ limit: '5mb' });
const lireJson = express.json({ limit: '20kb' });
app.use((req, res, next) => (req.path === '/api/modele' ? lireJsonModele : lireJson)(req, res, next));
app.use(express.static(path.join(ICI, 'public')));
app.use('/vendor/bpmn-js', express.static(path.join(ICI, 'node_modules', 'bpmn-js', 'dist')));
app.get('/vendor/camunda.json', (_req, res) =>
  res.sendFile(path.join(ICI, 'node_modules', 'camunda-bpmn-moddle', 'resources', 'camunda.json')));

app.get('/api/evenements', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  res.write('retry: 1000\n\n');
  abonnes.add(res);
  req.on('close', () => abonnes.delete(res));
});

app.get('/api/config', (_req, res) => res.json({ public: PUBLIC, remiseMinutes: REMISE_MINUTES, prochaineRemise }));

app.get('/api/modele', async (_req, res) => {
  res.json({ nom: MODELE, xml: await server.definitions.getSource(MODELE) });
});

app.put('/api/modele', async (req, res) => {
  const origine = req.get('origin');
  if (origine && !HOTES.has(origine.replace(/^https?:\/\//, ''))) return res.status(403).json({ erreur: 'origine refusée' });
  if (JETON_EDITION && req.get('x-jeton-edition') !== JETON_EDITION) return res.status(403).json({ erreur: 'jeton d\'édition requis' });
  const { xml, svg } = req.body;
  // la démo n'a besoin d'aucun script : on refuse tout schéma qui en contient, quel que soit le préfixe
  if (typeof xml !== 'string' || /scriptTask|scriptFormat|:script\b|<script\b/i.test(xml)) return res.status(400).json({ erreur: 'schéma refusé' });
  await server.definitions.save(MODELE, xml, svg);
  diffuser({ type: 'modele' });
  res.json({ ok: true });
});

const resume = (i) => ({
  id: i.id,
  dossier: i.data?.dossier,
  demandeur: [i.data?.prenom, i.data?.nom].filter(Boolean).join(' '),
  statut: i.status,
  debut: i.startedAt,
  fin: i.endedAt,
  enAttente: (i.items ?? []).filter((it) => it.status === 'wait').map((it) => it.name || it.elementId),
});

app.get('/api/dossiers', async (_req, res) => {
  const liste = await server.dataStore.findInstances({ name: MODELE }, 'full');
  liste.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
  res.json(liste.map(resume));
});

app.get('/api/dossiers/:id', async (req, res) => {
  const i = await server.dataStore.findInstance({ id: req.params.id });
  res.json({
    ...resume(i),
    donnees: i.data,
    etapes: i.items.map((it) => ({
      id: it.id, element: it.elementId, nom: it.name, type: it.type, statut: it.status,
      assigne: it.assignee, debut: it.startedAt, fin: it.endedAt,
    })),
  });
});

let compteur = 0;
app.post('/api/dossiers', async (req, res) => {
  const existants = await server.dataStore.findInstances({ name: MODELE }, 'summary');
  if (MAX_DOSSIERS && existants.length >= MAX_DOSSIERS) {
    return res.status(429).json({ erreur: 'La démo publique est pleine : elle sera remise à zéro sous peu.' });
  }
  compteur = Math.max(compteur, existants.length) + 1;
  const dossier = `D-${String(compteur).padStart(4, '0')}`;
  // seuls les champs du formulaire de dépôt, raccourcis : la démo publique ne stocke rien d'autre
  const champ = (c) => String(req.body?.[c] ?? '').slice(0, 60);
  const donnees = { prenom: champ('prenom'), nom: champ('nom'), lieu: champ('lieu'), telephone: champ('telephone'), dossier };
  // On répond tout de suite ; le navigateur suit l'exécution par les événements.
  res.json({ dossier });
  try {
    await server.engine.start(MODELE, donnees);
  } catch (e) {
    console.error(e);
    diffuser({ type: 'erreur', message: String(e?.message ?? e) });
  }
});

app.get('/api/taches', async (_req, res) => {
  const items = await server.dataStore.findItems({ 'items.status': 'wait' });
  res.json(items
    .filter((it) => it.type === 'bpmn:UserTask')
    .map((it) => ({
      id: it.id, instance: it.instanceId, element: it.elementId, nom: it.name,
      assigne: it.assignee ?? 'agent', dossier: it.data?.dossier,
      demandeur: [it.data?.prenom, it.data?.nom].filter(Boolean).join(' '), debut: it.startedAt,
    })));
});

app.post('/api/taches/:id', async (req, res) => {
  res.json({ ok: true });
  try {
    await server.engine.invoke({ 'items.id': req.params.id }, req.body ?? {});
  } catch (e) {
    console.error(e);
    diffuser({ type: 'erreur', message: String(e?.message ?? e) });
  }
});

app.get('/api/sms', (_req, res) => res.json(sms));

app.listen(PORT, HOST, () => {
  console.log(`Guichet BPMN prêt : http://localhost:${PORT}${LOCAL ? '' : ` (écoute sur ${HOST})`}`);
  if (JETON_EDITION) console.log(`Éditeur avec droit de déploiement : /modeler.html?jeton=${JETON_EDITION}`);
  console.log(`Modéliser le processus : http://localhost:${PORT}/modeler.html`);
});
