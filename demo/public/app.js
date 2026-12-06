// Guichet BPMN : le navigateur suit le moteur pas à pas. Le dossier (une chemise jaune) avance sur le
// schéma et chaque étape franchie appose son tampon sur la fiche de suivi.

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

// ----------------------------------------------------------------------------- petit écran
// Sur téléphone, une zone à la fois (onglets en bas). Le schéma est cadré à sa hauteur et suit le
// jeton ; un doigt le fait glisser, deux doigts zooment.
const mobile = matchMedia('(max-width: 900px)');
let geste = 0;   // instant du dernier geste sur le schéma : on ne recadre pas sous le doigt

function cadrer() {
  canvas().resized();
  if (!mobile.matches) { canvas().zoom('fit-viewport', 'auto'); return; }
  const { inner, outer } = canvas().viewbox();
  if (!outer.width || !outer.height || !inner.width) return;
  const marge = 24;
  const echelle = Math.min(1, outer.height / (inner.height + 3 * marge));
  const largeur = outer.width / echelle, hauteur = outer.height / echelle;
  const x = limiter((position?.x ?? inner.x) - largeur / 2, inner, largeur, marge);
  canvas().viewbox({ x, y: inner.y + inner.height / 2 - hauteur / 2, width: largeur, height: hauteur });
}
function limiter(x, inner, largeur, marge) {
  const min = inner.x - marge, max = inner.x + inner.width + marge - largeur;
  return max < min ? (min + max) / 2 : Math.min(max, Math.max(min, x));
}
function suivre(p) {
  if (!mobile.matches || Date.now() - geste < 6000) return;
  const vb = canvas().viewbox();
  const x = limiter(p.x - vb.width / 2, vb.inner, vb.width, 24);
  if (Math.abs(x - vb.x) > 1) canvas().scroll({ dx: (vb.x - x) * vb.scale, dy: 0 });
}

function vue(nom) {
  document.body.dataset.vue = nom;
  if (nom === 'citoyen') delete $('#vues [data-vue="citoyen"]').dataset.sms;
  document.querySelectorAll('#vues button').forEach((b) => b.setAttribute('aria-current', b.dataset.vue === nom ? 'page' : 'false'));
  if (nom === 'processus' && position) { geste = 0; suivre(position); }
}
function pastille(nom, n) {
  const p = $(`#vues [data-vue="${nom}"] .pastille`);
  const avant = Number(p.textContent || 0);
  p.textContent = n || ''; p.hidden = !n;
  if (n > avant && document.body.dataset.vue !== nom) { p.classList.remove('neuve'); void p.offsetWidth; p.classList.add('neuve'); }
}
$('#vues').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) vue(b.dataset.vue); });
vue('citoyen');

// la zone du schéma change de taille (rotation, bandeau masqué, fiche qui grandit) : on recadre
let finCadrage = null;
new ResizeObserver(() => { clearTimeout(finCadrage); finCadrage = setTimeout(cadrer, 120); }).observe($('#canevas'));

const conteneur = $('#canevas');
let doigts = null;
const points = (e) => [...e.touches].map((t) => ({ x: t.clientX, y: t.clientY }));
conteneur.addEventListener('touchstart', (e) => { geste = Date.now(); doigts = points(e); }, { passive: true });
conteneur.addEventListener('touchmove', (e) => {
  if (!doigts) return;
  e.preventDefault();
  geste = Date.now();
  const p = points(e);
  if (p.length === 1 && doigts.length === 1) {
    canvas().scroll({ dx: p[0].x - doigts[0].x, dy: p[0].y - doigts[0].y });
  } else if (p.length === 2 && doigts.length === 2) {
    const ecart = (a) => Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
    const r = conteneur.getBoundingClientRect();
    const centreGeste = { x: (p[0].x + p[1].x) / 2 - r.left, y: (p[0].y + p[1].y) / 2 - r.top };
    canvas().zoom(Math.min(2, Math.max(0.15, canvas().zoom() * ecart(p) / ecart(doigts))), centreGeste);
  }
  doigts = p;
}, { passive: false });
conteneur.addEventListener('touchend', (e) => { doigts = e.touches.length ? points(e) : null; });


// ---------------------------------------------------------------------------------- modèle
async function chargerModele() {
  const { xml } = await api('/api/modele');
  await viewer.importXML(xml);
  cadrer();
  formulaires = {};
  registre().forEach((el) => {
    const valeurs = el.businessObject?.extensionElements?.values ?? [];
    const fd = valeurs.find((v) => v.$type === 'camunda:FormData');
    if (fd) formulaires[el.id] = fd.fields ?? [];
  });
  const calque = canvas().getLayer('jeton', 1000);
  const NS = 'http://www.w3.org/2000/svg';
  halo = document.createElementNS(NS, 'circle');
  halo.setAttribute('r', 15); halo.setAttribute('class', 'jeton-halo'); halo.style.display = 'none';
  // le jeton est la chemise cartonnée du dossier
  jeton = document.createElementNS(NS, 'g');
  jeton.setAttribute('class', 'jeton'); jeton.style.display = 'none';
  jeton.innerHTML = '<path class="languette" d="M-15 -8 L-15 -13 L-5 -13 L-2 -8 Z"/><path d="M-15 -8 L15 -8 L15 11 L-15 11 Z"/>';
  calque.replaceChildren(halo, jeton);
  if (choisi) await choisir(choisi);
}

const centre = (el) => ({ x: el.x + el.width / 2, y: el.y + el.height / 2 });
// Sur une tâche, le jeton se pose sur le bord haut : le nom de la tâche reste lisible.
const ancre = (el) => (/Task$/.test(el.type) ? { x: el.x + el.width / 2, y: el.y } : centre(el));
let position = null;
function poser(p) {
  position = p;
  halo.setAttribute('cx', p.x); halo.setAttribute('cy', p.y + 1); halo.style.display = halo.dataset.actif ? '' : 'none';
  jeton.setAttribute('transform', `translate(${p.x} ${p.y})`); jeton.style.display = '';
  suivre(p);
}
function attendre(oui) { halo.dataset.actif = oui ? '1' : ''; halo.style.display = oui && jeton.style.display === '' ? '' : 'none'; }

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

// Chaque étape franchie laisse un tampon sur la fiche de suivi : la réponse à « où en est mon dossier ? ».
const tamponsVus = new Set();
const pente = (t) => { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) | 0; return ((Math.abs(h) % 9) - 4) * 1.1; };

function tampon(e, d) {
  const el = registre().get(e.element);
  const nom = echapper(e.nom || e.element);
  if (e.statut === 'wait') return `<span class="tampon attente">En attente<i>${nom}</i></span>`;
  let genre = /UserTask$/.test(e.type) ? '' : 'auto';
  let texte = nom;
  if (e.type === 'bpmn:BoundaryEvent') { genre = 'rouge'; texte = `Délai dépassé`; }
  else if (e.type === 'bpmn:EndEvent') genre = `final ${estFinNegative(el) ? 'rouge' : 'vert'}`;
  const cle = `${d.id}:${e.element}:${e.debut}`;
  const neuf = !tamponsVus.has(cle) && tamponsVus.has(`${d.id}:connu`);
  tamponsVus.add(cle);
  return `<span class="tampon ${genre} ${neuf ? 'frappe' : ''}" style="--r:${pente(e.element)}deg">${texte}<i>${heure(e.fin || e.debut)}</i></span>`;
}

function afficherJournal(d) {
  const prises = new Set(d.etapes.map((x) => x.element));
  const etapes = d.etapes
    .filter((e) => e.type !== 'bpmn:SequenceFlow' && !/Gateway$/.test(e.type))
    .filter((e) => e.type !== 'bpmn:BoundaryEvent' || registre().get(e.element)?.outgoing.some((f) => prises.has(f.id)));
  const html = etapes.map((e) => tampon(e, d)).join('');
  tamponsVus.add(`${d.id}:connu`);
  const etat = d.statut === 'end' ? 'clos' : 'en cours';
  $('#chemise').innerHTML = `
    <div class="chemise" data-numero="${echapper(d.dossier)}">
      <div class="fiche">
        <div class="fiche-tete"><strong>${echapper(d.demandeur)}</strong>
          <span class="mono">déposé à ${heure(d.debut)}</span><span class="etat ${d.statut}">${etat}</span></div>
        <div class="tampons">${html}</div>
      </div>
    </div>`;
  // sur téléphone la fiche a une hauteur fixe : on montre le dernier tampon
  if (mobile.matches) { const f = $('#chemise .fiche'); f.scrollTop = f.scrollHeight; }
}

// ------------------------------------------------------------------- listes et tâches
let dossiers = [];
async function afficherPuces() {
  dossiers = await api('/api/dossiers');
  $('#dossiers').innerHTML = dossiers.map((d) =>
    `<button class="puce ${d.id === choisi ? 'choisie' : ''}" data-id="${d.id}" data-statut="${d.statut}">${echapper(d.dossier)}</button>`).join('');
}
$('#dossiers').addEventListener('click', (e) => { const id = e.target.dataset?.id; if (id) { vue('processus'); choisir(id); } });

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
  return `<form class="feuille ${nouvelle}" data-tache="${t.id}" data-instance="${t.instance}" data-nom="${echapper(t.nom || t.element)}">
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
  $('#taches-citoyen').innerHTML = citoyen.length ? `<div class="a-faire">À faire</div>${citoyen.map(fiche).join('')}` : '';
  $('#taches-agent').innerHTML = agent.length ? agent.map(fiche).join('') : '<p class="vide">Parapheur vide.</p>';
  pastille('citoyen', citoyen.length);
  pastille('agent', agent.length);
  taches.forEach((t) => tachesVues.add(t.id));
}

document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!f.dataset.tache) return;
  e.preventDefault();
  const donnees = {};
  f.querySelectorAll('[data-champ]').forEach((c) => { donnees[c.dataset.champ] = c.type === 'checkbox' ? c.checked : c.value; });
  f.querySelector('button').disabled = true;
  // le coup de tampon sur la feuille, puis elle quitte le parapheur
  const decision = f.querySelector('[data-champ="decision"]');
  let mot = /pay/i.test(f.dataset.nom) ? 'Payé' : 'Validé', rouge = false;
  if (decision) { mot = decision.selectedOptions?.[0]?.textContent || decision.value; rouge = decision.value !== 'conforme'; }
  f.insertAdjacentHTML('beforeend', `<span class="tampon coup ${rouge ? 'rouge' : ''}">${echapper(mot)}</span>`);
  f.classList.add('signee');
  await new Promise((r) => setTimeout(r, 450));
  if (f.dataset.instance !== choisi) await choisir(f.dataset.instance);
  vue('processus');
  await api(`/api/taches/${f.dataset.tache}`, { method: 'POST', body: JSON.stringify(donnees) });
});

$('#depot').addEventListener('submit', async (e) => {
  e.preventDefault();
  const donnees = Object.fromEntries(new FormData(e.target));
  const r = await api('/api/dossiers', { method: 'POST', body: JSON.stringify(donnees) });
  if (r.erreur) erreur(r.erreur);
  else vue('processus');
});

async function afficherSms(nouveau) {
  const liste = await api('/api/sms');
  $('#sms').innerHTML = liste.length
    ? liste.slice(0, 3).map((m, i) => `<div class="sms ${nouveau && i === 0 ? 'nouveau' : ''}"><span class="quand">${heure(m.date)} · ${echapper(m.telephone)}</span>${echapper(m.texte)}</div>`).join('')
    : '<p class="vide">Aucun message</p>';
  // sur téléphone, un SMS reçu pendant qu'on regarde ailleurs se signale sur l'onglet du citoyen
  if (nouveau && liste.length && document.body.dataset.vue !== 'citoyen') $('#vues [data-vue="citoyen"]').dataset.sms = '1';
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

// Instance publique partagée : prévenir les visiteurs
const config = await api('/api/config');
if (config.public) {
  const b = $('#bandeau-public');
  b.hidden = false;
  b.title = 'Masquer';
  b.addEventListener('click', () => { b.hidden = true; cadrer(); });
  b.textContent = 'Démo publique partagée : tous les visiteurs voient les mêmes dossiers et les mêmes SMS. '
    + "N'entrez pas vos vraies coordonnées."
    + (config.remiseMinutes ? ` Remise à zéro toutes les ${config.remiseMinutes === 60 ? 'heures' : `${config.remiseMinutes} minutes`}.` : '');
}

const horloge = () => { $('#heure-tel').textContent = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
horloge(); setInterval(horloge, 10000);

await chargerModele();
await afficherPuces();
await afficherTaches();
await afficherSms(false);
if (dossiers[0]) await choisir(dossiers[0].id);
