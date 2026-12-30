// The Encounter Roller page. The house style shared by Duckweed's D&D Tools: aeldara.css, aeldara.js and fonts/ are copies of Dungeon-Maker's
// originals. With a Dungeon-Maker folder beside this one, check the copies have not drifted from them; without one,
// check only that the copies are here and the page uses them.
//   node tests/style.test.js
const fs = require('fs');
const path = require('path');
const here = path.join(__dirname, '..');
const original = path.join(here, '..', 'Dungeon-Maker');
let failures = 0;
const fail = (msg) => { failures++; console.log('  FAIL ' + msg); };

const files = ['aeldara.css', 'aeldara.js', ...fs.readdirSync(path.join(here, 'fonts')).map((f) => 'fonts/' + f)];
for (const f of ['aeldara.css', 'aeldara.js', 'fonts/CrimsonPro-latin.woff2', 'fonts/IMFellEnglishSC-latin.woff2']) {
  if (!fs.existsSync(path.join(here, f))) fail(`${f} is missing`);
}
if (fs.existsSync(path.join(original, 'aeldara.css'))) {
  for (const f of files) {
    const theirs = path.join(original, f);
    if (!fs.existsSync(theirs)) fail(`${f} is not in Dungeon-Maker`);
    else if (!fs.readFileSync(theirs).equals(fs.readFileSync(path.join(here, f)))) fail(`${f} has drifted from Dungeon-Maker's: copy it again`);
  }
} else {
  console.log('  (no Dungeon-Maker folder beside this one: the copies are not compared)');
}

const html = fs.readFileSync(path.join(here, 'src', 'index.template.html'), 'utf8');
const head = html.slice(0, html.indexOf('</head>'));
if (!head.includes('/*AELDARA_CSS*/') || !head.includes('/*AELDARA_JS*/')) fail('the page should inline aeldara.css and aeldara.js in the <head> (tools/build.py fills them in)');
const dist = fs.readFileSync(path.join(here, 'dist', 'index.html'), 'utf8');
if (!dist.includes(fs.readFileSync(path.join(here, 'aeldara.js'), 'utf8'))) fail('dist/index.html is out of date: run python tools/build.py');
if (!/<a data-tool="roller"[^>]*aria-current="page">Encounter Roller<\/a>/.test(html)) fail('the top bar should mark the Encounter Roller as the page you are on');
if (/Duckweed.s Encounter Roller|Coville Region/.test(html)) fail('the tool is named without "Duckweed\'s", and not after one region');
const own = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).filter((c) => !c.includes('/*AELDARA_CSS*/')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
if (!own.includes('@media print { .share-toast { display: none; } }')) fail('the "Link has been copied" card should not print');
const colors = own.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g) || [];
if (colors.length) fail(`index.html writes colors of its own (use aeldara.css's custom properties): ${colors}`);
if (/border-radius:\s*(?!0)/.test(own) || /box-shadow/.test(own) || /text-transform:\s*uppercase/.test(own)) fail('rules of the house: square corners, no shadows, no all caps');

console.log(failures ? `${failures} FAILURE(S)` : 'style: all checks passed');
process.exit(failures ? 1 : 0);
