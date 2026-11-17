// Engine test: every type, zone, gang and difficulty at several party setups.
// Fails if any encounter lands outside its XP window or a follower outgrows its leader.
// Usage: node tests/engine.test.js
globalThis.CATALOG = require("../data/catalog.json");
require("../src/engine.js");
const E = globalThis.Encounters;
const parties = { "4xL3": [3,3,3,3], "4xL1": [1,1,1,1], "3xL5": [5,5,5], "5xL8": [8,8,8,8,8], "4xL12": [12,12,12,12] };
const zones = [["neutral"],["hobgoblin"],["coville"],["dwarves"],["covenant"],["bandits","kingless"],["bandits","redpike"],["bandits","knaves"],["bandits","brackenlow"]];
let bad = 0, fails = {}, distinct = {}, follower = 0;
for (const [pn, lv] of Object.entries(parties))
 for (let tier=0; tier<3; tier++)
  for (let t=2; t<=12; t++)
   for (const [z,g] of (t===3?zones:[["neutral"]])) {
     for (let i=0;i<40;i++){
       const r = E.build(t,z,g,lv,tier);
       if (r.noCombat) break;
       if (r.ok && (r.total<r.w.floor || r.total>r.w.ceil)) { bad++; }
       if (r.groups.reduce((s,x)=>s+x.xp,0)!==r.total) bad++;
       if (r.ok && r.theme.style==="leader" && r.groups.length>1) {
         const top=r.groups[0].monster, rest=r.groups.slice(1);
         if (r.groups[0].count===1 && rest.some(x=>x.monster.xp>top.xp && !(top.with===x.monster))) follower++;
       }
       if (!r.ok) { const k=`${pn} ${E.TIERS[tier]} ${t}${t===3?" "+z+(g?"/"+g:""):""}`; fails[k]=(fails[k]||0)+1; }
       if (pn==="4xL3" && tier===1 && r.ok) { (distinct[t]=distinct[t]||new Set()).add(r.groups.map(x=>x.count+"x"+x.monster.name).join("+")); }
     }
   }
console.log("window/sum violations:", bad, "| bigger-than-leader followers:", follower);
console.log("failures (of 40):"); for (const [k,v] of Object.entries(fails)) console.log("  ",k,v);
console.log("distinct Moderate groups for 4xL3 out of 40 rolls:", Object.fromEntries(Object.entries(distinct).map(([k,v])=>[k,v.size])));
for (const [pn,lv,tier] of [["4xL3",[3,3,3,3],1],["5xL8",[8,8,8,8,8],2]]) {
  console.log(`\nSamples ${pn} ${E.TIERS[tier]}:`);
  for (const [t,z,g] of [[3,"dwarves"],[3,"bandits","redpike"],[5],[6],[8],[9],[9],[10],[10],[11],[11]]) {
    const r=E.build(t,z||"neutral",g,lv,tier);
    console.log(` ${String(t).padStart(2)} ${r.ok?"OK  ":"FAIL"} ${String(r.total).padStart(5)} ${r.theme?r.theme.name:""}: ${r.groups.map(x=>x.count+"x "+x.monster.name+(x.monster.src!=="MM 2024"?" ["+x.monster.src+"]":"")).join(", ")}`);
  }
}

if (bad || follower) { console.error("FAILED"); process.exit(1); } else console.log("\nPASSED");
