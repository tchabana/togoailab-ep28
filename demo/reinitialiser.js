// Remet la démo à zéro : schéma d'origine, aucun dossier, aucun SMS.
import fs from 'node:fs';
import path from 'node:path';

const ICI = import.meta.dirname;
fs.copyFileSync(path.join(ICI, 'modeles', 'ExtraitNaissance.origine.bpmn'), path.join(ICI, 'processes', 'ExtraitNaissance.bpmn'));
fs.rmSync(path.join(ICI, 'processes', 'ExtraitNaissance.svg'), { force: true });
fs.rmSync(path.join(ICI, 'data'), { recursive: true, force: true });
console.log('Démo remise à zéro : schéma d\'origine, aucun dossier.');
