// Génère le QR code de la dernière diapositive : node outils/qr.mjs https://adresse-du-depot
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';

const adresse = process.argv[2];
if (!adresse) { console.error('Usage : node outils/qr.mjs <adresse du dépôt>'); process.exit(1); }
const svg = await QRCode.toString(adresse, { type: 'svg', errorCorrectionLevel: 'Q', margin: 1, color: { dark: '#101418', light: '#ffffff' } });
const sortie = path.join(import.meta.dirname, '..', 'qr.js');
fs.writeFileSync(sortie, `window.QR = ${JSON.stringify({ adresse, svg })};\n`);
console.log(`QR code écrit dans ${sortie} pour ${adresse}`);
