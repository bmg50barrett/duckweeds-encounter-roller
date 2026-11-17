// Coville encounter engine v2: themes are filters or named rosters over the monster catalog
// exported from Nick's Foundry (D&D Beyond import). The catalog is injected as root.CATALOG.
(function (root) {
  const BUDGET = {
    1: [50, 75, 100], 2: [100, 150, 200], 3: [150, 225, 400], 4: [250, 375, 500], 5: [500, 750, 1100],
    6: [600, 1000, 1400], 7: [750, 1300, 1700], 8: [1000, 1700, 2100], 9: [1300, 2000, 2600], 10: [1600, 2300, 3100],
    11: [1900, 2900, 4100], 12: [2200, 3700, 4700], 13: [2600, 4200, 5400], 14: [2900, 4900, 6200], 15: [3300, 5400, 7800],
    16: [3800, 6100, 9800], 17: [4500, 7200, 11700], 18: [5000, 8700, 14200], 19: [5500, 10700, 17200], 20: [6400, 13200, 22000]
  };
  const TIERS = ["Low", "Moderate", "High"];
  const GRACE = 0.10;
  const XP = { "0": 10, "1/8": 25, "1/4": 50, "1/2": 100, "1": 200, "2": 450, "3": 700, "4": 1100, "5": 1800, "6": 2300,
    "7": 2900, "8": 3900, "9": 5000, "10": 5900, "11": 7200, "12": 8400 };

  // Books the filters draw from. Named roster picks ignore this list.
  const BOOKS = [
    ["MM 2024", "Monster Manual (2025)", true], ["MotM", "Monsters of the Multiverse", true],
    ["MM", "Monster Manual (2014)", true], ["SRD 5.1", "2014 basic monsters (SRD)", true],
    ["ToB1", "Tome of Beasts 1", false], ["MCv1", "MCv1", false], ["MoDr", "MoDr (Drakkenheim)", false],
    ["GGtR", "Guildmasters' Guide to Ravnica", false], ["EGtW", "Explorer's Guide to Wildemount", false],
    ["ERftLW", "Eberron: Rising from the Last War", false], ["SACoC", "Strixhaven", false],
    ["ToA", "Tomb of Annihilation", false], ["BGDiA", "Descent into Avernus", false],
    ["SotDQ", "Shadow of the Dragon Queen", false], ["AI", "Acquisitions Incorporated", false],
    ["BoET", "BoET", false], ["AU", "AU", false], ["Homebrew", "Your D&D Beyond homebrew", false]
  ];
  let enabledBooks = new Set(BOOKS.filter(b => b[2]).map(b => b[0]));

  const DDB = "https://www.dndbeyond.com/monsters/";
  const VAULT = "obsidian://open?vault=Aeldara&file=" +
    encodeURIComponent("Campaigns/The Book Before the Banner/Monsters/Hobgoblin Warbands/");

  // ---------- Catalog ----------
  const byName = new Map();
  const catalog = (root.CATALOG || []).map(r => {
    const m = { name: r.n, cr: r.cr, xp: r.xp, type: r.t, sub: r.st || "", hab: r.h || [], book: r.b, legacy: !!r.leg,
      url: r.u ? DDB + r.u : "", src: r.b };
    byName.set(r.n.toLowerCase(), m);
    return m;
  });
  // Nick's homebrew hobgoblin warband lives in the Obsidian vault, not in D&D Beyond.
  const hob = (name, cr) => { const m = { name, cr, xp: XP[cr], type: "fey", sub: "goblinoid", hab: [], book: "Vault", src: "Vault",
    url: VAULT + encodeURIComponent(name), vault: true }; byName.set(name.toLowerCase(), m); return m; };
  [["Hobgoblin Regular", "1/2"], ["Hobgoblin Archer", "1"], ["Hobgoblin Musketman", "1"], ["Hobgoblin Pikeman", "2"],
   ["Hobgoblin Wolfrider", "2"], ["Warband Dire Wolf", "2"], ["Hobgoblin Lieutenant", "3"], ["Hobgoblin Vanguard", "4"],
   ["Hobgoblin Commander", "6"], ["Hobgoblin Steelmage", "8"], ["Hobgoblin General", "12"]].forEach(([n, c]) => hob(n, c));
  byName.get("hobgoblin wolfrider").with = byName.get("warband dire wolf"); // a rider always brings its mount

  const cost = c => c.xp + (c.with ? c.with.xp : 0);
  const add = (group, c) => { group.push(c); if (c.with) group.push(c.with); return cost(c); };

  // ---------- Selectors ----------
  // A selector is a list of parts. Each part is either a list of names (always allowed, even legacy
  // or from a book that's switched off) or a filter over the catalog (enabled books only, no legacy,
  // no "variant" duplicates).
  const N = (...names) => ({ names });
  const F = o => ({ filter: o });
  const missing = new Set();
  // Unique named villains and setting-specific NPCs never come out of a filter.
  const UNIQUES = /baphomet|demogorgon|fraz-urb|graz'zt|juiblex|orcus|yeenoghu|zuggtmoy|bael|geryon|hutijin|moloch|titivilus|zariel|arch-hag|elder brain|elemental cataclysm|gulthias|tiamat|vecna|lolth|asmodeus|mephistopheles|dispater|levistus|glasya|belial|fierna|mammon|kostchtchie|pazuzu|sess'inek|ogremoch|imix|olhydra|yan-c-bin|strahd|acererak/i;
  function resolve(sel) {
    const out = new Map();
    for (const part of sel) {
      if (part.names) {
        for (const n of part.names) { const m = byName.get(n.toLowerCase()); if (m) out.set(m.name, m); else missing.add(n); }
      } else {
        const f = part.filter;
        for (const m of catalog) {
          if (m.legacy || /variant/i.test(m.name) || UNIQUES.test(m.name) || !enabledBooks.has(m.book)) continue;
          if (f.t && !(Array.isArray(f.t) ? f.t.includes(m.type) : m.type === f.t)) continue;
          if (f.st && !f.st.test(m.sub)) continue;
          if (f.n && !f.n.test(m.name)) continue;
          if (f.not && f.not.test(m.name)) continue;
          if (f.h && !(m.hab.some(h => f.h.includes(h)) || (f.noHabOk && !m.hab.length))) continue;
          out.set(m.name, m);
        }
      }
    }
    return [...out.values()];
  }

  const LAND = ["forest", "grassland", "hill", "mountain", "swamp", "any"];
  const UNDERDARK_CIVS = /gith|nagpa|aboleth|ulitharid|neothelid|morkoth|kuo-toa|derro|xvart|neogi|yuan-ti|chitine|choldrith|mind flayer|sorrowsworn|grimlock|troglodyte|steeder|flumph|cranium|doppelganger|spectator|gauth|mindwitness|oblex|meazel|skulk|beholder|\brat\b|lizard|\bbat\b|^spider$|minotaur|drider|gazer|rothé|kruthik/i;

  const T = (name, style, leaders, core, extra) => Object.assign({ name, style, leaders, core }, extra || {});

  const HOB_PRIMARY = [
    T("Hobgoblin patrol", "leader", [N("Hobgoblin Pikeman", "Hobgoblin Wolfrider", "Hobgoblin Lieutenant")],
      [N("Hobgoblin Regular", "Hobgoblin Archer", "Hobgoblin Musketman")],
      { text: "A disciplined Iron Dominion patrol, moving in formation." }),
    T("Wolfrider scouts", "pack", [N("Hobgoblin Lieutenant")], [N("Hobgoblin Wolfrider", "Worg")],
      { text: "Mounted outriders ranging ahead of the main force." }),
    T("Goblinoid conscripts", "leader", [N("Hobgoblin Lieutenant", "Hobgoblin Pikeman")],
      [F({ t: "fey", st: /goblinoid/, not: /hobgoblin/i }), N("Worg")],
      { requireLeader: true, text: "Goblins and bugbears pressed into service and kept in line by hobgoblin discipline." })
  ];

  const COVENANT = [
    T("Covenant agents", "leader", [N("Archmage", "Mage", "Mage Apprentice", "Cultist Fanatic")],
      [N("Cultist", "Spy", "Tough", "Apprentice Wizard")],
      { text: "A Covenant of the Severed Weave operative and the hired hands who don't know who they really serve." }),
    T("Arcane wards", "leader", [F({ t: "construct", n: /animated|homunculus|shield guardian|golem|helmed horror/i })],
      [F({ t: "construct", n: /animated|homunculus|helmed horror/i })],
      { text: "Animated guardians left to watch something the Covenant wants kept hidden." })
  ];

  const ZONES = {
    neutral: { name: "Neutral", fallback: true },
    hobgoblin: { name: "Hobgoblin territory", fallback: true },
    bandits: { name: "Bandits", gangs: true },
    coville: { name: "Coville", themes: [
      T("Coville road patrol", "leader", [N("Guard Captain", "Knight", "Warrior Veteran", "Priest")],
        [N("Guard", "Warrior Infantry", "Scout", "Priest Acolyte")],
        { text: "Coville's soldiers keeping the roads. Hostile only if given reason; often a parley." })
    ] },
    dwarves: { name: "Dwarves (Erzmark)", themes: [
      T("Erzmark patrol", "leader", [N("Knight", "Warrior Veteran", "Priest")], [N("Warrior Infantry", "Guard")],
        { text: "Dwarven soldiers of the Erzmark (reskinned human stat blocks). Territorial, not always hostile." }),
      T("Duergar raiders", "leader", [N("Duergar Warlord", "Duergar Screamer", "Duergar Mind Master", "Duergar Kavalrachni", "Duergar Hammerer", "Duergar Xarrorn", "Duergar Stone Guard")],
        [N("Duergar", "Duergar Soulblade", "Duergar Stone Guard")],
        { text: "The dwarves' ancient enemies, up from below to raid the holds." }),
      T("Drow incursion", "leader", [N("Drow Priestess of Lolth", "Drow Mage", "Drow Elite Warrior", "Giant Spider")],
        [N("Drow", "Giant Spider")],
        { text: "A Drow war party and their spiders, far from the Underdark." }),
      T("Ankheg hive", "pack", [N("Ankheg Queen")], [N("Ankheg", "Ankheg Drone", "Ankheg Youngling", "Ankheg Broodling")],
        { text: "Ankhegs boiling up out of the ground, like the hive that broke into an Erzmark forge." })
    ] },
    covenant: { name: "Covenant", themes: COVENANT }
  };

  const GANGS = {
    kingless: { name: "The Kingless Company", themes: [
      T("Kingless Company deserters", "leader", [N("Guard Captain", "Knight", "Warrior Veteran", "Priest")],
        [N("Warrior Infantry", "Guard", "Scout", "Bandit")],
        { text: "Deserted knights and former Merrowyn soldiers. They still fight like an army." })
    ] },
    redpike: { name: "The Red Pike", themes: [
      T("Red Pike cutthroats", "leader", [N("Assassin", "Bandit Deceiver", "Tough Boss", "Berserker", "Bandit Captain", "Warrior Veteran")],
        [N("Bandit", "Tough", "Scout", "Spy")],
        { text: "True bandits and murderers. No parley unless the party looks like easy money." })
    ] },
    knaves: { name: "Black Mere Knaves", themes: [
      T("Black Mere Knaves", "leader", [N("Death Cultist", "Cultist Fanatic", "Priest", "Bandit Captain")],
        [N("Cultist", "Bandit", "Tough")],
        { text: "Cult-like bandits who share occult beliefs. Their leader speaks for something unseen." })
    ] },
    brackenlow: { name: "The Brackenlow Gang", themes: [
      T("Brackenlow kin", "leader", [N("Berserker", "Druid", "Bandit Captain", "Giant Boar")],
        [N("Bandit", "Tough", "Scout", "Boar", "Giant Badger", "Mastiff")],
        { text: "Backwoods kin who viciously protect their land, with their half-wild hogs, badgers and dogs." })
    ] }
  };

  const TYPES = {
    2: { name: "Hobgoblins", text: "A group from the Hobgoblin Faction encounters the party, led by a significant officer.",
      themes: () => [T("Officer-led warband", "leader",
        [N("Hobgoblin General", "Hobgoblin Steelmage", "Hobgoblin Commander", "Hobgoblin Vanguard", "Hobgoblin Lieutenant")],
        [N("Hobgoblin Regular", "Hobgoblin Archer", "Hobgoblin Musketman", "Hobgoblin Pikeman", "Hobgoblin Wolfrider")],
        { requireLeader: true, text: "A hobgoblin officer and the soldiers under his command." })] },
    3: { name: "Secondary Faction", text: "The secondary faction in the area encounters the party.", zoned: true },
    4: { name: "Primary Faction", text: "The primary faction in the area (the Hobgoblins, or those tied to them) encounters the party.",
      themes: () => HOB_PRIMARY },
    5: { name: "Plant Life", text: "The environment comes alive and attacks the party.",
      themes: () => [
        T("Blight thicket", "pack", [F({ t: "plant", n: /blight/i })], [F({ t: "plant", n: /blight/i })],
          { text: "Blights uproot themselves from the undergrowth." }),
        T("Awakened grove", "leader", [F({ t: "plant", h: LAND, noHabOk: true, not: /blight|vegepygmy|myconid|fungus|shrieker|gas spore/i })],
          [N("Awakened Shrub", "Twig Blight", "Vine Blight")],
          { text: "The grove itself turns on the party." }),
        T("Vegepygmy tribe", "leader", [F({ n: /vegepygmy/i })], [F({ n: /vegepygmy/i }), N("Thorny Vegepygmy")],
          { text: "Moldy little plant-folk defending their patch of rot." })
      ] },
    6: { name: "Wolves", text: "A pack of wolves encounters the party.",
      themes: () => [T("Wolf pack", "pack", [N("Werewolf", "Winter Wolf", "Dire Wolf")],
        [F({ t: ["beast", "monstrosity", "fey"], n: /\b(wolf|worg|jackal)\b/i, not: /spider|were|winter/i })],
        { text: "A hunting pack, circling before it commits." })] },
    7: { name: "Loot", text: "The party finds something. The Coville Loot Table rolls below.", noCombat: true },
    8: { name: "Wildcats", text: "A solitary or pack of wildcats encounters the party.",
      themes: () => [
        T("Solitary hunter", "solo", [], [F({ t: ["beast", "monstrosity"], n: /lion|tiger|panther|leopard|lynx|displacer|cheetah/i, not: /^cat$/i })],
          { text: "A single big cat stalking the party." }),
        T("Pride", "pack", [N("Saber-Toothed Tiger", "Displacer Beast", "Weretiger")], [N("Lion", "Panther")],
          { text: "A pride of cats on the hunt." })
      ] },
    9: { name: "Fungus", text: "Underdark wildlife rises to the surface and encounters the party.",
      themes: () => [
        T("Myconid circle", "leader", [F({ n: /myconid/i })], [F({ n: /myconid/i })],
          { text: "A myconid colony, possibly willing to talk through rapport spores." }),
        T("Fungal bloom", "pack", [F({ t: "plant", h: ["underdark"], not: /myconid/i })], [F({ t: "plant", h: ["underdark"], not: /myconid|necrohulk/i })],
          { text: "Carnivorous fungus where the ground has opened up." }),
        T("Underdark hunters", "leader", [F({ t: ["monstrosity", "aberration", "ooze", "beast"], h: ["underdark"], not: UNDERDARK_CIVS })],
          [F({ t: ["monstrosity", "aberration", "ooze", "beast"], h: ["underdark"], not: UNDERDARK_CIVS })],
          { text: "Something big has come up from below, and smaller things followed it." })
      ] },
    10: { name: "Magical", text: "Magical effects on the environment cause an unexpected encounter.",
      themes: () => [
        T("Elemental breach", "leader",
          [F({ t: "elemental", n: /elemental|azer|gargoyle|salamander|xorn|galeb|weird|invisible stalker|dust devil|flail snail|mephit|magmin|fire snake/i })],
          [F({ t: "elemental", n: /mephit|magmin|fire snake/i })],
          { text: "A thin spot tears open and elemental things spill through." }),
        T("Aberrant rift", "leader", [F({ t: "aberration", not: UNDERDARK_CIVS })], [F({ t: "aberration", not: UNDERDARK_CIVS })],
          { text: "Reality bends wrong here. Aberrations gather around the warp." }),
        T("Fey crossing", "leader", [F({ t: "fey", st: /^$/, not: /worg|blink dog|dolphin|sea hag|darkling/i })],
          [F({ t: "fey", st: /^$/, not: /worg|dolphin|sea hag|darkling/i })],
          { text: "The Feywild bleeds through, and its locals are not friendly." }),
        T("Wisp lights", "pack", [], [N("Will-o'-Wisp")], { text: "Lights drift through the trees, trying to lure the party off the path." })
      ] },
    11: { name: "Fiend", text: "A demonic being encounters the party.",
      themes: () => [
        T("Demonic", "leader", [F({ t: "fiend", st: /demon/ })], [F({ t: "fiend", st: /demon/, not: /swarm/i })],
          { text: "A demon and the lesser filth that trails it." }),
        T("Infernal", "leader", [F({ t: "fiend", st: /devil/ })], [F({ t: "fiend", st: /devil/, not: /swarm/i })],
          { text: "A devil with an agenda, and a contract in mind." }),
        T("Yugoloth mercenaries", "leader", [F({ t: "fiend", st: /yugoloth/ })], [F({ t: "fiend", st: /yugoloth/ })],
          { text: "Fiendish sellswords on someone's coin. They can be outbid." })
      ] },
    12: { name: "Wizards", text: "The party encounters a member of the Covenant of the Severed Weave.",
      themes: () => [T("Covenant wizard", "leader", [N("Archmage", "Mage", "Mage Apprentice")],
        [N("Cultist", "Spy", "Tough", "Apprentice Wizard")],
        { requireLeader: true, text: "A Covenant wizard, rarely without hired protection." })] }
  };

  // ---------- Budgets ----------
  function partyBudget(levels) {
    const b = [0, 0, 0];
    for (const lv of levels) { const row = BUDGET[lv]; if (row) for (let i = 0; i < 3; i++) b[i] += row[i]; }
    return b;
  }
  function windowFor(levels, tierIdx) {
    const b = partyBudget(levels);
    return { budgets: b, target: b[tierIdx], floor: tierIdx === 0 ? 1 : b[tierIdx - 1] + 1, ceil: Math.floor(b[tierIdx] * (1 + GRACE)) };
  }

  function themesFor(typeRoll, zoneKey, gangKey) {
    const t = TYPES[typeRoll];
    if (t.noCombat) return { themes: [], label: null };
    if (!t.zoned) return { themes: t.themes(), label: null };
    const z = ZONES[zoneKey];
    if (z.fallback) return { themes: HOB_PRIMARY, label: z.name + ": no secondary faction, so the Hobgoblins step in." };
    if (z.gangs) { const g = GANGS[gangKey]; return { themes: g.themes, label: "Secondary faction: " + g.name }; }
    return { themes: z.themes, label: "Secondary faction: " + z.name };
  }

  // ---------- Builder ----------
  const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
  const shuffle = (arr, rnd) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function fill(group, core, w, rnd, cap) {
    let total = group.reduce((s, c) => s + c.xp, 0);
    if (cap) core = core.filter(c => cost(c) < cap); // followers stay smaller than their leader
    const fits = core.filter(c => total + cost(c) <= w.ceil);
    if (!fits.length) return total;
    // Main follower kind: random among kinds big enough that we need at most ~8 of them, else the biggest.
    const room = Math.max(w.target - total, 1);
    const sensible = fits.filter(c => cost(c) >= room / 8);
    const main = sensible.length ? pick(sensible, rnd) : fits.reduce((a, b) => (cost(b) > cost(a) ? b : a));
    while (total + cost(main) <= w.ceil && total + cost(main) / 2 <= w.target) total += add(group, main);
    let guard = 0;
    while (total < w.target * 0.9 && guard++ < 200) {
      const opts = core.filter(c => total + cost(c) <= w.ceil);
      if (!opts.length) break;
      total += add(group, opts.sort((a, b) => cost(b) - cost(a))[0]);
    }
    return total;
  }

  function attempt(th, w, rnd) {
    const group = [];
    let total = 0;
    if (th.style === "solo") {
      const singles = th.coreList.filter(c => c.xp >= w.floor && c.xp <= w.ceil);
      if (singles.length) { const c = pick(singles, rnd); return { group: [c], total: c.xp }; }
      const multi = th.coreList.filter(c => c.xp < w.floor && Math.ceil(w.floor / c.xp) <= 3 && c.xp * Math.ceil(w.floor / c.xp) <= w.ceil);
      if (!multi.length) return null;
      const c = pick(multi, rnd); const n = Math.ceil(w.floor / c.xp);
      for (let i = 0; i < n; i++) group.push(c);
      return { group, total: c.xp * n };
    }
    if (th.style === "leader") {
      const fitting = th.leaderList.filter(c => cost(c) <= w.ceil);
      if (!fitting.length && th.requireLeader) return null;
      if (fitting.length) {
        const major = fitting.filter(c => cost(c) >= 0.5 * w.target);
        const choice = major.length ? pick(major, rnd) : fitting.reduce((a, b) => (cost(b) > cost(a) ? b : a));
        total += add(group, choice);
        return finish(group, fill(group, th.coreList, w, rnd, cost(choice)));
      }
    } else {
      const alphas = th.leaderList.filter(c => cost(c) <= 0.5 * w.ceil);
      if (alphas.length && rnd() < 0.6) total += add(group, pick(alphas, rnd));
    }
    return finish(group, fill(group, th.coreList, w, rnd));
  }
  const finish = (group, total) => (group.length ? { group, total } : null);

  const CROWD = 20; // more bodies than this counts as a poor fit (the roster needs stronger creatures)
  function score(res, w) {
    if (!res) return -Infinity;
    if (res.total < w.floor || res.total > w.ceil) return -1e6 - Math.abs(res.total - w.target);
    const crowd = res.group.length > CROWD ? 1e4 + res.group.length * 10 : 0;
    return -Math.abs(w.target - res.total) - res.group.length * w.target * 0.01 - crowd;
  }

  function prepare(theme) {
    return Object.assign({}, theme, { leaderList: resolve(theme.leaders), coreList: resolve(theme.core) });
  }

  function build(typeRoll, zoneKey, gangKey, levels, tierIdx, rnd) {
    rnd = rnd || Math.random;
    const w = windowFor(levels, tierIdx);
    const { themes, label } = themesFor(typeRoll, zoneKey, gangKey);
    if (!themes.length) return { ok: false, noCombat: true, w, label };
    let best = null, bestScore = -Infinity, bestTheme = null;
    for (const theme of shuffle(themes, rnd).map(prepare)) {
      if (!theme.coreList.length && !theme.leaderList.length) continue;
      // Keep every attempt, then pick at random among the ones close to the best, for variety.
      const tries = [];
      for (let i = 0; i < 60; i++) { const r = attempt(theme, w, rnd); tries.push([score(r, w), r]); }
      const ts = Math.max(...tries.map(x => x[0]));
      const near = tries.filter(x => x[0] >= ts - w.target * 0.08 && x[0] > -1e5);
      const tb = near.length ? pick(near, rnd)[1] : (tries.find(x => x[0] === ts) || [])[1];
      const clean = ts > -1e5 && tb.group.length <= CROWD;
      if (clean) { best = tb; bestScore = ts; bestTheme = theme; break; }
      if (ts > bestScore) { bestScore = ts; best = tb; bestTheme = theme; }
    }
    const ok = bestScore > -1e5;
    const groups = [];
    if (best) {
      const counts = new Map();
      for (const c of best.group) counts.set(c, (counts.get(c) || 0) + 1);
      for (const [c, n] of counts) groups.push({ monster: c, count: n, xp: c.xp * n });
      groups.sort((a, b) => b.monster.xp - a.monster.xp);
    }
    return { ok, w, label, theme: bestTheme, total: best ? best.total : 0, groups, tier: TIERS[tierIdx],
      crowded: !!best && best.group.length > CROWD, bodies: best ? best.group.length : 0 };
  }

  function setBooks(list) { enabledBooks = new Set(list); }
  function getBooks() { return [...enabledBooks]; }

  root.Encounters = { XP, BUDGET, TIERS, GRACE, BOOKS, ZONES, GANGS, TYPES, HOB_PRIMARY, catalog, byName, missing,
    CROWD: 20, partyBudget, windowFor, themesFor, resolve, build, setBooks, getBooks };
})(typeof window !== "undefined" ? window : globalThis);
