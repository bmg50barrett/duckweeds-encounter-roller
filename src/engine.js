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
  const BOOKS = [ // (labels carry the edition: 5e for 2014-era books, 5.5e for the 2024 rules; keys never change)
    ["MM 2024", "Monster Manual (5.5e)", true], ["MotM", "Monsters of the Multiverse (5e)", true],
    ["MM", "Monster Manual (5e)", true], ["SRD 5.1", "Basic monsters, SRD 5.1 (5e)", true],
    ["ToB1", "Tome of Beasts 1 (5e)", false], ["MCv1", "Monstrous Compendium Vol. 1: Spelljammer Creatures (5e)", false], ["MoDr", "Monsters of Drakkenheim (5e)", false],
    ["GGtR", "Guildmasters' Guide to Ravnica (5e)", false], ["EGtW", "Explorer's Guide to Wildemount (5e)", false],
    ["ERftLW", "Eberron: Rising from the Last War (5e)", false], ["SACoC", "Strixhaven: A Curriculum of Chaos (5e)", false],
    ["ToA", "Tomb of Annihilation (5e)", false], ["BGDiA", "Baldur's Gate: Descent into Avernus (5e)", false],
    ["SotDQ", "Shadow of the Dragon Queen (5e)", false], ["AI", "Acquisitions Incorporated (5e)", false], // (its creatures were taken out on 2026-12-16; the key stays so seed codes keep their book positions)
    ["BoET", "Book of Ebon Tides (5e)", false], ["AU", "Arcana Unleashed (5.5e)", false]
    // (no Homebrew source: its creatures were taken out on 2026-12-16, except the hive ankhegs a named roster uses)
  ];
  let enabledBooks = new Set(BOOKS.filter(b => b[2]).map(b => b[0]));

  const DDB = "https://www.dndbeyond.com/monsters/";
  const VAULT = "obsidian://open?vault=Aeldara&file=" +
    encodeURIComponent("Campaigns/The Book Before the Banner/Monsters/Hobgoblin Warbands/");

  // ---------- Catalog ----------
  const byName = new Map();
  const catalog = (root.CATALOG || []).map(r => {
    const m = { name: r.n, cr: r.cr, xp: r.xp, type: r.t, sub: r.st || "", hab: r.h || [], book: r.b, legacy: !!r.leg,
      url: r.u ? DDB + r.u : "", src: r.b, filled: r.hf || null };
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
  // Named one-offs from adventures and setting books (Nick's list, 2026-12-16): like UNIQUES, never out of a filter.
  const NAMED = new Set(["oma rattenfanger", "amrik vanthampur", "arkhan the cruel", "artus cimber", "ascendant vladimir von drakken", "asharra", "atropal", "aurelia", "auspicia dran", "bel", "belashyrra", "beledros witherbloom", "big linda", "bigger linda", "blackjack mel", "borborygmos", "captain ansom lang", "caradoc", "corrin delmaco", "crimson countess", "crokek'toeck", "crypt-starved vladimir von drakken", "dagdra deepforge", "demon lord akyishigal", "donaar blit'zen", "dr. everett freed, reanimator", "dragonbait", "duke thalamra vanthampur", "eldrick runeweaver", "ferol sal", "fewmaster gholcag", "flabbergast", "galazeth prismari", "garra", "gideon lightward", "gildha duhn", "grunka", "haze regent lenore von kessel", "he who laughs last", "hew hackinstone", "high flamekeeper ophelia reed", "hulil lutan", "ishel", "isperia", "jarad vod savo", "jelayne", "jim darkmagic", "jimothy, beloved cryptid", "k'thriss drow'b", "kansaldi fire-eyes", "karkethzerethzerus, the sable despoiler", "king of feathers", "knight-captain theodore marshal", "krenko", "krull", "lady illmarrow", "lazav", "leedara", "lenore von kessel", "liara portyr", "lieutenant petra lang", "ligotti", "lohezet", "lord commander elias drexel", "lord soth", "lord of the hunt", "lorelei", "lucretia mathias", "madcap", "minazorond", "moonlit king", "mordakhesh", "mortlock vanthampur", "murgaxor", "mwaxanaré", "môrgæn", "nathaniel flint, pilgrimage leader", "nine-fingers keene", "niv-mizzet", "oak truestrike", "ogre lord buhfal ii", "old croaker", "omin dran", "onyx", "oracle of strixhaven", "oracs the enduring", "orvex ocrammas", "parson pellinost", "pendragon beestinger", "phoenix anvil", "portentia dran", "prophetess dran", "queen of night and magic", "queen of thieves", "queen of witches", "raegrin mau", "rak tulkhesh", "rakdos", "ras nsi", "reborn vladimir von drakken", "red ruin", "rilsa rael", "river, amethyst academy liaison", "rosie beestinger", "salida", "sekelok", "selang", "shadrix silverquill", "shago", "sken zabriss", "skr'a s'orsk", "smiler the defiler", "splugoth the returned", "sul khatesh", "sylvira savikas", "syndra silvane", "taisus", "tanazir quandrix", "thavius kreeg", "the duchess", "the lord of blades", "the whispered promise", "the world ender", "three earrings", "thurstwell vanthampur", "torogar steelfist", "traxigor", "trostani", "two dry cloaks", "ulder ravengard", "valindra shadowmantle", "velomachus lorehold", "venger", "viari", "virruza", "volothamp “volo” geddarm", "walnut dankgrass", "wersten kern", "withers", "xandala", "y'demi", "yinra emberwind", "zegana", "zindar"]);
  // env: an environment (a habitat, such as "forest" or "underdark"), or several joined by "+" ("forest+hill"). Filters
  // then keep only creatures of one of those habitats (or "any"); named lists are not touched.
  function resolve(sel, env) {
    const out = new Map();
    for (const part of sel) {
      if (part.names) {
        for (const n of part.names) { const m = byName.get(n.toLowerCase()); if (m) out.set(m.name, m); else missing.add(n); }
      } else {
        for (const m of filtered(part.filter, env)) out.set(m.name, m);
      }
    }
    return [...out.values()];
  }
  // A filter's creatures, kept for each set of books and environment: every 2d6 reroll and every room asks again, and
  // going through the whole catalog each time made a creature-type filter slow. Same creatures, same order, as before.
  let pool = null; // the catalog without legacy, variant and unique creatures (these never come out of a filter)
  const filterCache = new WeakMap();
  // Filled habitats (data/habitats.json, 2026-12-16) count only in rolls made with them on (seed code part "h"), so
  // older codes, and other tools until they opt in, keep the habitats they rolled with.
  // Level 2 (code part "h2", 2026-12-28) is the filled habitats, and "any" habitat no longer means underwater for land
  // people (see landFolk), so a sea has no bandits or performers in it. The page rolled this way for one day only: a creature of any
  // habitat is a template the DM fits to the place (a performer with gills). It stays so that h2 codes replay.
  // Level 3 (code part "h3", 2026-12-29, what the page rolls now) is the filled habitats, and a group keeps together: there is
  // one habitat, of those picked (every one, when none is), where all its creatures live. Before it, a pack or a leader's band
  // took any creatures the habitats let in, so desert and hill together could give a desert beast leading hill ones.
  let fullHab = 0;
  const habLevel = on => (on === 3 || on === 2 ? on : on ? 1 : 0);
  function useHabitats(on) { fullHab = habLevel(on); }
  const habOf = m => (fullHab && m.filled) || m.hab;
  // Humanoids that live anywhere but under water. Pirates stay (Nick, 2026-12-28: on open water they come by ship), and sea elves.
  const landFolk = m => m.type === "humanoid" && (m.filled || m.hab).includes("any") && !/^(pirate|sea elf)\b/i.test(m.name);
  // Whether an "any" creature may turn up in a habitat
  const anywhere = (m, env) => !(fullHab === 2 && env === "underwater" && landFolk(m));
  function filtered(f, env) {
    if (!pool) pool = catalog.filter(m => !(m.legacy || /variant/i.test(m.name) || UNIQUES.test(m.name) || NAMED.has(m.name.toLowerCase())));
    const key = [...enabledBooks].sort().join(",") + "|" + (env || "") + (fullHab ? "|h" + fullHab : "");
    let byKey = filterCache.get(f);
    if (!byKey) filterCache.set(f, byKey = new Map());
    let list = byKey.get(key);
    if (!list) {
      list = [];
      const envs = env ? env.split("+") : [];
      for (const m of pool) {
        if (!enabledBooks.has(m.book)) continue;
        if (f.t && !(Array.isArray(f.t) ? f.t.includes(m.type) : m.type === f.t)) continue;
        if (f.st && !f.st.test(m.sub)) continue;
        if (f.n && !f.n.test(m.name)) continue;
        if (f.not && f.not.test(m.name)) continue;
        const hab = habOf(m);
        if (f.h && !(hab.some(h => f.h.includes(h)) || (f.noHabOk && !hab.length))) continue;
        if (envs.length && !envs.some(e => hab.includes(e) || (hab.includes("any") && anywhere(m, e)))) continue;
        list.push(m);
      }
      byKey.set(key, list);
    }
    return list;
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
    hobgoblin: { name: "Hobgoblin", fallback: true },
    bandits: { name: "Bandits", gangs: true },
    coville: { name: "Coville", themes: [
      T("Coville road patrol", "leader", [N("Guard Captain", "Knight", "Warrior Veteran", "Priest")],
        [N("Guard", "Warrior Infantry", "Scout", "Priest Acolyte")],
        { text: "Coville's soldiers keeping the roads. Hostile only if given reason; often a parley." })
    ] },
    dwarves: { name: "Dwarves", themes: [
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
    covenant: { name: "Covenant", themes: COVENANT },
    // No campaign: the zone of a single encounter. Like neutral, but the campaign's own factions (the named bandit gangs, the
    // Covenant) come out as plain versions of themselves, same creatures, no names. Last in the list, so older seed codes
    // (whose zone digit is an index here) are unchanged.
    open: { name: "No campaign", fallback: true, open: true },
    // Any faction: Hexploration with no zone picked. The Secondary Faction result may be any faction (the Hobgoblins, a bandit
    // gang, Coville, the Erzmark side, the Covenant) and the gang results any gang. Last in the list, so older codes keep theirs.
    any: { name: "Any faction", any: true }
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

  // The campaign's named themes and their plain versions for the No campaign zone (same rosters, so the same creatures).
  const PLAIN = {
    "Kingless Company deserters": { name: "Deserters", text: "Former soldiers turned bandit. They still fight like an army." },
    "Red Pike cutthroats": { name: "Cutthroats", text: "True bandits and murderers. No parley unless the party looks like easy money." },
    "Black Mere Knaves": { name: "Cultist bandits", text: "Bandits who share occult beliefs. Their leader speaks for something unseen." },
    "Brackenlow kin": { name: "Backwoods clan", text: "Backwoods kin who viciously protect their land, with their half-wild hogs, badgers and dogs." },
    "Covenant agents": { name: "Rival wizard", text: "A wizard's operative and the hired hands who don't know who they really serve." },
    "Arcane wards": { name: "Arcane wards", text: "Animated guardians left to watch something someone wants kept hidden." }
  };
  const plainTheme = th => (PLAIN[th.name] ? Object.assign({}, th, PLAIN[th.name]) : th);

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
  // Each type's themes are made once, so the filters in them are the same objects every roll (and their creatures are kept).
  for (const t of Object.values(TYPES)) { const make = t.themes; let made = null; t.themes = () => made || (made = make()); }


  // ---------- Dungeon tables ----------
  // 2d6 tables for dungeons, used in place of the Countryside table (key coville, TYPES) when a roll names one. A table maps each
  // 2d6 result to a type like TYPES does. "gangs" types use the bandit gang (all four gangs unless the zone is bandits).
  // Dungeon tables have no loot result: loot in a dungeon is the dungeon's business (or Loot-Generator's).
  const row = (name, text, themes, extra) => Object.assign({ name, text, themes: () => themes }, extra || {});
  const typeTheme = (roll, i) => TYPES[roll].themes()[i];
  const DROW = ZONES.dwarves.themes[2], DUERGAR = ZONES.dwarves.themes[1];
  const ALL_GANGS = Object.values(GANGS).flatMap(g => g.themes);
  const SMALL_DEAD = N("Skeleton", "Zombie", "Warhorse Skeleton");
  const MID_DEAD = N("Ghoul", "Ghast", "Specter", "Shadow", "Ogre Zombie", "Minotaur Skeleton", "Flaming Skeleton", "Wight");
  const CULTISTS = N("Cultist", "Cultist Fanatic");

  const TABLES = {
    coville: { name: "Countryside", text: "The travel table for open country: factions, wildlife, loot and stranger things.", types: TYPES },
    wilds: { name: "Wilderness", text: "Any creatures at all, from the books switched on: turn habitats off to make it fit the place.", types: {
      2: row("Dragon", "A dragon.", [T("Dragon", "solo", [], [F({ t: "dragon", not: /dracolich|shadow dragon|pseudodragon/i })], { text: "A dragon, on the hunt or at home." })]),
      3: row("Giants", "Giants, or their smaller kin.", [T("Giants", "leader", [F({ t: "giant" })], [F({ t: "giant", not: /limb/i })], { text: "Giants and the lesser giants with them." })]),
      4: row("People", "People: raiders, soldiers, cultists, hunters.", [
        T("Bandits", "leader", [N("Bandit Captain", "Tough Boss", "Bandit Deceiver", "Berserker")], [N("Bandit", "Tough", "Scout")], { text: "Bandits, after whatever the party carries." }),
        T("Soldiers", "leader", [N("Guard Captain", "Knight", "Warrior Veteran")], [N("Guard", "Warrior Infantry", "Scout")], { text: "Soldiers on patrol, not always hostile." }),
        T("Cultists", "leader", [N("Cultist Fanatic", "Death Cultist", "Priest")], [N("Cultist")], { text: "Cultists on some errand they won't explain." }),
        T("Hunters", "leader", [N("Druid", "Scout Captain", "Warrior Veteran")], [N("Scout", "Mastiff", "Wolf")], { text: "Hunters and their animals, who know this ground well." }),
        T("Mercenaries", "leader", [N("Mage", "Gladiator", "Knight", "Warrior Veteran")], [N("Tough", "Spy", "Warrior Infantry")], { text: "Hired swords on someone's coin." })]),
      5: row("Beasts", "Animals.", [T("Beasts", "pack", [], [F({ t: "beast", not: /swarm/i })], { text: "Animals, hungry or frightened." })]),
      6: row("Monster", "A monster.", [T("Monster", "solo", [], [F({ t: "monstrosity" })], { text: "A single monster." })]),
      7: row("Hunters", "Something hunting.", [T("Hunting pack", "pack", [F({ t: "monstrosity" })], [F({ t: "beast", not: /swarm/i })],
        { text: "Beasts on the hunt, sometimes with something worse leading them." }), T("Beasts", "pack", [], [F({ t: "beast", not: /swarm/i })], { text: "Animals, hungry or frightened." })]),
      8: row("Monster and brood", "More than one monster.", [T("Monster and brood", "pack", [F({ t: "monstrosity" })], [F({ t: "monstrosity" })], { text: "A monster and its kind." })]),
      9: row("Fey and green things", "The fey, or plants that move.", [T("Fey and green things", "leader", [F({ t: ["fey", "plant"] })], [F({ t: ["fey", "plant"] })],
        { text: "Fey, or the plants that answer them." })]),
      10: row("Undead", "The dead.", [T("Undead", "leader", [F({ t: "undead" })], [F({ t: "undead" })], { text: "The dead, led by something that remembers more than the rest." })]),
      11: row("Strange things", "Elementals or aberrations.", [T("Strange things", "leader", [F({ t: ["elemental", "aberration"] })], [F({ t: ["elemental", "aberration"] })],
        { text: "Something from somewhere else." })]),
      12: row("Apex", "The most dangerous thing around.", [T("Apex", "solo", [], [F({ t: ["monstrosity", "dragon", "giant", "aberration"] })], { text: "A single, terrible creature." })])
    } },
    crypt: { name: "Crypt or tomb", text: "The restless dead, the things that feed on them, and the ones who raise them.", types: {
      2: row("Dread master", "Something old and terrible rules this place.", [T("Dread master", "leader",
        [F({ t: "undead", n: /vampire|mummy lord|death knight|skull lord|\blich\b|nightwalker|boneclaw|bodak|devourer|death tyrant/i, not: /spawn|familiar|mist|aspirant/i })],
        [F({ t: "undead", n: /skeleton|zombie|ghoul|ghast|wight|specter|shadow/i })], { requireLeader: true, text: "An undead master and the dead that serve it." })]),
      3: row("Cult of the dead", "Living worshippers tend the dead here.", [T("Cult of the dead", "leader",
        [N("Death Cultist", "Cultist Fanatic", "Priest", "Deathlock Mastermind", "Deathlock")], [CULTISTS, SMALL_DEAD, N("Ghoul", "Ogre Zombie")],
        { text: "Death cultists and the corpses they have raised." })]),
      4: row("Restless spirits", "The dead who never left.", [T("Restless spirits", "leader",
        [F({ t: "undead", n: /ghost|banshee|wraith|allip|poltergeist|specter|revenant/i, not: /sword/i })],
        [F({ t: "undead", n: /specter|shadow|poltergeist/i })], { text: "Spirits bound to the tomb, and the shadows that gather round them." })]),
      5: row("Ghouls", "Something has been eating the dead.", [T("Ghoul pack", "pack", [F({ t: "undead", n: /ghast/i })],
        [F({ t: "undead", n: /\bghoul\b|ghast/i, not: /lacedon|gravecaller/i })], { text: "Ghouls in the burial niches, hungry and patient." })]),
      6: row("Shambling dead", "The tomb's occupants are up and about.", [T("Shambling dead", "leader",
        [F({ t: "undead", n: /wight|ogre zombie|minotaur skeleton|flaming skeleton|beholder zombie/i, not: /deathlock/i })], [SMALL_DEAD, N("Ogre Zombie", "Minotaur Skeleton")],
        { text: "A stronger corpse leading the lesser dead." })]),
      7: row("Restless dead", "Skeletons and zombies, many of them.", [T("Restless dead", "pack", [N("Wight", "Ogre Zombie", "Minotaur Skeleton")], [SMALL_DEAD],
        { text: "The dead rise from their slabs as the party passes." }),
        T("Risen champions", "leader", [F({ t: "undead", n: /wight|revenant|wraith|flameskull|skeleton|zombie/i, not: /swarm|deathlock|beholder/i })],
          [N("Skeleton", "Zombie", "Ogre Zombie", "Minotaur Skeleton", "Flaming Skeleton")],
          { text: "Bigger dead leading the lesser, for a party that has outgrown plain skeletons." })]),
      8: row("Tomb vermin", "The living things that thrive in the dark.", [T("Tomb vermin", "pack", [],
        [F({ t: "beast", n: /\brat\b|\bbat\b|centipede|beetle|^spider$|giant spider|swarm of (rats|bats|insects)/i, not: /cranium/i })],
        { text: "Rats, bats and crawling things, disturbed from their nests." })]),
      9: row("Grave ooze", "Something slick and patient waits in the low places.", [T("Grave ooze", "solo", [],
        [F({ t: "ooze", not: /oblex|blob|psychic|tracker/i })], { text: "An ooze that has lived on what the dead leave behind." })]),
      10: row("Barrow wights", "Old warriors who will not lie down.", [T("Barrow wights", "leader",
        [N("Wight", "Sword Wraith Commander", "Deathlock Wight", "Wraith")], [N("Zombie", "Skeleton", "Sword Wraith Warrior", "Ghoul", "Ghast", "Specter", "Wight")],
        { text: "A wight and the warriors buried with it." })]),
      11: row("Mummy's tomb", "A sealed chamber, and what was sealed in it.", [T("Mummy's tomb", "leader",
        [F({ n: /mummy/i })], [N("Mummy", "Skeleton", "Zombie", "Swarm of Insects", "Ghoul", "Ghast", "Ogre Zombie")], { text: "A mummy, its servants and the curse that keeps them." })]),
      12: row("Vampire's lair", "Something here drinks blood.", [T("Vampire's lair", "leader",
        [F({ t: "undead", n: /vampire/i, not: /familiar|mist/i })], [N("Vampire Spawn", "Vampire Familiar", "Swarm of Bats", "Giant Bat", "Wolf")],
        { text: "A vampire, its spawn and the creatures of the night that answer it." })])
    } },
    underdark: { name: "Underdark caverns", text: "The deep places: drow, duergar, kuo-toa, fungus and worse.", types: {
      2: row("Mind flayers", "An illithid and its thralls.", [T("Mind flayer outpost", "leader", [N("Mind Flayer", "Mind Flayer Arcanist", "Ulitharid")],
        [N("Intellect Devourer", "Grimlock", "Quaggoth")], { requireLeader: true, text: "A mind flayer and the thralls whose minds it holds." })]),
      3: row("Drow", "A drow war party.", [DROW]),
      4: row("Duergar", "Duergar slavers or raiders.", [DUERGAR]),
      5: row("Kuo-toa", "Kuo-toa from a nearby shrine.", [T("Kuo-toa", "leader", [N("Kuo-toa Archpriest", "Kuo-toa Whip", "Kuo-toa Monitor")], [N("Kuo-toa")],
        { text: "Kuo-toa led by one of their mad priests." })]),
      6: row("Fungus", "A fungal grove.", [typeTheme(9, 0), typeTheme(9, 1)]),
      7: row("Cave hunters", "The predators of the deep.", [typeTheme(9, 2), T("Grimlock hunters", "pack", [N("Quaggoth", "Hook Horror")], [N("Grimlock")],
        { text: "Blind grimlocks hunting by sound and smell." })]),
      8: row("Cave vermin", "Small things in great numbers.", [T("Cave vermin", "pack", [],
        [F({ t: ["beast", "monstrosity"], h: ["underdark"], n: /rat|\bbat\b|spider|centipede|beetle|lizard|stirge|steeder|toad|darkmantle|piercer|grick/i, not: /cranium|phase|ancient/i })],
        { text: "The crawling, flapping life of the caves." })]),
      9: row("Ooze", "Something oozing through the cracks.", [T("Ooze", "solo", [], [F({ t: "ooze", h: ["underdark"], not: /oblex|blob/i })], { text: "An ooze in a low passage." })]),
      10: row("Aberrations", "Things that should not be.", [T("Aberrant things", "leader",
        [F({ t: "aberration", h: ["underdark"], not: /mind flayer|ulitharid|elder brain|neothelid|alhoon|aboleth|beholder|death tyrant/i })],
        [F({ t: "aberration", h: ["underdark"], not: /mind flayer|ulitharid|elder brain|neothelid|alhoon|aboleth|beholder|death tyrant/i })],
        { text: "Aberrations drawn to something in the stone." })]),
      11: row("Goblinoid warren", "Goblins who fled underground.", [T("Goblinoid warren", "leader", [N("Goblin Boss", "Bugbear Stalker", "Hobgoblin Captain", "Goblin Hexer")],
        [N("Goblin Warrior", "Bugbear Warrior", "Goblin Minion", "Hobgoblin Warrior")], { text: "A warren of goblins under a boss who rules by fear." })]),
      12: row("Deep terror", "Something enormous moves in the dark.", [T("Deep terror", "solo", [],
        [F({ t: ["monstrosity", "aberration", "dragon"], h: ["underdark"], n: /purple worm|umber hulk|behir|roper|beholder|death kiss|froghemoth|shadow dragon|spectator|gauth|otyugh|carrion crawler|hook horror|grell|cloaker/i })],
        { text: "One of the great hunters of the deep." })])
    } },
    hideout: { name: "Bandit hideout", text: "A gang's hideout: the gang, its guards and what it keeps.", types: {
      2: row("The boss", "The gang's leader, with bodyguards.", [T("The boss", "leader", [N("Bandit Captain", "Tough Boss", "Assassin", "Bandit Deceiver", "Warrior Veteran")],
        [N("Tough", "Bandit")], { requireLeader: true, text: "The boss and the toughs who keep the boss alive." })]),
      3: row("Hired spellcaster", "Someone the gang pays to do what swords can't.", [T("Hired spellcaster", "leader", [N("Mage", "Priest", "Cultist Fanatic", "Mage Apprentice")],
        [N("Tough", "Bandit", "Spy")], { requireLeader: true, text: "A caster for hire, and the gang members watching them." })]),
      4: row("Guard dogs", "The gang's dogs, and their handler.", [T("Guard dogs", "pack", [N("Bandit", "Scout")], [N("Mastiff", "Wolf")],
        { text: "Dogs kept hungry so they guard well." })]),
      5: row("Sentries", "Lookouts on watch.", [T("Sentries", "pack", [N("Bandit Captain", "Warrior Veteran")], [N("Bandit", "Scout")],
        { text: "Sentries, who will shout before they fight." })]),
      6: row("The gang", "Gang members at their business.", ALL_GANGS, { gangs: true }),
      7: row("The gang", "Gang members at their business.", ALL_GANGS, { gangs: true }),
      8: row("The gang", "Gang members at their business.", ALL_GANGS, { gangs: true }),
      9: row("Off duty", "Gang members at ease: dice, drink, sleep.", [T("Off duty", "pack", [N("Tough")], [N("Bandit", "Tough")],
        { text: "Caught off guard, mostly: half of them are not wearing armor." })]),
      10: row("Hired muscle", "Big help the gang has brought in.", [T("Hired muscle", "leader", [N("Berserker", "Ogre", "Warrior Veteran", "Gladiator")],
        [N("Tough", "Bandit")], { text: "Someone very large, paid to stand at a door." })]),
      11: row("The gang", "Gang members at their business.", ALL_GANGS, { gangs: true }),
      12: row("Something they keep caged", "The gang keeps a monster.", [T("Caged beast", "solo", [],
        [F({ t: ["monstrosity", "beast"], n: /owlbear|brown bear|basilisk|manticore|dire wolf|ankheg|displacer|giant boar|polar bear|cockatrice/i })],
        { text: "A beast the gang keeps for fights, or for getting rid of people." })])
    } },
    temple: { name: "Fiendish temple", text: "A temple to dark powers: cultists and the fiends they serve.", types: {
      2: row("High priest", "The temple's master.", [T("High priest", "leader", [N("Warlock of the Fiend", "Death Cultist", "Priest", "Cultist Fanatic")], [CULTISTS],
        { requireLeader: true, text: "The temple's high priest and the faithful." })]),
      3: row("Cultists", "Worshippers at their rites.", [T("Cultists", "leader", [N("Cultist Fanatic", "Priest")], [N("Cultist")], { text: "Cultists in the middle of something unholy." })]),
      4: row("Cultists", "Worshippers at their rites.", [T("Cultists", "leader", [N("Cultist Fanatic", "Priest")], [N("Cultist")], { text: "Cultists in the middle of something unholy." })]),
      5: row("Devils", "Devils, here on business.", [typeTheme(11, 1)]),
      6: row("Summoned", "A fiend the cult has called, and its summoners.", [T("Summoned", "leader", [F({ t: "fiend", not: /swarm/i })], [CULTISTS],
        { requireLeader: true, text: "A fiend newly summoned, its summoners still in the circle." })]),
      7: row("Demons", "Demons, loose in the temple.", [typeTheme(11, 0)]),
      8: row("Hell hounds", "Fiendish hounds guard the halls.", [T("Hell hounds", "pack", [N("Cultist Fanatic")], [F({ n: /hell hound/i })],
        { text: "Hounds of fire, and their keeper." })]),
      9: row("Temple guardians", "Things built or bound to guard the shrine.", [ZONES.covenant.themes[1], T("Gargoyles", "pack", [], [N("Gargoyle")],
        { text: "Gargoyles that are not statues." })]),
      10: row("Yugoloths", "Fiendish mercenaries.", [typeTheme(11, 2)]),
      11: row("Lesser fiends", "Imps, quasits and lesser filth.", [T("Lesser fiends", "pack", [], [F({ t: "fiend", n: /\bimp\b|quasit|lemure|manes|dretch|spined devil|nupperibo/i })],
        { text: "The small fiends that gather wherever big ones are worshipped." })]),
      12: row("Bound horror", "Something summoned too well.", [T("Bound horror", "solo", [], [F({ t: "fiend", not: /swarm/i })],
        { text: "A great fiend, bound here. The binding may not hold." })])
    } },
    lair: { name: "Monster lair", text: "A lair: beasts, monstrosities, giants, goblins and kobolds.", types: {
      2: row("Dragon", "A dragon has made this place its lair.", [T("Dragon", "solo", [], [F({ t: "dragon", not: /dracolich|shadow dragon|pseudodragon/i })],
        { text: "A dragon, at home." })]),
      3: row("Giants", "Giants, or their smaller kin.", [T("Giants", "leader", [F({ t: "giant" })], [F({ t: "giant", n: /ogre|troll/i, not: /limb/i })],
        { text: "Giants with their ogre and troll hangers-on." })]),
      4: row("Trolls and ogres", "Big, hungry and stupid.", [T("Trolls and ogres", "leader", [F({ t: "giant", n: /troll|ogre/i, not: /limb/i })],
        [N("Ogre", "Goblin Warrior", "Bugbear Warrior")], { text: "An ogre or troll and the goblins it bullies." })]),
      5: row("Beast den", "A den of animals.", [T("Beast den", "pack", [], [F({ t: "beast", h: LAND, not: /swarm/i })], { text: "Animals defending their den." })]),
      6: row("Kobold warren", "Kobolds and their traps.", [T("Kobold warren", "leader", [N("Kobold Dragonshield", "Kobold Scale Sorcerer", "Kobold Inventor", "Guard Drake")],
        [N("Kobold Warrior", "Winged Kobold")], { text: "Kobolds, many of them, and whatever they worship." })]),
      7: row("Monstrosity", "A monster's lair.", [T("Lone monster", "solo", [], [F({ t: "monstrosity", h: LAND })], { text: "A monster in its lair, with the bones of its meals." }),
        T("Monster and young", "pack", [F({ t: "monstrosity", h: LAND })], [F({ t: "monstrosity", h: LAND })], { text: "A monster and its brood." })]),
      8: row("Goblin squatters", "Goblins have moved in.", [T("Goblin squatters", "leader", [N("Goblin Boss", "Bugbear Stalker", "Goblin Hexer")],
        [N("Goblin Warrior", "Bugbear Warrior", "Goblin Minion")], { text: "Goblins who moved into somebody else's ruin." })]),
      9: row("Vermin", "Swarms and crawlers.", [T("Vermin", "pack", [], [F({ t: "beast", n: /swarm|giant rat|giant centipede|giant spider|stirge/i, not: /cranium|quipper/i })],
        { text: "The place crawls." })]),
      10: row("Lycanthropes", "Shapechangers, hiding in plain sight.", [T("Lycanthropes", "leader", [F({ n: /^were/i })], [N("Wolf", "Rat", "Giant Rat", "Boar", "Panther")],
        { text: "A lycanthrope and the animals that run with it." })]),
      11: row("Hag", "A hag's lair.", [T("Hag", "solo", [], [F({ n: /hag$/i, not: /sea|arch|annis|bheur/i })], { text: "A hag, and a bargain she wants to make." })]),
      12: row("Apex predator", "The thing everything else here is afraid of.", [T("Apex predator", "solo", [],
        [F({ t: ["monstrosity", "dragon"], n: /purple worm|behir|roc|remorhaz|chimera|manticore|wyvern|bulette|hydra|owlbear|gorgon/i })],
        { text: "The biggest thing in the lair." })])
    } },
    vault: { name: "Arcane vault", text: "A wizard's vault: guardians, constructs, elementals and rival wizards.", types: {
      2: row("The vault's master", "Whoever built this place is still here.", [T("The vault's master", "leader", [N("Archmage", "Mage")],
        [N("Animated Armor", "Homunculus", "Mage Apprentice", "Shield Guardian")], { requireLeader: true, text: "A mage, at home and not pleased." })]),
      3: row("Rival wizards", "Another wizard got here first.", [COVENANT[0]]),
      4: row("Golem", "A golem, still following its orders.", [T("Golem", "solo", [], [F({ t: "construct", n: /golem|shield guardian|helmed horror/i })], { text: "A golem that has waited a long time." })]),
      5: row("Arcane wards", "Animated guardians.", [COVENANT[1]]),
      6: row("Animated objects", "The furniture fights back.", [T("Animated objects", "pack", [], [F({ t: "construct", n: /animated/i })], { text: "Brooms, swords, rugs and armor, all moving." })]),
      7: row("Elemental breach", "A summoning gone wrong.", [typeTheme(10, 0)]),
      8: row("Mimics", "Not everything here is a chest.", [T("Mimics", "pack", [], [F({ n: /mimic/i })], { text: "Mimics, waiting to be opened." })]),
      9: row("Aberrant rift", "An experiment that opened onto somewhere else.", [typeTheme(10, 1)]),
      10: row("Clockwork", "Clockwork servants.", [T("Clockwork", "leader", [F({ t: "construct", n: /clockwork|modron/i })], [F({ t: "construct", n: /clockwork|modron/i })],
        { text: "Clockwork servants still keeping the vault." })]),
      11: row("Fey crossing", "A door to the Feywild.", [typeTheme(10, 2)]),
      12: row("Bound guardian", "Something powerful bound to guard the vault.", [T("Bound guardian", "solo", [],
        [F({ t: ["elemental", "celestial", "construct"], n: /invisible stalker|gargoyle|xorn|galeb|naga|sacred statue|shield guardian|clay golem|stone golem|iron golem|efreeti|djinni|dao|marid/i })],
        { text: "A guardian bound here by old magic." })])
    } },
    // Random monsters: no theme at all. Each row is a kind of group (a lone monster, a pack, a leader and its band) of any
    // creature type, one theme per type, so a creature-type filter picks among just those types.
    random: (() => {
      const kinds = ["aberration", "beast", "celestial", "construct", "dragon", "elemental", "fey", "fiend", "giant", "humanoid", "monstrosity", "ooze", "plant", "undead"];
      const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
      const lone = kinds.map(t => T(`${cap(t)}: lone monster`, "solo", [], [F({ t })], { text: `A single ${t}.` }));
      const pack = kinds.map(t => T(`${cap(t)}: pack`, "pack", [], [F({ t, not: /swarm/i })], { text: `A group of ${t}s of one kind.` }));
      const band = kinds.map(t => T(`${cap(t)}: leader and band`, "leader", [F({ t })], [F({ t })], { text: `A ${t} and the lesser ${t}s that follow it.` }));
      const r = (name, text, themes) => row(name, text, themes);
      return { name: "Random monsters", text: "Any creatures, no theme: turn creature types and habitats off to narrow it down.", types: {
        2: r("Lone monster", "A single creature.", lone), 3: r("Leader and band", "A leader and its followers.", band),
        4: r("Pack", "A group of one kind.", pack), 5: r("Pack", "A group of one kind.", pack), 6: r("Leader and band", "A leader and its followers.", band),
        7: r("Pack", "A group of one kind.", pack), 8: r("Leader and band", "A leader and its followers.", band), 9: r("Pack", "A group of one kind.", pack),
        10: r("Pack", "A group of one kind.", pack), 11: r("Leader and band", "A leader and its followers.", band), 12: r("Lone monster", "A single creature.", lone)
      } };
    })(),
    // Random encounter: Single encounter mode's table (2026-12-16; single seeds before it used Random monsters, which they
    // keep). Rows are group shapes over every creature the type and environment filters leave. The two-sided shapes
    // (rivals, predator and prey) and the mixed ones pick creatures that share a habitat. singleOnly: not a theme to pick.
    shapes: (() => {
      const kinds = ["aberration", "beast", "celestial", "construct", "dragon", "elemental", "fey", "fiend", "giant", "humanoid", "monstrosity", "ooze", "plant", "undead"];
      const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
      const all = [F({ not: /swarm/i })];
      const lone = kinds.map(t => T(`${cap(t)}: lone monster`, "solo", [], [F({ t })], { text: `A single ${t}.` }));
      const pack = kinds.map(t => T(`${cap(t)}: pack`, "pack", [], [F({ t, not: /swarm/i })], { text: `A group of ${t}s of one kind.` }));
      const band = kinds.map(t => T(`${cap(t)}: leader and band`, "leader", [F({ t })], [F({ t })], { text: `A ${t} and the lesser ${t}s that follow it.` }));
      const hurt = " They're already hurt: they start at half their hit points, or they're running from something bigger.";
      const wounded = [...kinds.map(t => T(`${cap(t)}: wounded pack`, "pack", [], [F({ t, not: /swarm/i })], { text: `A group of ${t}s of one kind.` + hurt })),
        ...kinds.map(t => T(`${cap(t)}: wounded band`, "leader", [F({ t })], [F({ t })], { text: `A ${t} and the lesser ${t}s that follow it.` + hurt }))];
      const brood = kinds.map(t => T(`${cap(t)}: mother and young`, "brood", [], [F({ t, not: /swarm/i })], { text: `A grown ${t} and its young.` }));
      const r = (name, text, themes) => row(name, text, themes);
      return { name: "Random encounter", singleOnly: true, text: "Any creatures in a group shape: turn creature types and habitats off to narrow it down.", types: {
        2: r("Rivals", "Two groups that hate each other.", [T("Rivals", "rivals", [], all, { needTwo: true, text: "Two groups at each other's throats. The party can side with one or wait it out." })]),
        3: r("Predator and prey", "A hunt already under way.", [T("Predator and prey", "prey", [], all, { text: "A predator and its prey, already fighting when the party arrives." })]),
        4: r("Elite pair", "Two strong creatures.", [T("Elite pair", "elite", [], all, { text: "Two strong creatures, and nothing else." })]),
        5: r("Lone monster", "A single creature.", lone), 6: r("Lone monster", "A single creature.", lone),
        7: r("Pack", "A group of one kind.", pack), 8: r("Pack", "A group of one kind.", pack),
        9: r("Leader and band", "A leader and its followers.", band),
        10: r("Mother and young", "A grown creature and its young.", brood),
        11: r("Swarm with a heart", "One real threat in a crowd of small ones.", [T("Swarm with a heart", "heart", [], all, { text: "One real threat, with a crowd of small creatures around it." })]),
        12: r("Wounded", "A group that's already hurt.", wounded)
      } };
    })()
  };
  const TABLE_KEYS = Object.keys(TABLES);
  const ENVIRONMENTS = ["arctic", "coastal", "desert", "forest", "grassland", "hill", "mountain", "planar", "swamp", "underdark", "underwater", "urban"];
  const CREATURE_TYPES = ["aberration", "beast", "celestial", "construct", "dragon", "elemental", "fey", "fiend", "giant", "humanoid", "monstrosity", "ooze", "plant", "undead"];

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

  function themesFor(typeRoll, zoneKey, gangKey, tableKey) {
    const out = themesForZone(typeRoll, zoneKey, gangKey, tableKey);
    return ZONES[zoneKey] && ZONES[zoneKey].open ? { themes: out.themes.map(plainTheme), label: null } : out;
  }
  function themesForZone(typeRoll, zoneKey, gangKey, tableKey) {
    const t = (TABLES[tableKey] || TABLES.coville).types[typeRoll];
    if (t.gangs) return zoneKey === "bandits" ? { themes: GANGS[gangKey].themes, label: "The gang: " + GANGS[gangKey].name } : { themes: t.themes(), label: null };
    if (t.noCombat) return { themes: [], label: null };
    if (!t.zoned) return { themes: t.themes(), label: null };
    const z = ZONES[zoneKey];
    if (z.any) return { themes: [...HOB_PRIMARY, ...Object.values(GANGS).flatMap(g => g.themes), ...Object.values(ZONES).flatMap(x => x.themes || [])], label: null };
    if (z.fallback) return { themes: HOB_PRIMARY, label: z.name + ": no secondary faction, so the Hobgoblins step in." };
    if (z.gangs) { const g = GANGS[gangKey]; return { themes: g.themes, label: "Secondary faction: " + g.name }; }
    return { themes: z.themes, label: "Secondary faction: " + z.name };
  }

  // ---------- Builder ----------
  const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
  const shuffle = (arr, rnd) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function fill(group, core, w, rnd, cap, th) {
    let total = group.reduce((s, c) => s + c.xp, 0);
    core = core.filter(joins(th, group)); // (followers live where the leader does)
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
      if (th.places) core = core.filter(joins(th, group));
      const opts = core.filter(c => total + cost(c) <= w.ceil);
      if (!opts.length) break;
      total += add(group, opts.sort((a, b) => cost(b) - cost(a))[0]);
    }
    return total;
  }

  // ---- Group shapes (the Random encounter table) ----
  // Habitats two creatures share ("any" goes with every habitat). Untagged creatures share none.
  const habsOf = m => m.hab.filter(h => h !== "any");
  const goesWith = (a, b) => a.hab.includes("any") && b.hab.some(h => anywhere(a, h)); // a lives anywhere, so also where b does
  const shares = (a, b) => goesWith(a, b) || goesWith(b, a) || habsOf(a).some(h => b.hab.includes(h));
  // The same for rolls that keep a group together (level 3, see useHabitats; th.places is set only then): which creatures can
  // join this group, so that one of the places picked is home to them all. Named rosters go together wherever they are, and a
  // creature with no habitat listed goes with any.
  const livesIn = (m, places) => { const h = habOf(m); return h.includes("any") ? places : places.filter(e => h.includes(e)); };
  const free = (th, m) => th.rostered.has(m) || !habOf(m).length;
  function joins(th, group) {
    if (!th.places) return () => true;
    const places = group.reduce((list, m) => (free(th, m) ? list : livesIn(m, list)), th.places);
    return m => free(th, m) || livesIn(m, places).length > 0;
  }
  const plural = m => (/s$/.test(m.name) ? m.name : /[^aeiou]y$/.test(m.name) ? m.name.slice(0, -1) + "ies" : m.name + "s").toLowerCase();
  const an = m => (/^[aeiou]/i.test(m.name) ? "an " : "a ") + m.name;
  const some = (m, n) => n > 1 ? plural(m) : an(m);
  const up = t => t.charAt(0).toUpperCase() + t.slice(1);
  // n of one kind, totalling between lo and hi XP, near aim, at most max bodies: [creature, n] or null.
  function kindFor(pool, lo, hi, aim, rnd, max) {
    const opts = [];
    for (const c of pool) {
      const n = Math.max(1, Math.min(max, Math.round(aim / c.xp)));
      if (c.xp * n >= lo && c.xp * n <= hi) opts.push([c, n]);
    }
    if (!opts.length) return null;
    const few = opts.filter(([, n]) => n <= 6);
    return pick(few.length ? few : opts, rnd);
  }
  function shapeAttempt(th, w, rnd) {
    const pool = th.coreList;
    const near = a => (th.places ? joins(th, [a]) : c => shares(a, c)); // the creatures that share a habitat with this one
    const out = (group, extra) => group.length ? Object.assign({ group, total: group.reduce((t, c) => t + c.xp, 0) }, extra) : null;
    if (th.style === "elite") {
      // two creatures, each about half the budget (the same kind twice, or two kinds that share a habitat)
      const first = pool.filter(c => c.xp >= w.target * 0.3 && c.xp <= w.ceil * 0.7);
      if (!first.length) return null;
      const a = pick(first, rnd), withA = near(a);
      const seconds = pool.filter(c => a.xp + c.xp >= w.floor && a.xp + c.xp <= w.ceil && c.xp >= a.xp / 2 && c.xp <= a.xp * 2 && (c === a || withA(c)));
      if (!seconds.length) return null;
      const others = seconds.filter(c => c !== a);
      const b = others.length && rnd() < 0.6 ? pick(others, rnd) : pick(seconds, rnd);
      return out([a, b], b === a ? {} : { text: `Two strong creatures, and nothing else: ${an(a)} and ${an(b)}.` });
    }
    if (th.style === "brood") {
      // one grown creature (half to three quarters of the budget) and 2 to 4 smaller ones of its type, sharing a habitat;
      // young that share a word of its name (Young Green Dragon, Green Dragon Wyrmling) come first
      const adults = pool.filter(c => c.xp >= w.target * 0.4 && c.xp <= w.ceil * 0.8);
      if (!adults.length) return null;
      const a = pick(adults, rnd), withA = near(a);
      const words = a.name.toLowerCase().split(/\s+/).filter(x => x.length > 3 && !/young|adult|ancient|giant|greater|lesser/.test(x));
      const small = pool.filter(c => c !== a && c.xp <= a.xp / 2 && (withA(c) || (!th.places && !a.hab.length)));
      const kin = small.filter(c => words.some(x => c.name.toLowerCase().includes(x)));
      const sub = a.sub ? small.filter(c => c.sub === a.sub) : [];
      const room = w.target - a.xp;
      for (const list of [kin, sub, small]) {
        const y = list.length && kindFor(list, w.floor - a.xp, w.ceil - a.xp, room, rnd, 4);
        if (y && y[1] >= 2) return out([a, ...Array(y[1]).fill(y[0])],
          { text: list === kin ? `${up(an(a))} and its young.` : `${up(an(a))} and the smaller ${plural(y[0])} that keep close to it.` });
      }
      return null;
    }
    if (th.style === "heart") {
      // one creature worth a third to two thirds of the budget, and a crowd of CR 1/4 or lower that share its habitat
      const hearts = pool.filter(c => c.xp >= w.target * 0.25 && c.xp <= w.target * 0.7);
      if (!hearts.length) return null;
      const h = pick(hearts, rnd), withH = near(h);
      const tiny = pool.filter(c => c !== h && c.xp <= 50 && withH(c));
      const sameType = tiny.filter(c => c.type === h.type);
      const list = sameType.length && rnd() < 0.7 ? sameType : tiny;
      if (!list.length) return null;
      const m = pick(list, rnd);
      const n = Math.min(16, Math.floor((w.ceil - h.xp) / m.xp), Math.round((w.target - h.xp) / m.xp));
      if (n < 3) return null;
      return out([h, ...Array(n).fill(m)], { text: `One real threat, ${an(h)}, with a crowd of ${plural(m)} around it.` });
    }
    if (th.style === "prey") {
      // a predator (about 60% of the budget, in one to three bodies) fighting weaker prey that shares its habitat
      const p = kindFor(pool.filter(c => c.xp >= 50), w.target * 0.45, w.target * 0.75, w.target * 0.6, rnd, 3);
      if (!p) return null;
      const [pc, pn] = p, withP = near(pc);
      const preyPool = pool.filter(c => c !== pc && c.xp < pc.xp && withP(c));
      const beasts = preyPool.filter(c => c.type === "beast" || c.type === "humanoid");
      const left = w.target - pc.xp * pn;
      const q = kindFor(beasts.length && rnd() < 0.6 ? beasts : preyPool, w.floor - pc.xp * pn, w.ceil - pc.xp * pn, left, rnd, 6);
      if (!q) return null;
      return out([...Array(pn).fill(pc), ...Array(q[1]).fill(q[0])],
        { text: `${up(some(pc, pn))} attacking ${some(q[0], q[1])}, already fighting when the party arrives.` });
    }
    if (th.style === "rivals") {
      // two groups of different creature types, each about half the budget, that share a habitat
      const sideA = kindFor(pool, w.target * 0.35, w.target * 0.6, w.target / 2, rnd, 6);
      if (!sideA) return null;
      const [a, na] = sideA, withA = near(a);
      const bPool = pool.filter(c => c.type !== a.type && withA(c));
      const left = w.target - a.xp * na;
      const sideB = kindFor(bPool, w.floor - a.xp * na, w.ceil - a.xp * na, left, rnd, 6);
      if (!sideB) return null;
      const [b, bn] = sideB;
      return out([...Array(na).fill(a), ...Array(bn).fill(b)],
        { text: `Two groups at each other's throats: ${some(a, na)} and ${some(b, bn)}. The party can side with one or wait it out.` });
    }
    return undefined;
  }

  function attempt(th, w, rnd) {
    const shaped = shapeAttempt(th, w, rnd);
    if (shaped !== undefined) return shaped;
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
        return finish(group, fill(group, th.coreList, w, rnd, cost(choice), th));
      }
    } else {
      const alphas = th.leaderList.filter(c => cost(c) <= 0.5 * w.ceil);
      if (alphas.length && rnd() < 0.6) total += add(group, pick(alphas, rnd));
    }
    return finish(group, fill(group, th.coreList, w, rnd, 0, th));
  }
  const finish = (group, total) => (group.length ? { group, total } : null);

  const CROWD = 20; // more bodies than this counts as a poor fit (the roster needs stronger creatures)
  function score(res, w) {
    if (!res) return -Infinity;
    if (res.total < w.floor || res.total > w.ceil) return -1e6 - Math.abs(res.total - w.target);
    const crowd = res.group.length > CROWD ? 1e4 + res.group.length * 10 : 0;
    return -Math.abs(w.target - res.total) - res.group.length * w.target * 0.01 - crowd;
  }

  // With a creature-type filter (a list of types), only creatures of those types are used.
  function prepare(theme, types, env) {
    const keep = types && types.length ? list => list.filter(m => types.includes(m.type)) : list => list;
    const out = Object.assign({}, theme, { leaderList: keep(resolve(theme.leaders, env)), coreList: keep(resolve(theme.core, env)) });
    if (fullHab === 3) {
      out.places = env ? env.split("+") : ENVIRONMENTS;
      out.rostered = new Set([...theme.leaders, ...theme.core].filter(p => p.names).flatMap(p => p.names.map(n => byName.get(n.toLowerCase()))));
    }
    return out;
  }
  // What the filters leave, for a result that came up empty: the creatures this 2d6 result (and the whole table) could
  // still use with the creature types and environments picked, and how many each other type or environment would add.
  // { row, table } each { now, byType: { type: n }, byEnv: { env: n }, anyEnv: n }, n = distinct creatures.
  // minXp (optional) counts only creatures worth at least that much XP (the stronger ones, for a crowd).
  function availability(typeRoll, zoneKey, gangKey, tableKey, types, env, minXp) {
    const pool = (rolls, ty, en) => {
      const out = new Map();
      for (const r of rolls) {
        const t = (TABLES[tableKey] || TABLES.coville).types[r];
        if (!t || t.noCombat) continue;
        for (const th of themesFor(r, zoneKey, gangKey, tableKey).themes) {
          const p = prepare(th, ty, en);
          for (const m of [...p.leaderList, ...p.coreList]) if (!minXp || m.xp >= minXp) out.set(m.name, m);
        }
      }
      return [...out.values()];
    };
    const sum = rolls => {
      const byType = {}, byEnv = {};
      for (const m of pool(rolls, [], env)) byType[m.type] = (byType[m.type] || 0) + 1;
      for (const e of ENVIRONMENTS) byEnv[e] = pool(rolls, types, envKey([...(env ? env.split("+") : []), e])).length;
      return { now: pool(rolls, types, env).length, byType, byEnv, anyEnv: pool(rolls, types, "").length };
    };
    const all = Object.keys((TABLES[tableKey] || TABLES.coville).types).map(Number);
    return { row: sum([typeRoll]), table: sum(all) };
  }
  // Can a 2d6 result on this table give anything with this filter? (No combat, such as loot, always can.)
  function viable(typeRoll, zoneKey, gangKey, tableKey, types, env) {
    const t = (TABLES[tableKey] || TABLES.coville).types[typeRoll];
    if (t.noCombat) return true;
    return themesFor(typeRoll, zoneKey, gangKey, tableKey).themes.some(th => { const p = prepare(th, types, env);
      const kinds = list => new Set(list.map(m => m.type)).size;
      return th.needTwo ? (p.places ? p.places.some(e => kinds(p.coreList.filter(m => livesIn(m, [e]).length)) >= 2) : kinds(p.coreList) >= 2) : p.leaderList.length || p.coreList.length; });
  }

  // opts: table (a TABLES key; default the Countryside table, key coville), types (creature types to keep; default all), env (an
  // environment the filtered creatures must live in; default any).
  function build(typeRoll, zoneKey, gangKey, levels, tierIdx, rnd, opts) {
    rnd = rnd || Math.random;
    const o = opts || {};
    const w = windowFor(levels, tierIdx);
    const { themes, label } = themesFor(typeRoll, zoneKey, gangKey, o.table);
    if (!themes.length) return { ok: false, noCombat: true, w, label };
    let best = null, bestScore = -Infinity, bestTheme = null;
    for (const theme of shuffle(themes, rnd).map(th => prepare(th, o.types, o.env))) {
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
    if (best && best.text) bestTheme = Object.assign({}, bestTheme, { text: best.text });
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
  // Two more parts only when they are not the starting values, so older codes are unchanged:
  //   .<table>.<types>.<env>   a TABLES key (blank for Countryside, key coville), creature types joined by "+" (blank for all), and
  //   environments joined by "+" (blank for any; one environment reads as it always did)
  // Environments as one key: no repeats, in ENVIRONMENTS order, joined by "+" ("" for any), so the same set always gives
  // the same seed code and one environment stays the plain name it always was.
  function envKey(list) {
    const want = new Set((Array.isArray(list) ? list : String(list || "").split("+")).filter(Boolean));
    return ENVIRONMENTS.filter(k => want.has(k)).join("+");
  }
  function encodeSeed(s, seed, ops) {
    let mask = 0n; s.b.forEach(k => { const i = BOOK_KEYS.indexOf(k); if (i >= 0) mask |= 1n << BigInt(i); });
    const parts = ["C1", s.l.join("-"), `${s.a}${s.d}${ZONE_KEYS.indexOf(s.z)}${GANG_KEYS.indexOf(s.g)}`,
      s.x.replace(/[^A-Z0-9]/g, ""), mask.toString(36), seed.toString(36), ops.join("")];
    const table = s.t && s.t !== "coville" ? s.t : "", types = (s.y || []).join("+"), env = s.e || "";
    if (table || types || env || s.hf) parts.push(table);
    if (types || env || s.hf) parts.push(types);
    if (env || s.hf) parts.push(env);
    if (s.hf) parts.push(s.hf > 1 ? "h" + s.hf : "h"); // rolled with the filled habitats (h2 and h3: with a rule more, see habLevel)
    return parts.join(".");
  }
  function decodeSeed(str) {
    const parts = String(str).trim().split(".");
    if (parts.length < 7 || parts.length > 11 || parts[0] !== "C1" || (parts.length === 11 && !["h", "h2", "h3"].includes(parts[10]))) throw new Error("That doesn't look like a seed from this roller.");
    const t = parts[7] || "coville";
    if (!TABLES[t]) throw new Error(`The encounter table "${t}" in this seed is not one this roller has.`);
    const y = parts[8] ? parts[8].split("+") : [];
    if (y.some(k => !CREATURE_TYPES.includes(k))) throw new Error("The creature types in this seed are invalid.");
    const envs = parts[9] ? parts[9].split("+") : [];
    if (envs.some(k => !ENVIRONMENTS.includes(k))) throw new Error("The habitat in this seed is invalid.");
    const env = envKey(envs);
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
    return { s: { l, a: o[0], d: +o[1], z: ZONE_KEYS[+o[2]], g: GANG_KEYS[+o[3]], x: parts[3], b, t, y, e: env, hf: +(parts[10] || "").slice(1) || parts[10] === "h" }, seed, ops: [...parts[6]] };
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
  // t reroll the 2d6), table (a TABLES key: coville, the default, or a dungeon table such as crypt or underdark) and
  // types (creature types to keep, such as ["undead", "ooze"]; with a filter, a 2d6 result that can give nothing of those
  // types is rolled again) and env (an environment, such as forest or underdark: filtered themes keep to creatures that
  // live there; or a list of them, or "forest+hill": creatures from any of them). For a single encounter with no hex, use area "certain". Returns plain JSON; its "code" is the seed code that replays it, on the page or here.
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
    const t = o.table || "coville";
    if (!TABLES[t]) throw new Error(`Unknown table "${t}". Use one of: ${TABLE_KEYS.join(", ")}.`);
    const y = o.types ? [...new Set(o.types.map(k => String(k).toLowerCase()))].sort() : [];
    const bad = y.filter(k => !CREATURE_TYPES.includes(k));
    if (bad.length) throw new Error(`Unknown creature type ${bad.map(k => `"${k}"`).join(", ")}. Use: ${CREATURE_TYPES.join(", ")}.`);
    const envs = (Array.isArray(o.env) ? o.env : String(o.env || "").split(/[+,\s]+/)).map(k => String(k).toLowerCase()).filter(Boolean);
    const badEnv = envs.filter(k => !ENVIRONMENTS.includes(k));
    if (badEnv.length) throw new Error(`Unknown habitat ${badEnv.map(k => `"${k}"`).join(", ")}. Use one of: ${ENVIRONMENTS.join(", ")}.`);
    const env = envKey(envs);
    return { l, a, d, z, g, x: String(o.hex || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4), b, t, y, e: env, hf: o.habitats === 2 || o.habitats === 3 ? o.habitats : o.habitats === true };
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
    const keepHab = fullHab;
    enabledBooks = new Set(s.b); fullHab = habLevel(s.hf);
    try { return rollWith(s, seed, ops); } finally { enabledBooks = keepBooks; fullHab = keepHab; }
  }

  function rollWith(s, seed, ops) {
    const rnd = mulberry32(seed);
    const d = sides => 1 + Math.floor(rnd() * sides);
    const area = AREAS[s.a];
    const check = d(6);
    const cur = { check, hit: check >= area.min, tierIdx: s.d };
    const types = tableTypes(s.t);
    const opts = { table: s.t, types: s.y, env: s.e };
    const rollType = () => {
      cur.typeRoll = roll2d6(d, s);
      const type = types[cur.typeRoll];
      cur.res = null; cur.loot = null; cur.spot = null;
      if (!type.noCombat) cur.res = build(cur.typeRoll, s.z, s.g, s.l, cur.tierIdx, rnd, opts);
      else { const lr = d(6) + d(6); cur.loot = Object.assign({ roll: lr }, LOOT[lr]); }
      if (!type.noCombat) { const r3 = d(4); cur.spot = Object.assign({ roll: r3 }, SPOT.find(x => r3 >= x.range[0] && r3 <= x.range[1])); }
    };
    if (cur.hit) rollType();
    for (const op of ops) {
      if (!cur.hit) continue;
      const combat = !types[cur.typeRoll].noCombat;
      if (op === "r" && combat) cur.res = build(cur.typeRoll, s.z, s.g, s.l, cur.tierIdx, rnd, opts);
      if ((op === "h" || op === "e") && combat) {
        const t = cur.tierIdx + (op === "h" ? 1 : -1);
        if (t >= 0 && t <= 2) { cur.tierIdx = t; cur.res = build(cur.typeRoll, s.z, s.g, s.l, t, rnd, opts); }
      }
      if (op === "t") { cur.tierIdx = s.d; rollType(); }
    }
    return resultJSON(s, seed, ops, area, cur);
  }

  const tableTypes = key => (TABLES[key] || TABLES.coville).types;
  // The 2d6 of step 2, with the dice function d. With a creature-type filter, a result that can give nothing of those types
  // is rolled again (up to 40 times), so the encounter keeps to the filter.
  function roll2d6(d, s) {
    let r = d(6) + d(6), guard = 0;
    if ((s.y && s.y.length) || s.e) while (!viable(r, s.z, s.g, s.t, s.y, s.e) && ++guard < 40) r = d(6) + d(6);
    return r;
  }

  const monsterJSON = m => ({ name: m.name, cr: m.cr, xp: m.xp, type: m.type, subtype: m.sub, source: m.src, url: m.url, vault: !!m.vault });
  function resultJSON(s, seed, ops, area, cur) {
    const out = {
      code: encodeSeed(s, seed, ops), seed,
      settings: { levels: s.l.slice(), area: area.name, difficulty: TIERS[s.d], zone: s.z, gang: s.z === "bandits" ? s.g : null, hex: s.x, books: s.b.slice(),
        table: s.t || "coville", types: (s.y || []).slice(), env: s.e || null, envs: s.e ? s.e.split("+") : [] },
      check: { roll: cur.check, hit: cur.hit, needs: area.min },
      type: null, encounter: null, loot: null, spot: null, summary: "No encounter"
    };
    if (!cur.hit) return out;
    const type = tableTypes(s.t)[cur.typeRoll];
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
    roll, useHabitats, mulberry32, newSeed, hashSeed, encodeSeed, decodeSeed, TABLES, TABLE_KEYS, CREATURE_TYPES, ENVIRONMENTS, envKey, tableTypes, roll2d6, viable, themesFor, availability };
})(typeof window !== "undefined" ? window : globalThis);
