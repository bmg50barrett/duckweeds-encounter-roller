#!/usr/bin/env node
/*
 * Roll an encounter from the command line, with no page. Uses dist/encounters.js (run python tools/build.py first).
 *
 *   node tools/roll.js --levels 3,3,3,3 --difficulty moderate --area treacherous --zone dwarves
 *   node tools/roll.js --area certain --zone bandits --gang redpike --seed 12345 --json
 *   node tools/roll.js C1.3-3-3-3.4100..f.abc123.r          replay a seed code from the page
 *
 * Options: --levels, --difficulty (low|moderate|high), --area (wilderness|dangerous|treacherous|certain), --zone,
 * --gang, --hex, --books (comma-separated keys), --seed (number or any text), --ops (r h e t), --table (coville, crypt,
 * underdark, hideout, temple, lair, vault, wilds), --env (forest, swamp, underdark, ...; several joined by +, like forest+hill), --types (comma-separated creature types, like undead,ooze), --json for the full result.
 */
'use strict';
const E = require('../dist/encounters.js');

function parse(argv) {
  const o = {}; let json = false, code = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') { json = true; continue; }
    if (a === '--help' || a === '-h') { o.help = true; continue; }
    if (!a.startsWith('--')) { code = a; continue; }
    const k = a.slice(2), v = argv[++i];
    if (v === undefined) throw new Error(`--${k} needs a value.`);
    if (k === 'levels') o.levels = v.split(',').map(Number);
    else if (k === 'books') o.books = v.split(',');
    else if (k === 'types') o.types = v.split(',');
    else if (k === 'seed') o.seed = /^\d+$/.test(v) ? Number(v) : v;
    else if (['difficulty', 'area', 'zone', 'gang', 'hex', 'ops', 'table', 'env'].includes(k)) o[k] = v;
    else throw new Error(`Unknown option --${k}.`);
  }
  return { o, json, code };
}

function text(r) {
  const L = [`Seed code: ${r.code}`, `Check: d6 ${r.check.roll} (needs ${r.check.needs}+ in ${r.settings.area} areas): ${r.check.hit ? 'encounter' : 'no encounter'}`];
  if (!r.check.hit) return L.join('\n');
  L.push(`What is it: 2d6 ${r.type.roll}, ${r.type.name}. ${r.type.text}`);
  if (r.loot) L.push(`Loot: 2d6 ${r.loot.roll}, ${r.loot.name}. ${r.loot.text}`, `  ${r.loot.use}`);
  const e = r.encounter;
  if (e) {
    if (e.label) L.push(e.label);
    if (e.theme) L.push(`${e.theme.name}: ${e.theme.text}`);
    for (const g of e.groups) L.push(`  ${g.count}x ${g.monster.name} (CR ${g.monster.cr}, ${g.monster.source}) ${g.xp} XP`);
    L.push(`${e.ok ? '' : 'No legal encounter. '}${e.total} XP, ${e.difficulty} (window ${e.window.floor} to ${e.window.ceil})`);
  }
  if (r.spot) L.push(`Who spots who: d4 ${r.spot.roll}, ${r.spot.name}. ${r.spot.effect}`);
  return L.join('\n');
}

try {
  const { o, json, code } = parse(process.argv.slice(2));
  if (o.help) { console.log(require('fs').readFileSync(__filename, 'utf8').split('*/')[0]); process.exit(0); }
  const r = E.roll(code || o);
  console.log(json ? JSON.stringify(r, null, 2) : text(r));
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
