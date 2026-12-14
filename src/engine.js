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

  // ---------- Dice tables ----------
  // Area danger: the 1d6 encounter check succeeds on min or higher. "Certain" is for a planned encounter (a dungeon room, say).
  const AREAS = {
    "6": { name: "Wilderness",  min: 6, odds: "6",         pct: "1 in 6" },
    "5": { name: "Dangerous",   min: 5, odds: "5 or 6",    pct: "1 in 3" },
    "4": { name: "Treacherous", min: 4, odds: "4, 5 or 6", pct: "1 in 2" },
    "1": { name: "Certain",     min: 1, odds: "any roll",  pct: "every time" }
  };
  const SPOT = [
    { range: [1,1], name: "The Party spots the Encounter", short: "Party first", text: "The Party spots the Encounter early, and gets to choose how to approach.",
      tag: "good", effect: "Party has surprise. The encounter is Surprised and rolls Initiative with Disadvantage." },
    { range: [2,2], name: "The Encounter spots the Party", short: "Encounter first", text: "The Encounter spots the Party. This does not have to mean an ambush, but can result in surprised status.",
      tag: "bad", effect: "Encounter has surprise. The party is Surprised and rolls Initiative with Disadvantage." },
    { range: [3,4], name: "Both spot each other", short: "Both", text: "Both sides spot each other at roughly the same time.",
      tag: "even", effect: "No surprise. Everyone rolls Initiative normally." }
  ];

  // Coville Loot Table (2d6). Coins and magic items come from the 2024 DMG treasure tables, kept low for a low-fantasy game.
  const LOOT = {
    2: { name: "Covenant cache", text: "A hidden scholar's satchel, wrapped in oilcloth and warded with a faint rune.",
      use: "One Common (or rarely Uncommon) item from the DMG Arcana table, plus notes that point toward somewhere the Covenant cares about." },
    3: { name: "Erzmark relic", text: "A dwarven heirloom half-buried where it was dropped or hidden: a clan-marked tool, seal, or keepsake.",
      use: "One item from the DMG Relics table, or a valuable mundane heirloom. Someone in the Erzmark will want it back." },
    4: { name: "Dead Dominion courier", text: "A hobgoblin runner, dead a day or two, still clutching a sealed message case.",
      use: "Orders, a patrol route, or a map that reveals a hex, plus Armaments-style gear (DMG Individual Treasure, Armaments)." },
    5: { name: "Abandoned camp", text: "A cold firepit, a torn tent, and packs left in a hurry.",
      use: "Rations, rope, bedrolls and other supplies. Under survival rules this is worth more than gold. Why they left is up to you." },
    6: { name: "Dead traveler's pack", text: "Bones or a fresh body by the roadside, and a pack nobody has picked through yet.",
      use: "Coins from the DMG Individual Treasure table for the party's level, and one trinket." },
    7: { name: "Battlefield salvage", text: "The leavings of a skirmish between hobgoblins and Merrowyn soldiers: broken pikes, dented helms, a few bodies.",
      use: "Mundane weapons and armor. Possibly a Legion firearm, with a malfunction so it doesn't unbalance the game." },
    8: { name: "Forager's luck", text: "A patch of useful growth, or a herbalist's dropped satchel.",
      use: "Herbs and crafting materials, maybe a Potion of Healing. Good fuel for downtime crafting and foraging." },
    9: { name: "Bandit stash", text: "A loose stone, a hollow stump, a buried strongbox. Somebody's savings.",
      use: "Coins and trade goods (DMG Individual Treasure). It belongs to the local gang, and they will notice it's gone." },
    10: { name: "Wayside shrine", text: "A small roadside shrine with offerings left at its foot.",
      use: "Coins, candles, a minor charm. Taking from it should cost something with that faith or its followers." },
    11: { name: "Something the Kelipah touched", text: "An ordinary object gone sour and wrong, the ground around it dead.",
      use: "A strange, slightly cursed curio, a clue to how the book's energy spreads, or both." },
    12: { name: "The real thing", text: "Something genuinely valuable, lost or hidden here long ago.",
      use: "One Uncommon magic item (DMG themed tables), or a map that reveals a dungeon hex on the regional map." }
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


  // ---------- Seeds ----------
  // All randomness in a roll comes from one seeded generator, so a seed replays a roll exactly.
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const newSeed = () => { try { return root.crypto.getRandomValues(new Uint32Array(1))[0]; } catch (e) { return Math.floor(Math.random() * 4294967296); } };
  // Any string or number to a 32-bit seed (xmur3), so a caller can seed a roll from its own key, like "482910337:room-5".
  function hashSeed(v) {
    const str = String(v); let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  }

  // Seed code: C1.<levels>.<area><difficulty><zone><gang>.<hex>.<books>.<seed>.<actions>
  // The zone and gang digits are indexes into these lists, which match the order of the page's dropdowns.
  const ZONE_KEYS = Object.keys(ZONES);
  const GANG_KEYS = Object.keys(GANGS);
  const BOOK_KEYS = BOOKS.map(b => b[0]);
  function encodeSeed(s, seed, ops) {
    let mask = 0n; s.b.forEach(k => { const i = BOOK_KEYS.indexOf(k); if (i >= 0) mask |= 1n << BigInt(i); });
    return ["C1", s.l.join("-"), `${s.a}${s.d}${ZONE_KEYS.indexOf(s.z)}${GANG_KEYS.indexOf(s.g)}`,
      s.x.replace(/[^A-Z0-9]/g, ""), mask.toString(36), seed.toString(36), ops.join("")].join(".");
  }
  function decodeSeed(str) {
    const parts = String(str).trim().split(".");
    if (parts.length !== 7 || parts[0] !== "C1") throw new Error("That doesn't look like a seed from this roller.");
    const l = parts[1].split("-").map(Number);
    if (!l.length || l.some(n => !Number.isInteger(n) || n < 1 || n > 20)) throw new Error("The character levels in this seed are invalid.");
    const o = parts[2];
    if (!/^[1456][012]\d\d$/.test(o) || !ZONE_KEYS[+o[2]] || !GANG_KEYS[+o[3]]) throw new Error("The settings in this seed are invalid.");
    if (!/^[A-Z0-9]{0,4}$/.test(parts[3])) throw new Error("The hex in this seed is invalid.");
    let mask; try { mask = [...parts[4]].reduce((acc, ch) => acc * 36n + BigInt(parseInt(ch, 36)), 0n); } catch (e) { throw new Error("The sources in this seed are invalid."); }
    const b = BOOK_KEYS.filter((k, i) => (mask >> BigInt(i)) & 1n);
    const seed = parseInt(parts[5], 36);
    if (!Number.isFinite(seed) || seed < 0 || seed > 4294967295) throw new Error("The seed number is invalid.");
    if (!/^[rhet]*$/.test(parts[6])) throw new Error("The actions in this seed are invalid.");
    return { s: { l, a: o[0], d: +o[1], z: ZONE_KEYS[+o[2]], g: GANG_KEYS[+o[3]], x: parts[3], b }, seed, ops: [...parts[6]] };
  }

  // ---------- Headless roll ----------
  // One whole roll without the page: the encounter check, the 2d6, the group (or the loot), and who spots who, in the same
  // order and with the same dice as the page, so a seed code from either one gives the same result in the other.
  //
  //   Encounters.roll({ levels: [3, 3, 3, 3], difficulty: "moderate", area: "treacherous", zone: "dwarves", seed: 12345 })
  //   Encounters.roll("C1.3-3-3-3.4100..f.abc123.r")      replay a seed code from the page
  //
  // Options (all optional): levels (1-20 each; default four level 3s), difficulty (low, moderate, high or 0-2; default
  // moderate), area (wilderness, dangerous, treacherous, certain or the page's 6, 5, 4, 1; default wilderness), zone
  // (ZONE_KEYS; default neutral), gang (GANG_KEYS, for the bandits zone; default kingless), hex (up to 4 letters and
  // digits), books (BOOKS keys the filters draw from; default the ones switched on), seed (0 to 4294967295, or any text,
  // which is hashed; default random), ops (the page's buttons, replayed in order: r rebuild group, h harder, e easier,
  // t reroll the 2d6). Returns plain JSON; its "code" is the seed code that replays it, on the page or here.
  const AREA_NAMES = { wilderness: "6", dangerous: "5", treacherous: "4", certain: "1", always: "1" };
  function settingsFrom(o) {
    const l = (o.levels || [3, 3, 3, 3]).map(Number);
    if (!l.length || l.some(n => !Number.isInteger(n) || n < 1 || n > 20)) throw new Error("levels must be a list of character levels from 1 to 20.");
    const aRaw = String(o.area == null ? "6" : o.area).toLowerCase();
    const a = AREA_NAMES[aRaw] || aRaw;
    if (!AREAS[a]) throw new Error(`Unknown area "${o.area}". Use wilderness, dangerous, treacherous or certain.`);
    const dRaw = o.difficulty == null ? 1 : o.difficulty;
    const d = typeof dRaw === "number" ? dRaw : TIERS.findIndex(t => t.toLowerCase() === String(dRaw).toLowerCase());
    if (!(d >= 0 && d <= 2)) throw new Error(`Unknown difficulty "${dRaw}". Use low, moderate or high.`);
    const z = o.zone || "neutral", g = o.gang || "kingless";
    if (!ZONES[z]) throw new Error(`Unknown zone "${z}". Use one of: ${ZONE_KEYS.join(", ")}.`);
    if (!GANGS[g]) throw new Error(`Unknown gang "${g}". Use one of: ${GANG_KEYS.join(", ")}.`);
    const b = o.books ? o.books.filter(k => BOOK_KEYS.includes(k)) : getBooks();
    return { l, a, d, z, g, x: String(o.hex || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4), b };
  }

  function roll(opts) {
    let s, seed, ops;
    if (typeof opts === "string" || (opts && opts.code)) ({ s, seed, ops } = decodeSeed(typeof opts === "string" ? opts : opts.code));
    else {
      opts = opts || {};
      s = settingsFrom(opts);
      seed = opts.seed == null ? newSeed() : (Number.isInteger(opts.seed) && opts.seed >= 0 && opts.seed <= 4294967295 ? opts.seed : hashSeed(opts.seed));
      ops = [...String(opts.ops || "")];
      if (ops.some(op => !"rhet".includes(op))) throw new Error("ops may only hold r, h, e and t.");
    }
    const keepBooks = enabledBooks;
    enabledBooks = new Set(s.b);
    try { return rollWith(s, seed, ops); } finally { enabledBooks = keepBooks; }
  }

  function rollWith(s, seed, ops) {
    const rnd = mulberry32(seed);
    const d = sides => 1 + Math.floor(rnd() * sides);
    const area = AREAS[s.a];
    const check = d(6);
    const cur = { check, hit: check >= area.min, tierIdx: s.d };
    const rollType = () => {
      cur.typeRoll = d(6) + d(6);
      const type = TYPES[cur.typeRoll];
      cur.res = null; cur.loot = null; cur.spot = null;
      if (!type.noCombat) cur.res = build(cur.typeRoll, s.z, s.g, s.l, cur.tierIdx, rnd);
      else { const lr = d(6) + d(6); cur.loot = Object.assign({ roll: lr }, LOOT[lr]); }
      if (!type.noCombat) { const r3 = d(4); cur.spot = Object.assign({ roll: r3 }, SPOT.find(x => r3 >= x.range[0] && r3 <= x.range[1])); }
    };
    if (cur.hit) rollType();
    for (const op of ops) {
      if (!cur.hit) continue;
      const combat = !TYPES[cur.typeRoll].noCombat;
      if (op === "r" && combat) cur.res = build(cur.typeRoll, s.z, s.g, s.l, cur.tierIdx, rnd);
      if ((op === "h" || op === "e") && combat) {
        const t = cur.tierIdx + (op === "h" ? 1 : -1);
        if (t >= 0 && t <= 2) { cur.tierIdx = t; cur.res = build(cur.typeRoll, s.z, s.g, s.l, t, rnd); }
      }
      if (op === "t") { cur.tierIdx = s.d; rollType(); }
    }
    return resultJSON(s, seed, ops, area, cur);
  }

  const monsterJSON = m => ({ name: m.name, cr: m.cr, xp: m.xp, type: m.type, subtype: m.sub, source: m.src, url: m.url, vault: !!m.vault });
  function resultJSON(s, seed, ops, area, cur) {
    const out = {
      code: encodeSeed(s, seed, ops), seed,
      settings: { levels: s.l.slice(), area: area.name, difficulty: TIERS[s.d], zone: s.z, gang: s.z === "bandits" ? s.g : null, hex: s.x, books: s.b.slice() },
      check: { roll: cur.check, hit: cur.hit, needs: area.min },
      type: null, encounter: null, loot: null, spot: null, summary: "No encounter"
    };
    if (!cur.hit) return out;
    const type = TYPES[cur.typeRoll];
    out.type = { roll: cur.typeRoll, name: type.name, text: type.text };
    if (cur.loot) { const L = cur.loot; out.loot = { roll: L.roll, name: L.name, text: L.text, use: L.use }; out.summary = `Loot: ${L.name}`; }
    if (cur.res) {
      const r = cur.res, w = r.w;
      out.encounter = {
        ok: r.ok, difficulty: TIERS[cur.tierIdx], total: r.total, label: r.label || null,
        theme: r.theme ? { name: r.theme.name, text: r.theme.text || "", style: r.theme.style } : null,
        window: { floor: w.floor, target: w.target, ceil: w.ceil, budgets: w.budgets.slice() },
        groups: r.groups.map(g => ({ count: g.count, xp: g.xp, monster: monsterJSON(g.monster) })),
        crowded: r.crowded, bodies: r.bodies
      };
      out.summary = r.ok ? r.groups.map(g => `${g.count}× ${g.monster.name}`).join(", ") + ` (${r.total.toLocaleString("en-US")} XP)` : "No fit";
    }
    if (cur.spot) { const p = cur.spot; out.spot = { roll: p.roll, name: p.name, short: p.short, text: p.text, effect: p.effect }; }
    return out;
  }

  function setBooks(list) { enabledBooks = new Set(list); }
  function getBooks() { return [...enabledBooks]; }

  root.Encounters = { XP, BUDGET, TIERS, GRACE, BOOKS, ZONES, GANGS, TYPES, HOB_PRIMARY, AREAS, SPOT, LOOT, catalog, byName, missing,
    CROWD: 20, ZONE_KEYS, GANG_KEYS, BOOK_KEYS, partyBudget, windowFor, themesFor, resolve, build, setBooks, getBooks,
    roll, mulberry32, newSeed, hashSeed, encodeSeed, decodeSeed };
})(typeof window !== "undefined" ? window : globalThis);
