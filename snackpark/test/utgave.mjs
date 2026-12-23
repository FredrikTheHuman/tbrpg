// Kjøres før noe nytt legges ut: node snackpark/test/utgave.mjs
// Øker VERSION i js/net.js og skriver det samme tallet og lista over filer i index.html, så alle henter alt på nytt.
// Med «samme» beholdes tallet, og bare lista friskes opp (når en fil i js/ er ny eller borte).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)), netFile = root + 'js/net.js', htmlFile = root + 'index.html';
const net = fs.readFileSync(netFile, 'utf8'), html = fs.readFileSync(htmlFile, 'utf8');
const VERSION = /(export const VERSION = )(\d+)/;
const nr = Number(VERSION.exec(net)[2]) + (process.argv[2] === 'samme' ? 0 : 1);
const files = (dir) => fs.readdirSync(root + dir, { withFileTypes: true }).sort((a, b) => a.isDirectory() - b.isDirectory() || (a.name < b.name ? -1 : 1))
  .flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : f.name.endsWith('.js') ? [`./${dir}/${f.name}`] : []));
const map = files('js').filter((f) => f !== './js/boot.js' && f !== './js/main.js').map((f) => `  "${f}": "${f}?v=${nr}"`).join(',\n');
// Alt hentes samtidig. Ellers må nettleseren lese én fil for å vite om den neste, og det tar tid på et tregt nett.
const preload = files('js').filter((f) => f !== './js/boot.js').map((f) => `<link rel="modulepreload" href="${f.slice(2)}">\n`).join('');

fs.writeFileSync(netFile, net.replace(VERSION, `$1${nr}`));
fs.writeFileSync(htmlFile, html.replace(/(<script type="importmap">\n)[^]*?(<\/script>)/, `$1{ "imports": {\n${map}\n} }\n$2`)
  .replace(/(?:<link rel="modulepreload"[^\n]*\n)+/, preload)
  .replace(/((?:href|src)="(?:js|css)\/[^"?]+)(?:\?v=\d+)?"/g, `$1?v=${nr}"`));
console.log(`utgave ${nr}`);
