// Headless roll test: Encounters.roll must give the same result as the page for the same seed code.
// tests/pinned-seeds.json holds seed codes the page rolled (some with rebuilds, harder/easier and rerolled 2d6),
// with what the page showed. Also checks the options of Encounters.roll and the dist/encounters.js bundle.
// Usage: node tests/roll.test.js   (after python tools/build.py)
const assert = require("assert");
const E = require("../dist/encounters.js");
let bad = 0;
// pinned-table-seeds.json: codes with a dungeon table and creature-type filters, also rolled by the page
const pins = [...require("./pinned-seeds.json"), ...require("./pinned-table-seeds.json")];
for (const p of pins) {
  const r = E.roll(p.code);
  const got = r.check.hit
    ? { code: r.code, check: r.check.roll, typeRoll: r.type.roll, summary: r.summary, spotRoll: r.spot ? r.spot.roll : null }
    : { code: r.code, check: r.check.roll, hit: false };
  try { assert.deepStrictEqual(got, p); } catch (e) { bad++; console.error("Mismatch for", p.code, "\n  page:", JSON.stringify(p), "\n  roll:", JSON.stringify(got)); }
}
console.log(`${pins.length - bad} of ${pins.length} pinned seed codes replay as the page rolled them.`);

const check = (name, fn) => { try { fn(); } catch (e) { bad++; console.error("FAILED:", name, "-", e.message); } };
check("options build a code that replays the same roll", () => {
  const a = E.roll({ levels: [5, 5, 5], difficulty: "high", area: "treacherous", zone: "bandits", gang: "redpike", hex: "k9", seed: 99, ops: "r" });
  assert.strictEqual(a.code, "C1.5-5-5.4221.K9.f.2r.r");
  assert.deepStrictEqual(E.roll(a.code), a);
});
check("certain area always hits", () => { for (let s = 0; s < 200; s++) assert(E.roll({ area: "certain", seed: s }).check.hit); });
check("text seeds are hashed and repeatable", () => {
  const a = E.roll({ area: "certain", seed: "482910337:room-5" });
  assert.strictEqual(a.seed, E.hashSeed("482910337:room-5"));
  assert.deepStrictEqual(E.roll({ area: "certain", seed: "482910337:room-5" }), a);
});
check("books option is used for the roll only", () => {
  const before = E.getBooks();
  const a = E.roll({ area: "certain", books: ["MM 2024"], seed: 7 });
  assert.deepStrictEqual(a.settings.books, ["MM 2024"]);
  assert.deepStrictEqual(E.getBooks(), before);
});
check("bad options say what is wrong", () => {
  assert.throws(() => E.roll({ levels: [0] }), /levels/);
  assert.throws(() => E.roll({ difficulty: "deadly" }), /difficulty/);
  assert.throws(() => E.roll({ zone: "moon" }), /zone/);
  assert.throws(() => E.roll({ ops: "x" }), /ops/);
  assert.throws(() => E.roll("nonsense"), /seed/);
});
check("every table rolls, and its name is in the code", () => {
  for (const t of E.TABLE_KEYS) {
    const r = E.roll({ area: "certain", table: t, seed: 5, levels: [5, 5, 5, 5] });
    assert.strictEqual(r.settings.table, t);
    assert.strictEqual(E.decodeSeed(r.code).s.t, t);
    assert(r.type && r.type.name);
    if (t !== "coville") assert.strictEqual(r.loot, null, "dungeon tables have no loot");
  }
});
check("a creature-type filter keeps to those types", () => {
  for (let s = 0; s < 150; s++) {
    const r = E.roll({ area: "certain", types: ["undead", "ooze"], table: s % 2 ? "crypt" : "coville", seed: s, levels: [4, 4, 4, 4] });
    if (r.encounter) for (const g of r.encounter.groups) assert(["undead", "ooze"].includes(g.monster.type), `${g.monster.name} is ${g.monster.type}`);
  }
  assert.throws(() => E.roll({ types: ["dinosaur"] }), /creature type/);
  assert.throws(() => E.roll({ table: "moon" }), /table/);
});
check("an environment keeps filtered creatures to that habitat, and is in the code", () => {
  const habitat = new Map(E.catalog.map(m => [m.name, m.hab]));
  for (let s = 0; s < 120; s++) {
    const r = E.roll({ area: "certain", table: "wilds", env: "swamp", seed: s, levels: [4, 4, 4, 4] });
    assert.strictEqual(E.decodeSeed(r.code).s.e, "swamp");
    assert.deepStrictEqual(E.roll(r.code), r);
    const named = ["Bandits", "Soldiers", "Cultists", "Hunters", "Mercenaries"]; // the People rosters are named lists, not filters
    if (r.encounter && r.encounter.theme && !named.includes(r.encounter.theme.name))
      for (const g of r.encounter.groups) { const h = habitat.get(g.monster.name) || []; assert(h.includes("swamp") || h.includes("any"), `${g.monster.name} does not live in swamps`); }
  }
  assert.throws(() => E.roll({ env: "moon" }), /habitat/);
  assert.strictEqual(E.roll({ seed: 1 }).code.split(".").length, 7, "a plain roll keeps the old code shape");
});
check("several environments: creatures from any of them, one code for the same set, and old one-environment codes unchanged", () => {
  const habitat = new Map(E.catalog.map(m => [m.name, m.hab]));
  const named = ["Bandits", "Soldiers", "Cultists", "Hunters", "Mercenaries"]; // named lists, not filters
  for (let s = 0; s < 80; s++) {
    const r = E.roll({ area: "certain", table: "wilds", env: ["swamp", "desert"], seed: s, levels: [4, 4, 4, 4] });
    assert.strictEqual(E.decodeSeed(r.code).s.e, "desert+swamp");
    assert.deepStrictEqual(r.settings.envs, ["desert", "swamp"]);
    assert.strictEqual(E.roll({ area: "certain", table: "wilds", env: "swamp+desert", seed: s, levels: [4, 4, 4, 4] }).code, r.code);
    assert.deepStrictEqual(E.roll(r.code), r);
    if (r.encounter && r.encounter.theme && !named.includes(r.encounter.theme.name))
      for (const g of r.encounter.groups) { const h = habitat.get(g.monster.name) || []; assert(h.some(x => ["swamp", "desert", "any"].includes(x)), `${g.monster.name} lives in neither`); }
  }
  assert.strictEqual(E.roll({ area: "certain", table: "wilds", env: ["swamp"], seed: 9 }).code, E.roll({ area: "certain", table: "wilds", env: "swamp", seed: 9 }).code);
  assert.throws(() => E.roll({ env: ["swamp", "moon"] }), /habitat/);
});
check("the No campaign zone: same creatures as neutral, but no campaign names", () => {
  const campaign = /covenant|coville|erzmark|merrowyn|kingless|red pike|black mere|brackenlow|severed weave/i;
  for (const table of ["hideout", "vault", "temple", "wilds", "lair"]) for (let s = 0; s < 60; s++) {
    const o = { area: "certain", table, seed: s, levels: [5, 5, 5, 5] };
    const open = E.roll({ ...o, zone: "open" }), neutral = E.roll({ ...o, zone: "neutral" });
    assert.strictEqual(open.summary, neutral.summary, `${table} ${s}`);
    assert(!campaign.test(JSON.stringify(open.encounter || {})), `${table} ${s}: ${JSON.stringify(open.encounter && open.encounter.theme)}`);
    assert.deepStrictEqual(E.roll(open.code), open);
  }
});
check("the any-faction zone: Secondary Faction picks among every faction, and its codes replay", () => {
  const names = new Set();
  for (let s = 0; s < 400; s++) {
    const r = E.roll({ area: "certain", zone: "any", seed: s, levels: [4, 4, 4, 4] });
    assert.deepStrictEqual(E.roll(r.code), r);
    if (r.type && r.type.roll === 3 && r.encounter && r.encounter.theme) names.add(r.encounter.theme.name);
  }
  assert(names.size >= 5, `only ${[...names].join(", ")}`);
});
check("availability: what the filters leave, and what each type or environment would add", () => {
  const a = E.availability(8, "open", "kingless", "hideout", ["fiend"], "");
  assert.strictEqual(a.row.now, 0); assert.strictEqual(a.table.now, 0);
  assert(a.table.byType.humanoid > 0 && !a.table.byType.fiend);
  const b = E.availability(6, "open", "kingless", "wilds", [], "underwater");
  assert(b.row.anyEnv > b.row.now && b.row.byEnv.forest > b.row.now);
});
check("Random encounter (group shapes): every shape builds, keeps to the filters, and replays", () => {
  const seen = {};
  for (let s = 0; s < 600; s++) {
    const r = E.roll({ area: "certain", zone: "open", table: "shapes", seed: s, levels: [5, 5, 5, 5], difficulty: "moderate" });
    assert.deepStrictEqual(E.roll(r.code), r);
    seen[r.type.name] = (seen[r.type.name] || 0) + (r.encounter.ok ? 1 : 0);
    if (r.type.name === "Rivals" && r.encounter.ok) assert.strictEqual(new Set(r.encounter.groups.map(g => g.monster.type)).size, 2);
    if (r.type.name === "Elite pair" && r.encounter.ok) assert.strictEqual(r.encounter.groups.reduce((n, g) => n + g.count, 0), 2);
  }
  for (const k of ["Rivals", "Predator and prey", "Elite pair", "Lone monster", "Pack", "Leader and band", "Mother and young", "Swarm with a heart", "Wounded"])
    assert(seen[k] > 0, `${k} never built: ${JSON.stringify(seen)}`);
  // filters: undead in the Underdark only
  for (let s = 0; s < 150; s++) {
    const r = E.roll({ area: "certain", zone: "open", table: "shapes", seed: s, levels: [5, 5, 5, 5], types: ["undead"], env: "underdark" });
    if (r.encounter && r.encounter.ok) for (const g of r.encounter.groups) assert.strictEqual(g.monster.type, "undead", r.summary);
    assert.notStrictEqual(r.type.name, "Rivals"); // (rivals need two creature types on)
  }
});
check("filled habitats: only in rolls made with them (code part h), and those codes replay", () => {
  const myr = E.catalog.find(m => m.name === "Air Elemental Myrmidon");
  assert(myr && !myr.hab.length && myr.filled && myr.filled.includes("desert"));
  E.useHabitats(false); assert(!E.resolve([{ filter: { t: "elemental" } }], "desert").includes(myr));
  E.useHabitats(true); assert(E.resolve([{ filter: { t: "elemental" } }], "desert").includes(myr));
  E.useHabitats(false);
  for (let s = 0; s < 40; s++) {
    const r = E.roll({ area: "certain", zone: "open", table: "shapes", env: "desert", habitats: true, seed: s, levels: [6, 6, 6, 6] });
    assert(/\.h$/.test(r.code), r.code);
    assert.deepStrictEqual(E.roll(r.code), r);
  }
  const old = E.roll({ area: "certain", seed: 5 });
  assert(!/\.h$/.test(old.code));
});
check("habitats: 2 (code part h2) keeps land people out of the water, but not pirates; h codes still have them", () => {
  const land = g => g.monster.type === "humanoid" && E.byName.get(g.monster.name.toLowerCase()).hab.includes("any") && !/^pirate/i.test(g.monster.name);
  const seen = { h: 0, pirates: 0, imps: 0 };
  for (let s = 0; s < 1500; s++) for (const env of ["underwater", "coastal+underwater"]) {
    const ask = { area: "certain", table: "shapes", env, seed: s, levels: [3, 3, 3, 3], difficulty: s % 3 };
    const r = E.roll({ ...ask, habitats: 2 });
    assert(/\.h2$/.test(r.code), r.code);
    assert.deepStrictEqual(E.roll(r.code), r);
    const groups = r.encounter.groups;
    if (env === "underwater") {
      assert(!groups.some(land), r.summary);
      if (groups.some(g => /^pirate/i.test(g.monster.name))) seen.pirates++;
      if (groups.some(g => g.monster.name === "Imp")) seen.imps++;
      if (E.roll({ ...ask, habitats: true }).encounter.groups.some(land)) seen.h++;
    } else if (r.encounter.ok && ["Rivals", "Predator and prey", "Elite pair"].includes(r.type.name) && groups.some(land)) {
      // on a coast land people may appear, but not paired with a creature that lives only underwater
      assert(!groups.some(g => E.byName.get(g.monster.name.toLowerCase()).hab.join() === "underwater"), r.summary);
    }
  }
  assert(seen.h && seen.pirates && seen.imps, JSON.stringify(seen));
  assert.strictEqual(E.roll("C1.3-3-3-3.1200..f.1n2nd19..shapes..underwater.h").summary, "5× Imp, 6× Performer (1,600 XP)");
});
check("habitats: 3 (code part h3): a group shares a habitat that is on, filled habitats join the shapes, and the codes replay", () => {
  const live = g => { const m = E.byName.get(g.monster.name.toLowerCase()); return m.hab.length ? m.hab : m.filled; };
  const together = (r, env) => (env ? env.split("+") : E.ENVIRONMENTS).some(e => r.encounter.groups.every(g => live(g).includes(e) || live(g).includes("any")));
  const filled = new Set(); let apart = 0;
  for (const env of ["", "forest+hill", "desert+hill", "coastal+underwater", "arctic+desert"]) for (let s = 0; s < 700; s++) {
    const ask = { area: "certain", table: "shapes", env, seed: s, levels: s % 2 ? [3, 3, 3, 3] : [6, 6, 6, 6], difficulty: s % 3 };
    const r = E.roll({ ...ask, habitats: 3 });
    assert(/\.h3$/.test(r.code), r.code);
    assert.deepStrictEqual(E.roll(r.code), r);
    assert(together(r, env), `${env}: ${r.summary}`);
    if (["Rivals", "Predator and prey", "Swarm with a heart"].includes(r.type.name) && r.encounter.groups.some(g => !E.byName.get(g.monster.name.toLowerCase()).hab.length)) filled.add(r.type.name);
    if (!together(E.roll({ ...ask, habitats: true }), env)) apart++;
  }
  assert(filled.size >= 2, [...filled].join()); // (before, creatures with a filled habitat never came up in these)
  assert(apart > 50, "h codes still replay as they were: " + apart);
  // codes from before the rule, as they were rolled then
  for (const [code, summary] of require("./pinned-habitat-seeds.json")) assert.strictEqual(E.roll(code).summary, summary, code);
});
check("result is plain JSON", () => { const a = E.roll({ area: "certain", seed: 3 }); assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a); });
check("bundle leaves no CATALOG global behind", () => assert.strictEqual(typeof globalThis.CATALOG, "undefined"));

if (bad) { console.error("FAILED"); process.exit(1); } else console.log("PASSED");
