// Headless roll test: Encounters.roll must give the same result as the page for the same seed code.
// tests/pinned-seeds.json holds seed codes the page rolled (some with rebuilds, harder/easier and rerolled 2d6),
// with what the page showed. Also checks the options of Encounters.roll and the dist/encounters.js bundle.
// Usage: node tests/roll.test.js   (after python tools/build.py)
const assert = require("assert");
const E = require("../dist/encounters.js");
let bad = 0;
const pins = require("./pinned-seeds.json");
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
check("result is plain JSON", () => { const a = E.roll({ area: "certain", seed: 3 }); assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a); });
check("bundle leaves no CATALOG global behind", () => assert.strictEqual(typeof globalThis.CATALOG, "undefined"));

if (bad) { console.error("FAILED"); process.exit(1); } else console.log("PASSED");
