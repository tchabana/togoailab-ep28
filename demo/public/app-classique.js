// Guichet BPMN : le navigateur suit le moteur pas à pas et fait avancer le jeton sur le schéma.

const $ = (s) => document.querySelector(s);
const api = async (url, options = {}) => {
  const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  return r.json();
};
const heure = (d) => (d ? new Date(d).toLocaleTimeString('fr-FR') : '');
const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const camunda = await (await fetch('/vendor/camunda.json')).json();
const viewer = new BpmnJS({
  container: '#canevas', moddleExtensions: { camunda },
  textRenderer: { defaultStyle: { fontFamily: 'Plex, Arial, sans-serif', fontSize: 14, fontWeight: 500 }, externalStyle: { fontSize: 13 } },
});
const canvas = () => viewer.get('canvas');
const registre = () => viewer.get('elementRegistry');

let formulaires = {};     // élément → champs (camunda:formData)
let choisi = null;        // instance suivie
let jeton = null;         // le cercle jaune
let halo = null;
let tachesVues = new Set();

// ---------------------------------------------------------------------------------- modèle
async function chargerModele() {
  const { xml } = await api('/api/modele');
  await viewer.importXML(xml);
  canvas().zoom('fit-viewport', 'auto');
  formulaires = {};
  registre().forEach((el) => {
    const valeurs = el.businessObject?.extensionElements?.values ?? [];
    const fd = valeurs.find((v) => v.$type === 'camunda:FormData');
    if (fd) formulaires[el.id] = fd.fields ?? [];
  });
  const calque = canvas().getLayer('jeton', 1000);
  halo = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  halo.setAttribute('r', 13); halo.setAttribute('class', 'jeton-halo'); halo.style.display = 'none';
  jeton = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  jeton.setAttribute('r', 13); jeton.setAttribute('class', 'jeton'); jeton.style.display = 'none';
  calque.replaceChildren(halo, jeton);
  if (choisi) await choisir(choisi);
}

const centre = (el) => ({ x: el.x + el.width / 2, y: el.y + el.height / 2 });
// Sur une tâche, le jeton se pose sur le bord haut : le nom de la tâche reste lisible.
const ancre = (el) => (/Task$/.test(el.type) ? { x: el.x + el.width / 2, y: el.y } : centre(el));
let position = null;
function poser(p) {
  position = p;
  for (const c of [jeton, halo]) { c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); c.style.display = ''; }
}
function attendre(oui) { halo.style.display = oui ? '' : 'none'; }

function parcourir(points, duree) {
  // Le jeton suit le trait, segment après segment.
  const longueurs = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  const total = longueurs.reduce((a, b) => a + b, 0) || 1;
  return new Promise((fin) => {
    const t0 = performance.now();
    function pas(t) {
      const k = Math.min(1, (t - t0) / duree);
      const e = 1 - Math.pow(1 - k, 2);
      let reste = e * total, i = 0;
      while (i < longueurs.length - 1 && reste > longueurs[i]) { reste -= longueurs[i]; i++; }
      const a = points[i], b = points[i + 1], r = longueurs[i] ? reste / longueurs[i] : 1;
      poser({ x: a.x + (b.x - a.x) * r, y: a.y + (b.y - a.y) * r });
      if (k < 1) requestAnimationFrame(pas); else fin();
    }
    requestAnimationFrame(pas);
  });
}

function effacerMarques() {
  registre().forEach((el) => ['fait', 'attente', 'arret'].forEach((m) => canvas().removeMarker(el.id, m)));
}
function marquer(id, marque) {
  if (!registre().get(id)) return;
  ['fait', 'attente', 'arret'].forEach((m) => canvas().removeMarker(id, m));
  canvas().addMarker(id, marque);
}
const estFinNegative = (el) => el?.type === 'bpmn:EndEvent' && /annul|rejet/i.test(el.businessObject.name ?? '');

// ------------------------------------------------------------------------- dossier suivi
async function choisir(id) {
  choisi = id;
  const d = await api(`/api/dossiers/${id}`);
  effacerMarques();
  attendre(false);
  const prises = new Set(d.etapes.filter((e) => e.type === 'bpmn:SequenceFlow').map((e) => e.element));
  let dernier = null;
  for (const e of d.etapes) {
    const el = registre().get(e.element);
    if (!el) continue;
    if (e.type === 'bpmn:BoundaryEvent' && !el.outgoing.some((f) => prises.has(f.id))) continue;
    if (e.statut === 'wait') { marquer(e.element, 'attente'); dernier = el; }
    else if (e.statut === 'end') { marquer(e.element, estFinNegative(el) ? 'arret' : 'fait'); if (e.type !== 'bpmn:SequenceFlow') dernier = el; }
  }
  if (dernier) poser(ancre(dernier));
  attendre(d.statut === 'running');
  afficherJournal(d);
  afficherPuces();
}

function afficherJournal(d) {
  const lignes = d.etapes
    .filter((e) => e.type !== 'bpmn:SequenceFlow')
    .filter((e) => e.type !== 'bpmn:BoundaryEvent' || registre().get(e.element)?.outgoing.some((f) => d.etapes.some((x) => x.element === f.id)))
    .map((e) => `<li class="${e.statut}"><span class="h">${heure(e.debut)}</span><span>${echapper(e.nom || e.element)}${e.statut === 'wait' ? ' : en attente' : ''}</span></li>`)
    .join('');
  const etat = d.statut === 'end' ? 'terminé' : 'en cours';
  $('#journal').innerHTML = `
    <div class="titre"><strong class="mono">${echapper(d.dossier)}</strong><span>${echapper(d.demandeur)}</span>
    <span class="etat ${d.statut}">${etat}</span></div><ol>${lignes}</ol>`;
}

// ------------------------------------------------------------------- listes et tâches
let dossiers = [];
async function afficherPuces() {
  dossiers = await api('/api/dossiers');
  $('#dossiers').innerHTML = dossiers.map((d) =>
    `<button class="puce ${d.id === choisi ? 'choisie' : ''}" data-id="${d.id}" data-statut="${d.statut}">${echapper(d.dossier)}</button>`).join('');
}
$('#dossiers').addEventListener('click', (e) => { const id = e.target.dataset?.id; if (id) choisir(id); });

function champ(f) {
  const id = 'c-' + echapper(f.id);
  if (f.type === 'enum') {
    const opts = (f.values ?? []).map((v) => `<option value="${echapper(v.id)}">${echapper(v.name)}</option>`).join('');
    return `<label for="${id}">${echapper(f.label || f.id)}</label><select data-champ="${echapper(f.id)}">${opts}</select>`;
  }
  if (f.type === 'boolean') return `<label><input type="checkbox" data-champ="${echapper(f.id)}" style="width:auto"> ${echapper(f.label || f.id)}</label>`;
  return `<label>${echapper(f.label || f.id)}</label><input data-champ="${echapper(f.id)}">`;
}

function fiche(t) {
  const champs = (formulaires[t.element] ?? []).map(champ).join('');
  const nouvelle = tachesVues.has(t.id) ? '' : 'nouvelle';
  return `<form class="tache ${nouvelle}" data-tache="${t.id}" data-instance="${t.instance}">
    <div class="entete"><span class="mono">${echapper(t.dossier)}</span><span>${echapper(t.demandeur)}</span></div>
    <div class="nom">${echapper(t.nom || t.element)}</div>
    ${champs}
    <button class="bouton ${champs ? '' : 'sobre'}" type="submit">Valider</button>
  </form>`;
}

async function afficherTaches() {
  const taches = await api('/api/taches');
  const citoyen = taches.filter((t) => t.assigne === 'citoyen');
  const agent = taches.filter((t) => t.assigne !== 'citoyen');
  $('#taches-citoyen').innerHTML = citoyen.length ? `<h3>À faire</h3>${citoyen.map(fiche).join('')}` : '';
  $('#taches-agent').innerHTML = agent.length ? agent.map(fiche).join('') : '<p class="vide">Aucune tâche en attente.</p>';
  taches.forEach((t) => tachesVues.add(t.id));
}

document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!f.dataset.tache) return;
  e.preventDefault();
  const donnees = {};
  f.querySelectorAll('[data-champ]').forEach((c) => { donnees[c.dataset.champ] = c.type === 'checkbox' ? c.checked : c.value; });
  f.querySelector('button').disabled = true;
  if (f.dataset.instance !== choisi) await choisir(f.dataset.instance);
  await api(`/api/taches/${f.dataset.tache}`, { method: 'POST', body: JSON.stringify(donnees) });
});

$('#depot').addEventListener('submit', async (e) => {
  e.preventDefault();
  const donnees = Object.fromEntries(new FormData(e.target));
  await api('/api/dossiers', { method: 'POST', body: JSON.stringify(donnees) });
});

async function afficherSms(nouveau) {
  const liste = await api('/api/sms');
  $('#sms').innerHTML = liste.length
    ? liste.slice(0, 4).map((m, i) => `<div class="sms ${nouveau && i === 0 ? 'nouveau' : ''}">${echapper(m.texte)}<span class="quand mono">${heure(m.date)} · ${echapper(m.telephone)}</span></div>`).join('')
    : '<p class="vide">Aucun message.</p>';
}

// -------------------------------------------------- événements du moteur, joués dans l'ordre
const file = [];
let enCours = false;
let rafraichir = null;
function planifierRafraichissement() {
  clearTimeout(rafraichir);
  rafraichir = setTimeout(() => { afficherTaches(); afficherPuces(); if (choisi) api(`/api/dossiers/${choisi}`).then(afficherJournal); }, 200);
}

async function jouer(ev) {
  if (ev.evenement === 'process.start') {
    choisi = ev.instance;
    effacerMarques();
    afficherPuces();
    return;
  }
  if (ev.instance !== choisi) return;
  if (ev.evenement === 'process.end') { attendre(false); return; }
  const el = ev.element && registre().get(ev.element);
  if (!el) return;

  if (ev.evenement === 'take') {
    attendre(false);
    if (el.source?.type === 'bpmn:BoundaryEvent') {
      // Le délai a expiré : la tâche est abandonnée, le jeton repart du minuteur.
      if (el.source.host) marquer(el.source.host.id, 'arret');
      marquer(el.source.id, 'arret');
    }
    if (position) await parcourir([position, el.waypoints[0]], 260);
    await parcourir(el.waypoints, Math.min(950, Math.max(380, el.waypoints.length * 260)));
    marquer(el.id, 'fait');
  } else if (ev.evenement === 'start') {
    if (el.type === 'bpmn:BoundaryEvent') return;
    if (el.type === 'bpmn:StartEvent') poser(centre(el));
    else if (position) await parcourir([position, ancre(el)], 220);
    marquer(el.id, 'attente');
    await new Promise((r) => setTimeout(r, 120));
  } else if (ev.evenement === 'wait') {
    if (el.type === 'bpmn:BoundaryEvent') return;
    poser(ancre(el));
    marquer(el.id, 'attente');
    attendre(true);
  } else if (ev.evenement === 'end') {
    if (el.type === 'bpmn:BoundaryEvent') return;
    marquer(el.id, estFinNegative(el) ? 'arret' : 'fait');
    if (el.type === 'bpmn:EndEvent') poser(centre(el));
  }
}

async function suivant() {
  if (enCours) return;
  enCours = true;
  while (file.length) {
    try { await jouer(file.shift()); } catch (e) { console.error(e); }
  }
  enCours = false;
  planifierRafraichissement();
}

function erreur(message) {
  const div = document.createElement('div');
  div.className = 'erreur'; div.textContent = message;
  document.body.append(div); setTimeout(() => div.remove(), 6000);
}

const source = new EventSource('/api/evenements');
source.onmessage = async (m) => {
  const ev = JSON.parse(m.data);
  if (ev.type === 'moteur') { file.push(ev); suivant(); }
  else if (ev.type === 'sms') afficherSms(true);
  else if (ev.type === 'modele') { await chargerModele(); planifierRafraichissement(); }
  else if (ev.type === 'erreur') erreur(ev.message);
  else if (ev.type === 'reinitialise') location.reload();
};

await chargerModele();
await afficherPuces();
await afficherTaches();
await afficherSms(false);
if (dossiers[0]) await choisir(dossiers[0].id);
