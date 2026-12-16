#!/usr/bin/env node
// Draft habitats for catalog creatures that have none, from similar creatures that do (a review aid; it changes nothing).
//   node tools/match_habitats.js [out.json] [out.csv]
// Tiers, best first:
//   name     the untagged name contains the whole name of a tagged creature of the same type ("Air Elemental Myrmidon"
//            <- "Air Elemental"), longest such name wins
//   word     tagged creatures of the same type share the untagged name's main word ("Deathlock Wight" <- "Wight"), and
//            agree: at most 5 of them, or a habitat at least 3 in 4 of them have
//   subtype  the habitats most tagged creatures of the same type and subtype share (devils -> planar)
// Writes { "<name>": { "h": [...], "tier": ..., "from": ... } } and a CSV sheet for review.
const fs = require("fs");
const path = require("path");
const cat = require(path.join(__dirname, "..", "data", "catalog.json"));
const out = process.argv[2] || "habitat-draft.json", csv = process.argv[3] || "habitat-draft.csv";
const tagged = cat.filter(m => m.h && m.h.length), untagged = cat.filter(m => !(m.h && m.h.length));
const norm = s => s.toLowerCase().replace(/\(.*?\)/g, " ").replace(/[^a-z' -]/g, " ").replace(/\s+/g, " ").trim();
const words = s => norm(s).split(" ").filter(w => w.length > 2 && !/^(the|of|and|young|adult|ancient|elder|greater|lesser|giant|variant|summoner)$/.test(w));
const has = (hay, needle) => (" " + hay + " ").includes(" " + needle + " ");
const bySub = new Map();
for (const m of tagged) { const k = m.t + "|" + (m.st || ""); if (!bySub.has(k)) bySub.set(k, []); bySub.get(k).push(m); }
const result = {}, rows = [["name", "source", "type", "subtype", "cr", "tier", "matched from", "habitats", "link"]];
const counts = { name: 0, word: 0, subtype: 0, none: 0 };
for (const m of untagged) {
  const n = norm(m.n);
  let hit = null;
  // name: longest tagged name inside this one (same type first)
  const inside = tagged.filter(t => t.t === m.t && norm(t.n) !== n && has(n, norm(t.n)) && norm(t.n).length > 3);
  if (inside.length) {
    const best = inside.sort((a, b) => norm(b.n).length - norm(a.n).length)[0];
    hit = { tier: "name", from: best.n, h: best.h };
  }
  // word: same type, sharing the last main word (the noun: "Wight", "Dragon", "Golem"), then any main word
  if (!hit) {
    const ws = words(m.n);
    for (const w of [...ws.slice(-1), ...ws.slice(0, -1)]) {
      const c = tagged.filter(t => t.t === m.t && words(t.n).includes(w));
      if (c.length) {
        const tally = {}; c.forEach(t => t.h.forEach(h => tally[h] = (tally[h] || 0) + 1));
        const strong = Object.keys(tally).filter(k => tally[k] >= c.length * 0.75);
        const h = strong.length ? strong : c.length <= 5 ? Object.keys(tally).filter(k => tally[k] >= c.length / 2) : [];
        if (!h.length) continue;
        hit = { tier: "word", from: c.slice(0, 3).map(t => t.n).join("; ") + (c.length > 3 ? ` (+${c.length - 3})` : ""), h };
        break;
      }
    }
  }
  // subtype: habitats at least half the tagged creatures of that type and subtype share
  if (!hit && m.st) {
    const c = bySub.get(m.t + "|" + m.st) || [];
    if (c.length >= 3) {
      const tally = {}; c.forEach(t => t.h.forEach(h => tally[h] = (tally[h] || 0) + 1));
      const h = Object.keys(tally).filter(k => tally[k] >= c.length / 2);
      if (h.length) hit = { tier: "subtype", from: `${c.length} tagged ${m.t} (${m.st})`, h };
    }
  }
  counts[hit ? hit.tier : "none"]++;
  if (hit) result[m.n] = { h: hit.h.slice().sort(), tier: hit.tier, from: hit.from };
  rows.push([m.n, m.b, m.t, m.st || "", m.cr, hit ? hit.tier : "", hit ? hit.from : "", hit ? hit.h.join(" ") : "", m.u ? "https://www.dndbeyond.com/monsters/" + m.u : ""]);
}
fs.writeFileSync(out, JSON.stringify(result, null, 1) + "\n");
fs.writeFileSync(csv, rows.map(r => r.map(v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(",")).join("\n") + "\n");
console.log(`${untagged.length} untagged: ${counts.name} by name, ${counts.word} by shared word, ${counts.subtype} by subtype, ${counts.none} left`);
