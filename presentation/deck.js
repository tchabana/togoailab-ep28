// Présentation « Ce que le métier dessine, la machine l'exécute »
// Chaque diapositive est dessinée avec les symboles BPMN ; un jeton jaune (le dossier) les parcourt.
'use strict';

const NS = 'http://www.w3.org/2000/svg';
const PARAMS = new URLSearchParams(location.search);
const ADRESSE_DEMO = PARAMS.get('demo') || 'http://localhost:3000';
const SECTIONS = ['Constat', 'BPMN', 'Open source', 'Démo', 'Terrain', 'Suite'];

// ------------------------------------------------------------------------------ dessin SVG
function s(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function groupe(parent, etape = 0, extra = {}) {
  const g = s('g', extra, parent);
  if (etape) g.dataset.etape = etape;
  return g;
}
function texte(p, x, y, chaine, o = {}) {
  const t = s('text', { x, y, 'text-anchor': o.ancre || 'middle', class: o.cls || 'etiquette' }, p);
  const lignes = String(chaine).split('\n');
  const h = o.interligne || 28;
  const decalage = o.centrer ? -((lignes.length - 1) * h) / 2 : 0;
  lignes.forEach((l, i) => s('tspan', { x, dy: i === 0 ? decalage : h }, t).textContent = l);
  if (o.taille) t.style.fontSize = o.taille + 'px';
  if (o.poids) t.style.fontWeight = o.poids;
  if (o.couleur) t.style.fill = o.couleur;
  return t;
}
function iconePersonne(p, x, y) {
  const g = s('g', { class: 'icone' }, p);
  s('circle', { cx: x, cy: y, r: 7, class: 'forme', 'stroke-width': 2.2, pathLength: 1 }, g);
  s('path', { d: `M ${x - 12} ${y + 20} Q ${x - 12} ${y + 8} ${x} ${y + 8} Q ${x + 12} ${y + 8} ${x + 12} ${y + 20} Z`, class: 'forme', 'stroke-width': 2.2, pathLength: 1 }, g);
  return g;
}
function iconeEngrenage(p, x, y) {
  const g = s('g', { class: 'icone engrenage', style: `transform-origin:${x}px ${y}px` }, p);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    s('line', { x1: x + Math.cos(a) * 8, y1: y + Math.sin(a) * 8, x2: x + Math.cos(a) * 13, y2: y + Math.sin(a) * 13, class: 'trait', 'stroke-width': 3.2, pathLength: 1 }, g);
  }
  s('circle', { cx: x, cy: y, r: 8.5, class: 'forme', 'stroke-width': 2.2, pathLength: 1 }, g);
  s('circle', { cx: x, cy: y, r: 3.2, class: 'forme', 'stroke-width': 2, pathLength: 1 }, g);
  return g;
}
function evenement(p, x, y, o = {}) {
  const r = o.r || 30;
  const g = s('g', { class: 'noeud' }, p);
  s('circle', { cx: x, cy: y, r, class: 'forme' + (o.fin ? ' epaisse' : ''), pathLength: 1 }, g);
  if (o.minuteur) {
    s('circle', { cx: x, cy: y, r: r - 6, class: 'forme', 'stroke-width': 2, pathLength: 1 }, g);
    s('circle', { cx: x, cy: y, r: r - 12, class: 'forme', 'stroke-width': 2, pathLength: 1 }, g);
    s('line', { x1: x, y1: y, x2: x, y2: y - (r - 16), class: 'trait aiguille', 'stroke-width': 2.5, style: `transform-origin:${x}px ${y}px` }, g);
    s('line', { x1: x, y1: y, x2: x + (r - 20), y2: y, class: 'trait', 'stroke-width': 2.5 }, g);
  }
  if (o.erreur) {
    s('circle', { cx: x, cy: y, r: r - 6, class: 'forme', 'stroke-width': 2, pathLength: 1 }, g);
    s('polygon', { points: `${x - 8},${y + 10} ${x - 3},${y - 10} ${x + 3},${y + 1} ${x + 9},${y - 10} ${x + 4},${y + 10} ${x - 2},${y - 1}`, class: 'forme', 'stroke-width': 2, pathLength: 1 }, g);
  }
  if (o.label) texte(g, x + (o.dx || 0), y + r + 32 + (o.dy || 0), o.label, { cls: 'legende', taille: o.tailleLabel });
  g.centre = { x, y };
  g.bord = { haut: { x, y: y - r }, bas: { x, y: y + r }, gauche: { x: x - r, y }, droite: { x: x + r, y } };
  return g;
}
function tache(p, x, y, w, h, label, o = {}) {
  const g = s('g', { class: 'noeud' }, p);
  s('rect', { x, y, width: w, height: h, rx: 14, class: 'forme', pathLength: 1 }, g);
  if (o.type === 'personne') iconePersonne(g, x + 24, y + 22);
  if (o.type === 'machine') iconeEngrenage(g, x + 26, y + 26);
  texte(g, x + w / 2, y + h / 2 + 9 + (o.type ? 6 : 0), label, { centrer: true, taille: o.taille || 24, interligne: (o.taille || 24) * 1.2 });
  g.centre = { x: x + w / 2, y: y + h / 2 };
  g.ancre = { x: x + w / 2, y };
  g.bord = { haut: { x: x + w / 2, y }, bas: { x: x + w / 2, y: y + h }, gauche: { x, y: y + h / 2 }, droite: { x: x + w, y: y + h / 2 } };
  g.boite = { x, y, w, h };
  return g;
}
function passerelle(p, cx, cy, label, o = {}) {
  const d = o.d || 46;
  const g = s('g', { class: 'noeud' }, p);
  s('polygon', { points: `${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}`, class: 'forme', pathLength: 1 }, g);
  s('path', { d: `M ${cx - 14} ${cy - 14} L ${cx + 14} ${cy + 14} M ${cx + 14} ${cy - 14} L ${cx - 14} ${cy + 14}`, class: 'trait', 'stroke-width': 5, pathLength: 1 }, g);
  if (label) texte(g, cx, cy - d - 46, label, { cls: 'legende', interligne: 26 });
  g.centre = { x: cx, y: cy };
  g.bord = { haut: { x: cx, y: cy - d }, bas: { x: cx, y: cy + d }, gauche: { x: cx - d, y: cy }, droite: { x: cx + d, y: cy } };
  return g;
}
function flux(p, pts, o = {}) {
  const g = s('g', { class: 'flux' }, p);
  const ligne = s('polyline', { points: pts.map((q) => `${q.x},${q.y}`).join(' '), class: 'trait', pathLength: 1 }, g);
  if (o.pointille) ligne.style.strokeDasharray = '10 9';
  const a = pts[pts.length - 2], b = pts[pts.length - 1];
  const ang = Math.atan2(b.y - a.y, b.x - a.x), L = 16, l = 8;
  const pt = (dx, dy) => `${b.x - Math.cos(ang) * dx - Math.sin(ang) * dy},${b.y - Math.sin(ang) * dx + Math.cos(ang) * dy}`;
  s('polygon', { points: `${b.x},${b.y} ${pt(L, l)} ${pt(L, -l)}`, class: 'pointe' }, g);
  if (o.label) texte(g, o.lx ?? (pts[0].x + pts[1].x) / 2, o.ly ?? pts[0].y - 14, o.label, { cls: 'legende', ancre: o.ancre });
  g.points = pts;
  return g;
}
// relier deux nœuds par un flux droit ou en équerre
function relier(p, a, b, o = {}) {
  let pts;
  if (o.via === 'bas-droite') pts = [a.bord.bas, { x: a.bord.bas.x, y: b.centre.y }, b.bord.gauche];
  else if (o.via === 'bas') pts = [a.bord.bas, b.bord.haut];
  else if (o.via === 'haut') pts = [a.bord.haut, { x: a.bord.haut.x, y: b.centre.y }, b.bord.gauche];
  else if (o.via === 'vertical') pts = [a.bord.bas, b.bord.haut];
  else pts = [a.bord.droite, b.bord.gauche];
  return flux(p, pts, o);
}
function jeton(p) {
  const g = s('g', { class: 'le-jeton', style: 'display:none' }, p);
  const halo = s('circle', { r: 17, class: 'halo', style: 'display:none' }, g);
  const c = s('circle', { r: 17, class: 'jeton' }, g);
  g.poser = (q) => { g.style.display = ''; for (const e of [halo, c]) { e.setAttribute('cx', q.x); e.setAttribute('cy', q.y); } g.pos = q; };
  g.attendre = (oui) => { halo.style.display = oui ? '' : 'none'; };
  return g;
}
function marquer(noeud, cls) {
  noeud.querySelectorAll(':scope > .forme, :scope > polygon, :scope > rect, :scope > circle').forEach((e) => {
    e.classList.remove('fait', 'attente', 'rouge');
    if (cls) e.classList.add(cls);
  });
}
function marquerFlux(f, cls) {
  f.classList.add(cls);
  f.querySelector('polyline').classList.add(cls);
  f.querySelector('.pointe').style.fill = cls === 'rouge' ? 'var(--bloque)' : 'var(--fait)';
}
function bulle(p, x, y, chaine, o = {}) {
  const g = s('g', {}, p);
  const lignes = chaine.split('\n');
  const w = o.w || 300, h = 22 + lignes.length * 30;
  s('rect', { x, y, width: w, height: h, class: 'forme', 'stroke-width': 2.5, pathLength: 1 }, g);
  lignes.forEach((l, i) => texte(g, x + 18, y + 36 + i * 30, l, { ancre: 'start', cls: o.mono ? 'code' : 'etiquette', taille: o.taille || 24 }));
  return g;
}

// ------------------------------------------------------------------------- mouvements
let generation = 0;
function contexte(rapide) {
  const gen = generation;
  return {
    rapide,
    vivant: () => gen === generation,
    pause: (ms) => (rapide ? Promise.resolve() : new Promise((r) => setTimeout(r, ms))),
  };
}
function parcourir(ctx, j, pts, duree = 900) {
  if (!pts.length) return Promise.resolve();
  if (ctx.rapide || !ctx.vivant()) { j.poser(pts[pts.length - 1]); return Promise.resolve(); }
  const L = pts.slice(1).map((q, i) => Math.hypot(q.x - pts[i].x, q.y - pts[i].y));
  const total = L.reduce((a, b) => a + b, 0) || 1;
  return new Promise((fin) => {
    const t0 = performance.now();
    function pas(t) {
      if (!ctx.vivant()) return fin();
      const k = Math.min(1, (t - t0) / duree);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      let reste = e * total, i = 0;
      while (i < L.length - 1 && reste > L[i]) { reste -= L[i]; i++; }
      const a = pts[i], b = pts[i + 1] || a, r = L[i] ? reste / L[i] : 1;
      j.poser({ x: a.x + (b.x - a.x) * r, y: a.y + (b.y - a.y) * r });
      if (k < 1) requestAnimationFrame(pas); else fin();
    }
    requestAnimationFrame(pas);
  });
}
// suivre un flux puis entrer dans le nœud d'arrivée
async function suivre(ctx, j, f, cible, duree) {
  const depart = j.pos ? [j.pos] : [];
  await parcourir(ctx, j, [...depart, ...f.points], duree ?? Math.max(450, f.points.length * 300));
  if (cible) await parcourir(ctx, j, [j.pos, cible.ancre || cible.centre], 220);
}
function deplacer(ctx, el, dx, dy, rot = 0, duree = 900) {
  const fin = `translate(${dx}px, ${dy}px) rotate(${rot}deg)`;
  if (ctx.rapide) { el.style.transform = fin; return Promise.resolve(); }
  const a = el.animate([{ transform: 'translate(0,0) rotate(0deg)' }, { transform: fin }], { duration: duree, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' });
  return a.finished.catch(() => {});
}

// Faire apparaître un groupe : les traits se dessinent, les textes arrivent en fondu.
function apparaitre(racine, rapide, retard = 0) {
  const duree = rapide ? 0 : 520;
  if (rapide) retard = 0;
  racine.classList.remove('cache');
  const formes = racine.matches?.('circle,rect,polyline,polygon,path,line') ? [racine] : racine.querySelectorAll('circle,rect,polyline,polygon,path,line');
  formes.forEach((e) => {
    if (e.closest('.le-jeton')) return;
    if (e.getAttribute('pathLength') && !e.style.strokeDasharray) {
      e.style.strokeDasharray = '1';
      e.animate([{ strokeDashoffset: 1, fillOpacity: 0 }, { strokeDashoffset: 0, fillOpacity: 0, offset: 0.7 }, { strokeDashoffset: 0, fillOpacity: 1 }],
        { duration: duree, delay: retard, easing: 'ease-out', fill: 'backwards' });
    } else {
      e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duree, delay: retard + duree * 0.4, fill: 'backwards' });
    }
  });
  racine.querySelectorAll?.('text').forEach((t) => t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duree, delay: retard + duree * 0.5, fill: 'backwards' }));
  if (!(racine instanceof SVGElement)) racine.animate([{ opacity: 0 }, { opacity: 1 }], { duration: rapide ? 0 : 450, delay: retard, fill: 'backwards' });
}
// les enfants directs d'un groupe apparaissent l'un après l'autre
function apparaitreEnOrdre(groupeSvg, rapide, pas = 160) {
  [...groupeSvg.children].forEach((c, i) => apparaitre(c, rapide, rapide ? 0 : i * pas));
}

// ------------------------------------------------------------------ le schéma de la démarche
// Géométrie commune aux diapositives 7, 8 et 11 : demande d'extrait d'acte de naissance.
function demarche(svg, etapes = {}) {
  const Y = 560, H = 120, W = 180, y = Y - H / 2;
  const e = (k) => groupe(svg, etapes[k] || 0);
  const n = {};
  const g0 = e('debut'), g1 = e('suite'), g2 = e('rejet');
  n.debut = evenement(g0, 170, Y, { label: 'Demande\ndéposée' });
  n.frais = tache(g0, 240, y, W, H, 'Calculer\nles frais', { type: 'machine' });
  n.payer = tache(g0, 480, y, W, H, 'Payer\nles frais', { type: 'personne' });
  n.instruire = tache(g0, 720, y, W, H, 'Instruire la\ndemande', { type: 'personne' });
  n.f1 = relier(g0, n.debut, n.frais); n.f2 = relier(g0, n.frais, n.payer); n.f3 = relier(g0, n.payer, n.instruire);
  n.gw = passerelle(g1, 1000, Y, 'Demande\nconforme ?');
  n.etablir = tache(g1, 1110, y, W, H, "Établir\nl'extrait", { type: 'machine' });
  n.sms = tache(g1, 1350, y, W, H, 'Prévenir\npar SMS', { type: 'machine' });
  n.fin = evenement(g1, 1620, Y, { fin: true, label: 'Extrait\ndélivré' });
  n.f4 = relier(g1, n.instruire, n.gw); n.oui = relier(g1, n.gw, n.etablir, { label: 'oui', lx: 1072, ly: Y - 14 });
  n.f5 = relier(g1, n.etablir, n.sms); n.f6 = relier(g1, n.sms, n.fin);
  n.rejet = tache(g2, 1110, 760, W, 100, 'Notifier\nle rejet', { type: 'machine' });
  n.finRejet = evenement(g2, 1400, 810, { fin: true, label: 'Demande\nrejetée' });
  n.non = flux(g2, [n.gw.bord.bas, { x: 1000, y: 810 }, n.rejet.bord.gauche], { label: 'non', lx: 1030, ly: 700, ancre: 'start' });
  n.f7 = relier(g2, n.rejet, n.finRejet);
  n.groupes = [g0, g1, g2];
  return n;
}

// ------------------------------------------------------------------ constructions par diapositive
const CONSTRUIRE = {
  couverture(svg) {
    const g = groupe(svg);
    const Y = 650;
    const a = evenement(g, 150, Y, { label: 'Une démarche' });
    const b = tache(g, 250, Y - 55, 380, 110, 'Dessiner en BPMN 2.0', { type: 'personne', taille: 28 });
    const c = tache(g, 730, Y - 55, 440, 110, 'Exécuter avec du logiciel libre', { type: 'machine', taille: 28 });
    const d = evenement(g, 1290, Y, { fin: true, label: 'Un service rendu' });
    const f = [relier(g, a, b), relier(g, b, c), relier(g, c, d)];
    const j = jeton(svg);
    return {
      async jouer(n, ctx) {
        if (n !== 0) return;
        apparaitreEnOrdre(g, ctx.rapide, 120);
        await ctx.pause(1500);
        j.poser(a.centre);
        await ctx.pause(400);
        for (const [fl, cible] of [[f[0], b], [f[1], c], [f[2], d]]) {
          await suivre(ctx, j, fl, cible, 700); marquerFlux(fl, 'fait');
          if (cible !== d) { marquer(cible, 'attente'); await ctx.pause(500); marquer(cible, 'fait'); }
        }
        marquer(a, 'fait'); marquer(d, 'fait'); j.attendre(true);
      },
    };
  },

  quotidien(svg) {
    const g = groupe(svg);
    const X = 1340, W = 380, H = 92;
    const a = evenement(g, X + W / 2, 300, { r: 26 });
    const t = ['Remplir un formulaire', 'Payer', 'Valider la demande', 'Notifier le citoyen'].map((l, i) =>
      tache(g, X, 370 + i * 150, W, H, l, { type: i === 0 || i === 2 ? 'personne' : 'machine', taille: 26 }));
    const f = [relier(g, a, t[0], { via: 'vertical' })];
    for (let i = 0; i < 3; i++) f.push(relier(g, t[i], t[i + 1], { via: 'vertical' }));
    const j = jeton(svg);
    return {
      async jouer(n, ctx) {
        if (n === 0) { apparaitreEnOrdre(g, ctx.rapide, 90); return; }
        j.poser(a.centre);
        for (let i = 0; i < 4; i++) { await suivre(ctx, j, f[i], null, 450); marquerFlux(f[i], 'fait'); marquer(t[i], 'fait'); }
        j.attendre(true);
      },
    };
  },

  guichets(svg) {
    const g = groupe(svg);
    const noms = ['Accueil', 'Caisse', 'Service', 'Signature', 'Retrait'];
    const xs = noms.map((_, i) => 120 + i * 365);
    const Y = 420;
    noms.forEach((nom, i) => {
      const c = s('g', {}, g);
      s('rect', { x: xs[i], y: Y, width: 220, height: 170, class: 'forme', pathLength: 1 }, c);
      s('line', { x1: xs[i], y1: Y + 112, x2: xs[i] + 220, y2: Y + 112, class: 'trait', pathLength: 1 }, c);
      s('rect', { x: xs[i] + 70, y: Y + 30, width: 80, height: 58, class: 'forme', 'stroke-width': 2, pathLength: 1 }, c);
      texte(c, xs[i] + 110, Y + 214, nom, { taille: 30, poids: 600 });
      texte(c, xs[i] + 110, Y + 248, `guichet ${i + 1}`, { cls: 'legende code', taille: 20 });
    });
    const haut = (i) => ({ x: xs[i] + 110, y: Y - 40 });
    const saut = (i, k) => [haut(i), { x: (xs[i] + xs[k]) / 2 + 110, y: Y - 120 }, haut(k)];
    const retour = s('g', { class: 'cache' }, svg);
    const pr = [{ x: xs[2] + 110, y: Y - 40 }, { x: xs[2] + 110, y: Y - 150 }, { x: xs[0] + 110, y: Y - 150 }, { x: xs[0] + 110, y: Y - 40 }];
    const fr = flux(retour, pr, { pointille: true });
    marquerFlux(fr, 'rouge');
    texte(retour, (xs[0] + xs[2]) / 2 + 110, Y - 168, 'pièce manquante : retour à l\'accueil', { cls: 'legende', couleur: 'var(--bloque)', taille: 24 });
    // le dossier : une feuille jaune
    const doc = s('g', { style: 'display:none' }, svg);
    s('path', { d: 'M -24 -32 L 12 -32 L 24 -20 L 24 32 L -24 32 Z', class: 'jeton' }, doc);
    s('path', { d: 'M 12 -32 L 12 -20 L 24 -20', class: 'trait', 'stroke-width': 3 }, doc);
    const porteur = { poser: (q) => { doc.style.display = ''; doc.setAttribute('transform', `translate(${q.x},${q.y})`); porteur.pos = q; } };
    return {
      async jouer(n, ctx) {
        if (n !== 0) return;
        apparaitreEnOrdre(g, ctx.rapide, 150);
        await ctx.pause(1200);
        porteur.poser(haut(0));
        await ctx.pause(500);
        await parcourir(ctx, porteur, saut(0, 1), 800); await ctx.pause(300);
        await parcourir(ctx, porteur, saut(1, 2), 800); await ctx.pause(400);
        apparaitre(retour, ctx.rapide);
        await ctx.pause(600);
        await parcourir(ctx, porteur, pr, 1300); await ctx.pause(400);
        for (let i = 0; i < 4; i++) { await parcourir(ctx, porteur, saut(i, i + 1), 520); await ctx.pause(150); }
      },
    };
  },

  nullepart(svg) {
    const Y = 380;
    const g = groupe(svg);
    const a = evenement(g, 170, Y);
    const morceaux = ['Recevoir', 'Vérifier', 'Délivrer'].map((l, i) => {
      const m = s('g', { class: 'morceau' }, g);
      const t = tache(m, 300 + i * 420, Y - 55, 300, 110, l, { taille: 30 });
      m.t = t;
      return m;
    });
    const fin = evenement(g, 1590, Y, { fin: true });
    const fl = [flux(g, [a.bord.droite, morceaux[0].t.bord.gauche]),
      flux(morceaux[0], [morceaux[0].t.bord.droite, morceaux[1].t.bord.gauche]),
      flux(morceaux[1], [morceaux[1].t.bord.droite, morceaux[2].t.bord.gauche]),
      flux(morceaux[2], [morceaux[2].t.bord.droite, fin.bord.gauche])];
    const zones = groupe(svg, 1);
    const lieux = [['Dans la tête des agents', 'Il part avec eux.'], ['Dans un document Word', "Il n'est plus à jour."], ['Enfoui dans le code', 'Le métier ne peut pas le lire.']];
    lieux.forEach(([t1, t2], i) => {
      const z = s('g', {}, zones);
      const x = 120 + i * 570;
      s('line', { x1: x, y1: 760, x2: x + 520, y2: 760, class: 'trait', pathLength: 1 }, z);
      texte(z, x, 820, t1, { ancre: 'start', taille: 38, poids: 600 });
      texte(z, x, 868, t2, { ancre: 'start', cls: 'legende', taille: 28 });
    });
    return {
      async jouer(n, ctx) {
        if (n === 0) { apparaitreEnOrdre(g, ctx.rapide, 120); return; }
        for (const e of [a, fin, fl[0]]) e.animate([{ opacity: 1 }, { opacity: 0.12 }], { duration: ctx.rapide ? 0 : 500, fill: 'forwards' });
        const cibles = [[120 + 110 - 300, 600 - Y, -5], [690 + 110 - 720, 600 - Y, 4], [1260 + 110 - 1140, 600 - Y, -3]];
        apparaitreEnOrdre(zones, ctx.rapide, 250);
        await Promise.all(morceaux.map((m, i) => deplacer(ctx, m, cibles[i][0], cibles[i][1], cibles[i][2], 1000 + i * 150)));
      },
    };
  },

  deuxlecteurs(svg) {
    const g = groupe(svg);
    const Y = 590;
    const a = evenement(g, 1130, Y, { r: 24 });
    const t = tache(g, 1200, Y - 45, 200, 90, 'Instruire', { type: 'personne', taille: 24 });
    const p = passerelle(g, 1500, Y, null, { d: 38 });
    const b = evenement(g, 1640, Y, { r: 24, fin: true });
    const fl = [relier(g, a, t), relier(g, t, p), relier(g, p, b)];
    texte(g, 1130, Y - 120, 'Le métier le lit', { ancre: 'start', taille: 30, poids: 600 });
    texte(g, 1130, Y + 110, "La machine l'exécute", { ancre: 'start', taille: 30, poids: 600 });
    const j = jeton(svg);
    return {
      async jouer(n, ctx) {
        if (n === 0) { apparaitreEnOrdre(g, ctx.rapide, 100); return; }
        j.poser(a.centre);
        for (const [f, c] of [[fl[0], t], [fl[1], p], [fl[2], b]]) { await suivre(ctx, j, f, c, 600); marquerFlux(f, 'fait'); marquer(c, 'fait'); }
        marquer(a, 'fait');
      },
    };
  },

  symboles(svg) {
    const g = groupe(svg);
    const Y = 500;
    const ev = evenement(g, 400, Y, { r: 80 });
    const ac = tache(g, 810, Y - 95, 300, 190, '');
    const pa = passerelle(g, 1520, Y, null, { d: 110 });
    const noms = [['Événement', 'Quelque chose arrive', 400], ['Activité', "Quelqu'un ou quelque chose\ntravaille", 960], ['Passerelle', 'On choisit un chemin', 1520]];
    const legendes = groupe(svg);
    noms.forEach(([n1, n2, x]) => {
      const c = s('g', {}, legendes);
      texte(c, x, 710, n1, { taille: 46, poids: 700 });
      texte(c, x, 762, n2, { cls: 'legende', taille: 30, interligne: 38 });
    });
    const g1 = groupe(svg, 1);
    const f1 = flux(g1, [ev.bord.droite, ac.bord.gauche]);
    const f2 = flux(g1, [ac.bord.droite, pa.bord.gauche]);
    texte(g1, 960, 905, "La flèche : l'ordre des étapes", { taille: 36, poids: 600 });
    const j = jeton(svg);
    return {
      async jouer(n, ctx) {
        if (n === 0) {
          apparaitre(ev, ctx.rapide, 0); apparaitre(ac, ctx.rapide, 500); apparaitre(pa, ctx.rapide, 1000);
          apparaitreEnOrdre(legendes, ctx.rapide, 500);
          return;
        }
        await ctx.pause(700);
        j.poser(ev.centre);
        await suivre(ctx, j, f1, ac, 700); marquerFlux(f1, 'fait'); marquer(ac, 'fait');
        await ctx.pause(300);
        await suivre(ctx, j, f2, pa, 700); marquerFlux(f2, 'fait'); marquer(pa, 'fait'); marquer(ev, 'fait');
      },
    };
  },

  phrase(svg) {
    const n = demarche(svg, { suite: 1, rejet: 2 });
    return {
      async jouer(k, ctx) {
        apparaitreEnOrdre(n.groupes[k], ctx.rapide, 200);
      },
    };
  },

  jeton(svg) {
    const n = demarche(svg);
    const notes = groupe(svg);
    const cit = groupe(notes, 0, { class: 'cache' });
    texte(cit, 570, 690, 'attend le citoyen', { taille: 28, poids: 600 });
    const ag = groupe(notes, 0, { class: 'cache' });
    texte(ag, 810, 690, "attend l'agent", { taille: 28, poids: 600 });
    const cond = groupe(notes, 0, { class: 'cache' });
    s('rect', { x: 830, y: 330, width: 430, height: 56, class: 'forme', 'stroke-width': 2.5, pathLength: 1 }, cond);
    texte(cond, 1045, 368, "data.decision == 'conforme'", { cls: 'code', taille: 26 });
    const journal = groupe(notes, 0, { class: 'cache' });
    const lignes = ['10:02  Demande déposée', '10:02  Frais calculés : 500 F', '10:09  Frais payés', '11:15  Demande instruite : conforme', '11:15  Extrait établi', '11:15  SMS envoyé'];
    s('rect', { x: 120, y: 730, width: 820, height: 236, class: 'forme', 'stroke-width': 2.5, pathLength: 1 }, journal);
    lignes.forEach((l, i) => texte(journal, 146, 770 + i * 34, l, { ancre: 'start', cls: 'code', taille: 23 }));
    const j = jeton(svg);
    return {
      async jouer(k, ctx) {
        if (k === 0) { n.groupes.forEach((g, i) => apparaitreEnOrdre(g, ctx.rapide, 70)); await ctx.pause(1300); j.poser(n.debut.centre); marquer(n.debut, 'fait'); return; }
        if (k === 1) {
          await suivre(ctx, j, n.f1, n.frais, 500); marquerFlux(n.f1, 'fait');
          marquer(n.frais, 'attente');
          const eng = n.frais.querySelector('.engrenage');
          if (!ctx.rapide) eng.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(180deg)' }], { duration: 900, easing: 'ease-in-out' });
          await ctx.pause(950); marquer(n.frais, 'fait');
          await suivre(ctx, j, n.f2, n.payer, 500); marquerFlux(n.f2, 'fait');
          marquer(n.payer, 'attente'); j.attendre(true); apparaitre(cit, ctx.rapide);
        }
        if (k === 2) {
          j.attendre(false); marquer(n.payer, 'fait'); cit.classList.add('cache');
          await suivre(ctx, j, n.f3, n.instruire, 500); marquerFlux(n.f3, 'fait');
          marquer(n.instruire, 'attente'); j.attendre(true); apparaitre(ag, ctx.rapide);
        }
        if (k === 3) {
          j.attendre(false); marquer(n.instruire, 'fait'); ag.classList.add('cache');
          await suivre(ctx, j, n.f4, n.gw, 450); marquerFlux(n.f4, 'fait');
          apparaitre(cond, ctx.rapide);
          await ctx.pause(900);
          marquerFlux(n.oui, 'fait');
        }
        if (k === 4) {
          marquer(n.gw, 'fait');
          for (const [f, c] of [[n.oui, n.etablir], [n.f5, n.sms], [n.f6, n.fin]]) {
            await suivre(ctx, j, f, c, 450); marquerFlux(f, 'fait');
            if (c !== n.fin) { marquer(c, 'attente'); await ctx.pause(350); }
            marquer(c, 'fait');
          }
          apparaitre(journal, ctx.rapide);
        }
      },
    };
  },

  plus(svg) {
    // A. le temps
    const A = groupe(svg);
    texte(A, 120, 300, 'Le temps', { ancre: 'start', taille: 40, poids: 700 });
    const a0 = evenement(A, 160, 470, { r: 24 });
    const pay = tache(A, 250, 410, 220, 120, 'Payer\nles frais', { type: 'personne', taille: 26 });
    const ins = tache(A, 570, 410, 220, 120, 'Instruire', { type: 'personne', taille: 26 });
    const min = evenement(A, 360, 530, { r: 26, minuteur: true, label: '2 min sans paiement', dx: 120, dy: -18 });
    min.querySelector('text').setAttribute('text-anchor', 'start');
    const ann = tache(A, 250, 650, 220, 110, 'Annuler la\ndemande', { type: 'machine', taille: 26 });
    const finA = evenement(A, 620, 705, { r: 26, fin: true, label: 'Annulée' });
    const fa = [relier(A, a0, pay), relier(A, pay, ins), flux(A, [min.bord.bas, ann.bord.haut]), relier(A, ann, finA)];
    // B. les acteurs
    const B = groupe(svg, 1);
    texte(B, 1000, 300, 'Les acteurs', { ancre: 'start', taille: 40, poids: 700 });
    s('rect', { x: 1000, y: 330, width: 800, height: 300, class: 'forme', pathLength: 1 }, B);
    s('line', { x1: 1000, y1: 480, x2: 1800, y2: 480, class: 'trait', pathLength: 1 }, B);
    s('line', { x1: 1056, y1: 330, x2: 1056, y2: 630, class: 'trait', pathLength: 1 }, B);
    const lane = (y, l) => { const t = texte(B, 0, 0, l, { taille: 24, poids: 600 }); t.setAttribute('transform', `translate(1036 ${y}) rotate(-90)`); t.querySelector('tspan').setAttribute('x', 0); };
    lane(405, 'Citoyen'); lane(555, 'Mairie');
    const bd = tache(B, 1100, 360, 200, 90, 'Déposer', { type: 'personne', taille: 24 });
    const bi = tache(B, 1350, 510, 200, 90, 'Instruire', { type: 'personne', taille: 24 });
    const br = tache(B, 1590, 360, 180, 90, 'Recevoir', { type: 'personne', taille: 24 });
    flux(B, [bd.bord.bas, { x: bd.bord.bas.x, y: 555 }, bi.bord.gauche]);
    flux(B, [bi.bord.droite, { x: br.bord.bas.x, y: 555 }, br.bord.bas]);
    texte(B, 1400, 660, 'chaque passage de relais se voit', { cls: 'legende', taille: 24 });
    // C. les erreurs
    const C = groupe(svg, 2);
    texte(C, 1000, 730, 'Les erreurs', { ancre: 'start', taille: 40, poids: 700 });
    const ci = tache(C, 1000, 760, 260, 100, 'Interroger\nun registre', { type: 'machine', taille: 24 });
    ci.querySelector('text').setAttribute('x', 1110); ci.querySelectorAll('tspan').forEach((t) => t.setAttribute('x', 1110));
    const ce = evenement(C, 1228, 860, { r: 24, erreur: true });
    const cr = tache(C, 1420, 840, 300, 100, 'Prévenir et\nréessayer plus tard', { type: 'machine', taille: 24 });
    flux(C, [ce.bord.bas, { x: 1228, y: 920 }, { x: 1420, y: 920 }]);
    texte(C, 1290, 800, 'service indisponible', { ancre: 'start', cls: 'legende', taille: 22 });
    const j = jeton(svg);
    return {
      async jouer(k, ctx) {
        if (k === 0) {
          apparaitreEnOrdre(A, ctx.rapide, 90);
          await ctx.pause(1400);
          j.poser(a0.centre);
          await suivre(ctx, j, fa[0], pay, 500); marquerFlux(fa[0], 'fait'); marquer(pay, 'attente'); j.attendre(true);
          const aig = min.querySelector('.aiguille');
          if (!ctx.rapide) await aig.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(720deg)' }], { duration: 2200, easing: 'linear' }).finished.catch(() => {});
          if (!ctx.vivant()) return;
          j.attendre(false); marquer(pay, 'rouge'); marquer(min, 'rouge');
          await parcourir(ctx, j, [j.pos, min.centre], 250);
          await suivre(ctx, j, fa[2], ann, 500); marquerFlux(fa[2], 'rouge'); marquer(ann, 'rouge');
          await suivre(ctx, j, fa[3], finA, 450); marquerFlux(fa[3], 'rouge'); marquer(finA, 'rouge');
          return;
        }
        apparaitreEnOrdre(k === 1 ? B : C, ctx.rapide, 80);
      },
    };
  },

  'briques-intro'(svg) {
    const g = groupe(svg);
    const noms = ['bpmn-js', 'bpmn-server', 'Form.io', 'Keycloak', 'RabbitMQ', 'MongoDB'];
    const pieces = noms.map((nom, i) => {
      const p = s('g', {}, g);
      s('rect', { x: 120 + i * 280, y: 820, width: 260, height: 90, rx: 14, class: 'forme' }, p);
      texte(p, 250 + i * 280, 876, nom, { cls: 'code', taille: 28 });
      return p;
    });
    return {
      async jouer(n, ctx) {
        if (n !== 0) return;
        pieces.forEach((p, i) => {
          if (ctx.rapide) return;
          p.animate([{ transform: `translate(${400 + i * 60}px, 0)`, opacity: 0 }, { transform: 'translate(0,0)', opacity: 1 }],
            { duration: 700, delay: 600 + i * 180, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'backwards' });
        });
      },
    };
  },

  assemblage(svg) {
    const D = groupe(svg);
    const Y = 565;
    s('rect', { x: 500, y: 455, width: 980, height: 220, class: 'trait', 'stroke-dasharray': '10 8', style: 'stroke:var(--pale)' }, D);
    const a = evenement(D, 560, Y, { r: 26 });
    const pay = tache(D, 630, Y - 45, 170, 90, 'Payer', { type: 'personne' });
    const ins = tache(D, 850, Y - 45, 170, 90, 'Instruire', { type: 'personne' });
    const gw = passerelle(D, 1100, Y, null, { d: 38 });
    const sms = tache(D, 1180, Y - 45, 170, 90, 'SMS', { type: 'machine' });
    const fin = evenement(D, 1420, Y, { r: 26, fin: true });
    const fl = [relier(D, a, pay), relier(D, pay, ins), relier(D, ins, gw), relier(D, gw, sms), relier(D, sms, fin)];
    const brique = (etape, x, y, nom, role, vers) => {
      const b = groupe(svg, etape);
      s('rect', { x, y, width: 400, height: 112, class: 'forme', 'stroke-width': 3, pathLength: 1 }, b);
      texte(b, x + 24, y + 48, nom, { ancre: 'start', cls: 'code', taille: 30, poids: 600 });
      texte(b, x + 24, y + 88, role, { ancre: 'start', cls: 'legende', taille: 25 });
      const depart = { x: x + 200, y: vers.y < y ? y : y + 112 };
      const l = s('polyline', { points: `${depart.x},${depart.y} ${depart.x},${(depart.y + vers.y) / 2} ${vers.x},${(depart.y + vers.y) / 2} ${vers.x},${vers.y}`, class: 'trait', 'stroke-width': 2, style: 'stroke:var(--gris)', pathLength: 1 }, b);
      s('circle', { cx: vers.x, cy: vers.y, r: 6, style: 'fill:var(--encre)' }, b);
      return b;
    };
    brique(0, 120, 270, 'bpmn-js', 'dessiner le schéma', { x: 500, y: 455 });
    brique(1, 1400, 270, 'bpmn-server', 'faire avancer le jeton', { x: 1300, y: 455 });
    brique(2, 120, 770, 'Form.io', 'les formulaires', { x: 715, y: Y + 45 });
    brique(3, 760, 270, 'Keycloak', 'qui a le droit de faire quoi', { x: 874, y: Y - 30 });
    brique(4, 1400, 770, 'RabbitMQ · Kafka', 'les messages entre services', { x: 1265, y: Y + 45 });
    const base = groupe(svg, 5);
    s('ellipse', { cx: 960, cy: 700, rx: 40, ry: 10, class: 'forme', 'stroke-width': 2.5 }, base);
    s('path', { d: 'M 920 700 L 920 740 A 40 10 0 0 0 1000 740 L 1000 700', class: 'forme', 'stroke-width': 2.5, pathLength: 1 }, base);
    brique(5, 760, 770, 'MongoDB · PostgreSQL', 'la mémoire des dossiers', { x: 960, y: 750 });
    const j = jeton(svg);
    return {
      async jouer(k, ctx) {
        if (k === 0) { apparaitreEnOrdre(D, ctx.rapide, 60); return; }
        if (k === 1) {
          j.poser(a.centre);
          for (const [f, c] of [[fl[0], pay], [fl[1], ins], [fl[2], gw], [fl[3], sms], [fl[4], fin]]) { await suivre(ctx, j, f, c, 380); marquerFlux(f, 'fait'); marquer(c, 'fait'); }
          marquer(a, 'fait');
        }
      },
    };
  },

  change(svg) {
    const g = groupe(svg);
    texte(g, 120, 330, '« Où en est mon dossier ? »', { ancre: 'start', taille: 46, poids: 700 });
    const Y = 520;
    const a = evenement(g, 150, Y, { r: 24 });
    const pay = tache(g, 210, Y - 45, 170, 90, 'Payer', { type: 'personne', taille: 22 });
    const ins = tache(g, 430, Y - 45, 170, 90, 'Instruire', { type: 'personne', taille: 22 });
    const eta = tache(g, 650, Y - 45, 170, 90, 'Établir', { type: 'machine', taille: 22 });
    const fin = evenement(g, 880, Y, { r: 24, fin: true });
    const fl = [relier(g, a, pay), relier(g, pay, ins), relier(g, ins, eta), relier(g, eta, fin)];
    const rep = groupe(svg);
    texte(rep, 120, 660, 'Instruction en cours depuis 10:42', { ancre: 'start', cls: 'code', taille: 28 });
    texte(rep, 120, 700, 'Service de l\'état civil', { ancre: 'start', cls: 'legende', taille: 26 });
    const j = jeton(svg);
    return {
      async jouer(k, ctx) {
        if (k !== 0) return;
        apparaitreEnOrdre(g, ctx.rapide, 80);
        await ctx.pause(1100);
        j.poser(a.centre);
        for (const [f, c] of [[fl[0], pay], [fl[1], ins]]) { await suivre(ctx, j, f, c, 450); marquerFlux(f, 'fait'); marquer(c, c === ins ? 'attente' : 'fait'); }
        marquer(a, 'fait'); j.attendre(true);
        apparaitre(rep, ctx.rapide);
      },
    };
  },

  demo(svg) {
    const g = groupe(svg);
    const Y = 640;
    const a = evenement(g, 150, Y, { r: 26 });
    const etapes = ['1. Déposer\nune demande', '2. Payer, instruire,\nrecevoir le SMS', '3. Ajouter une étape\nau schéma', '4. Le dossier suivant\npasse par elle'];
    const t = etapes.map((l, i) => tache(g, 230 + i * 380, Y - 65, 330, 130, l, { taille: 28 }));
    const fin = evenement(g, 1770, Y, { r: 26, fin: true });
    relier(g, a, t[0]); t.slice(0, -1).forEach((x, i) => relier(g, x, t[i + 1])); relier(g, t[3], fin);
    return {
      async jouer(k, ctx) {
        if (k !== 0) return;
        apparaitreEnOrdre(g, ctx.rapide, 110);
        await ctx.pause(1500);
        marquer(t[2], 'attente');
      },
    };
  },

  ia(svg) {
    const g = groupe(svg);
    const Y = 470;
    const a = evenement(g, 160, Y, { r: 26 });
    const dep = tache(g, 240, Y - 60, 250, 120, 'Déposer\nla pièce', { type: 'personne', taille: 26 });
    const ia = tache(g, 580, Y - 60, 280, 120, 'Pré-vérifier\nla pièce', { type: 'machine', taille: 26 });
    s('rect', { x: 800, y: Y - 82, width: 70, height: 40, class: 'forme', style: 'fill:var(--encre)' }, ia);
    texte(ia, 835, Y - 53, 'IA', { cls: 'code', taille: 24, couleur: '#fff', poids: 600 });
    const f0 = relier(g, a, dep), f1 = relier(g, dep, ia);
    const g1 = groupe(svg, 1);
    const val = tache(g1, 950, Y - 60, 280, 120, "Valider\n(l'agent décide)", { type: 'personne', taille: 26 });
    const fin = evenement(g1, 1330, Y, { r: 26, fin: true });
    const f2 = relier(g1, ia, val), f3 = relier(g1, val, fin);
    const g2 = groupe(svg, 2);
    s('rect', { x: 950, y: 610, width: 850, height: 150, class: 'forme', 'stroke-width': 2.5, pathLength: 1 }, g2);
    ['10:14  IA : pièce lisible, acte de naissance probable', '10:21  Agent : pièce validée'].forEach((l, i) => texte(g2, 976, 668 + i * 46, l, { ancre: 'start', cls: 'code', taille: 25 }));
    texte(g2, 950, 800, 'Le processus garde la trace de la proposition et de la décision.', { ancre: 'start', cls: 'legende', taille: 26 });
    const g3 = groupe(svg, 3);
    texte(g3, 120, 880, "L'IA peut aussi proposer un premier schéma, que le métier corrige.", { ancre: 'start', taille: 36, poids: 600 });
    const j = jeton(svg);
    return {
      async jouer(k, ctx) {
        if (k === 0) {
          apparaitreEnOrdre(g, ctx.rapide, 100); await ctx.pause(1200);
          j.poser(a.centre);
          await suivre(ctx, j, f0, dep, 450); marquerFlux(f0, 'fait'); marquer(dep, 'fait');
          await suivre(ctx, j, f1, ia, 450); marquerFlux(f1, 'fait'); marquer(ia, 'attente');
          return;
        }
        if (k === 1) {
          apparaitreEnOrdre(g1, ctx.rapide, 120); await ctx.pause(700);
          marquer(ia, 'fait');
          await suivre(ctx, j, f2, val, 450); marquerFlux(f2, 'fait'); marquer(val, 'attente'); j.attendre(true);
          return;
        }
        if (k === 2) { apparaitre(g2, ctx.rapide); return; }
        apparaitre(g3, ctx.rapide);
      },
    };
  },

  fin(svg) {
    const g = groupe(svg);
    const Y = 560;
    const a = evenement(g, 150, Y, { r: 26 });
    const b = tache(g, 230, Y - 50, 300, 100, 'Dessiner', { type: 'personne', taille: 28 });
    const c = tache(g, 610, Y - 50, 300, 100, 'Exécuter', { type: 'machine', taille: 28 });
    const d = evenement(g, 1000, Y, { r: 26, fin: true });
    const fl = [relier(g, a, b), relier(g, b, c), relier(g, c, d)];
    const j = jeton(svg);
    return {
      async jouer(k, ctx) {
        if (k !== 0) return;
        apparaitreEnOrdre(g, ctx.rapide, 100);
        await ctx.pause(900);
        j.poser(a.centre);
        for (const [f, n] of [[fl[0], b], [fl[1], c], [fl[2], d]]) { await suivre(ctx, j, f, n, 500); marquerFlux(f, 'fait'); marquer(n, 'fait'); }
        marquer(a, 'fait'); j.attendre(true);
      },
    };
  },
};
// nombre d'étapes animées par construction (au-delà des data-etape HTML)
const ETAPES = { quotidien: 1, nullepart: 1, deuxlecteurs: 1, symboles: 1, phrase: 2, jeton: 4, plus: 2, assemblage: 6, ia: 3 };

// ------------------------------------------------------------------------------ navigation
// version 20 minutes par défaut : les diapositives data-longue ne s'affichent qu'avec ?longue
const diapos = [...document.querySelectorAll('.diapo')].filter((d) => PARAMS.has('longue') || !d.hasAttribute('data-longue'));
const scene = document.getElementById('scene');
let courante = 0, etape = 0, scenes = [];

function maxEtape(d) {
  let m = 0;
  d.querySelectorAll('[data-etape]').forEach((e) => { if (!e.closest('aside')) m = Math.max(m, +e.dataset.etape); });
  d.querySelectorAll('svg[data-construire]').forEach((sv) => { m = Math.max(m, ETAPES[sv.dataset.construire] || 0); });
  return m;
}

let chaine = Promise.resolve();
function montrer(i, cible = 0, rapide = false) {
  generation++;
  diapos.forEach((d, k) => d.classList.toggle('active', k === i));
  courante = i; etape = cible;
  const d = diapos[i];
  scenes = [...d.querySelectorAll('svg[data-construire]')].map((sv) => { sv.replaceChildren(); return CONSTRUIRE[sv.dataset.construire](sv); });
  d.querySelectorAll('[data-etape]').forEach((e) => { if (!e.closest('aside') && +e.dataset.etape > 0) e.classList.add('cache'); });
  chaine = Promise.resolve();
  enchainer(0, rapide || cible > 0);
  for (let k = 1; k <= cible; k++) enchainer(k, true);
  majFrise(); diffuser();
  history.replaceState(null, '', `#${i + 1}`);
}
// les étapes se jouent l'une après l'autre, même si l'on appuie vite
function enchainer(k, rapide) {
  const gen = generation;
  chaine = chaine.then(() => (gen === generation ? jouerEtape(k, rapide) : null)).catch((e) => console.error(e));
}

async function jouerEtape(k, rapide) {
  const d = diapos[courante];
  d.querySelectorAll(`[data-etape="${k}"]`).forEach((e) => {
    if (e.closest('aside')) return;
    if (k > 0) apparaitre(e, rapide);
  });
  const ctx = contexte(rapide);
  await Promise.all(scenes.map((sc) => sc.jouer(k, ctx)));
}

function suivant() {
  if (videoVisible()) return;
  if (etape < maxEtape(diapos[courante])) { etape++; enchainer(etape, false); diffuser(); return; }
  if (courante < diapos.length - 1) montrer(courante + 1);
}
function precedent() {
  if (videoVisible()) return;
  if (courante > 0) { const p = courante - 1; montrer(p, maxEtape(diapos[p]), true); }
}

// ------------------------------------------------------------------------- frise d'avancement
const frise = document.getElementById('frise');
function construireFrise() {
  const sv = s('svg', { viewBox: '0 0 1680 40', preserveAspectRatio: 'none' }, frise);
  s('line', { x1: 0, y1: 12, x2: 1680, y2: 12, class: 'trait', 'stroke-width': 1.5, style: 'stroke:#c5cacd' }, sv);
  const premieres = SECTIONS.map((_, k) => diapos.findIndex((d) => +d.dataset.section === k));
  premieres.forEach((idx, k) => {
    const x = (idx / (diapos.length - 1)) * 1680;
    const g = s('g', { 'data-sec': k }, sv);
    s('rect', { x: x - 4, y: 6, width: 8, height: 12, style: 'fill:#c5cacd' }, g);
    texte(g, x + 10, 36, SECTIONS[k], { ancre: 'start', cls: '' });
  });
  const j = s('circle', { cx: 0, cy: 12, r: 8, class: 'jeton', 'stroke-width': 2.5, style: 'transition: cx 0.6s cubic-bezier(.3,.7,.2,1)' }, sv);
  frise.jeton = j; frise.sv = sv;
}
function majFrise() {
  frise.style.display = courante === 0 || diapos[courante].id === 'fin' ? 'none' : '';
  frise.jeton.setAttribute('cx', (courante / (diapos.length - 1)) * 1680);
  const sec = +diapos[courante].dataset.section;
  frise.sv.querySelectorAll('[data-sec]').forEach((g) => g.classList.toggle('actuel', +g.dataset.sec === sec));
}

// ------------------------------------------------------------------------ échelle et clavier
function ajuster() {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  scene.style.transform = `scale(${k}) translate(-50%, -50%)`;
}

const video = document.getElementById('video-secours');
const videoVisible = () => video.classList.contains('visible');
function basculerVideo() {
  if (videoVisible()) { video.pause(); video.classList.remove('visible'); }
  else { video.currentTime = 0; video.classList.add('visible'); video.play().catch(() => {}); }
}

document.addEventListener('keydown', (e) => {
  if (document.body.classList.contains('presentateur')) return;
  const k = e.key;
  if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(k)) { e.preventDefault(); suivant(); }
  else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); precedent(); }
  else if (k === 'Home') montrer(0);
  else if (k === 'End') montrer(diapos.length - 1);
  else if (k === 'f' || k === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
  else if (k === 'p' || k === 'P') window.open(location.pathname + '?presentateur' + (PARAMS.has('longue') ? '&longue' : '') + location.hash, 'presentateur', 'width=1200,height=800');
  else if (k === 'd' || k === 'D') window.open(ADRESSE_DEMO, 'guichet');
  else if (k === 'v' || k === 'V') basculerVideo();
  else if (k === 'Escape' && videoVisible()) basculerVideo();
  else if (k === 'h' || k === 'H') document.getElementById('aide').classList.toggle('visible');
});
scene.addEventListener('click', (e) => { if (e.target.closest('video')) return; suivant(); });

// ------------------------------------------------------------------------ vue présentateur
const canal = new BroadcastChannel('ep28-bpmn');
function diffuser() { canal.postMessage({ type: 'etat', i: courante, etape }); }

function vuePresentateur() {
  document.body.classList.add('presentateur');
  const notes = document.getElementById('vp-notes');
  const suivante = document.getElementById('vp-suivante');
  let debut = null;
  const afficher = ({ i, etape: e }) => {
    const d = diapos[i];
    const items = [...d.querySelectorAll('aside.notes li')].map((li) =>
      `<li class="${(+li.dataset.etape || 0) === e ? 'ici' : ''}">${li.innerHTML}</li>`).join('');
    notes.innerHTML = `<h2>${i + 1}. ${d.dataset.titre}</h2><div class="vp-etape">étape ${e} / ${maxEtape(d)} · diapositive ${i + 1} / ${diapos.length}</div><ul>${items}</ul>`;
    suivante.textContent = i + 1 < diapos.length ? `Ensuite : ${diapos[i + 1].dataset.titre}` : 'Dernière diapositive';
  };
  canal.onmessage = (m) => { if (m.data.type === 'etat') afficher(m.data); };
  canal.postMessage({ type: 'demande' });
  const i0 = Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1);
  afficher({ i: i0, etape: 0 });
  const envoyer = (cmd) => canal.postMessage({ type: 'commande', cmd });
  document.getElementById('vp-suiv').onclick = () => envoyer('suivant');
  document.getElementById('vp-prec').onclick = () => envoyer('precedent');
  document.getElementById('vp-demarrer').onclick = () => { debut = Date.now(); };
  document.addEventListener('keydown', (e) => {
    if (['ArrowRight', ' ', 'PageDown'].includes(e.key)) { e.preventDefault(); envoyer('suivant'); }
    if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); envoyer('precedent'); }
    if (e.key === 'v' || e.key === 'V') envoyer('video');
  });
  setInterval(() => {
    const h = new Date();
    document.getElementById('vp-horloge').textContent = h.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    if (debut) {
      const sec = Math.floor((Date.now() - debut) / 1000);
      document.getElementById('vp-ecoule').textContent = `écoulé : ${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    }
  }, 500);
}

// QR code du dépôt (outils/qr.mjs) : absent, la zone reste vide
const zoneQr = document.getElementById('qr');
if (window.QR) zoneQr.innerHTML = `<div style="border:3px solid var(--encre);padding:14px;background:#fff">${window.QR.svg}</div><div class="mono" style="font-size:20px;margin-top:12px;word-break:break-all">${window.QR.adresse.replace(/^https?:\/\//, '')}</div>`;

if (PARAMS.has('presentateur')) {
  vuePresentateur();
} else {
  canal.onmessage = (m) => {
    if (m.data.type === 'commande') {
      if (m.data.cmd === 'suivant') suivant();
      if (m.data.cmd === 'precedent') precedent();
      if (m.data.cmd === 'video') basculerVideo();
    }
    if (m.data.type === 'demande') diffuser();
  };
  construireFrise();
  ajuster();
  addEventListener('resize', ajuster);
  const depart = Math.min(diapos.length, Math.max(1, parseInt(location.hash.slice(1), 10) || 1)) - 1;
  document.fonts.ready.then(() => montrer(depart));
}
