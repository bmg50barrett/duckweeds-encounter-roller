# Encounter Roller

A random encounter roller for hexcrawl travel in Aeldara, my homebrew D&D setting. It currently covers the Coville Region from *The Book Before the Banner*. More regions will follow.

The page is in the house style of Duckweed's D&D Tools, shared with [Dungeon Drafter](https://github.com/bmg50barrett/Dungeon-Maker) and the [Loot Generator](https://github.com/bmg50barrett/Loot-Generator): settings on the left in three columns that fold away like Dungeon Drafter's (**Party** for the characters and their XP budgets; **Encounter** for the mode and rolling settings; **Journal** for the Travel Log, Sources, and Tables and themes; the page remembers which are folded), the result on the right in a double gold frame, a top bar that links the three tools, and two themes, Parchment and Lamplight (remembered across the three tools). `aeldara.css`, `aeldara.js` and `fonts/` are copies of Dungeon-Maker's originals (change them there and copy them here); `tools/build.py` inlines the first two into `dist/index.html`, which takes its fonts from `fonts/` beside `dist/`. `node tests/style.test.js` checks the copies have not drifted (with a Dungeon-Maker folder beside this one).

Each time the party enters a hex, the roller makes up to four rolls:

1. **Encounter check (1d6)** against the area's danger. Wilderness triggers on a 6, Dangerous on 5-6, Treacherous on 4-6. (For an encounter with no check, use Single encounter mode.)
2. **What is it (2d6)** on the Coville Region table: hobgoblins, factions, plant life, wolves, loot, wildcats, fungus, magical, fiends and wizards.
3. **The encounter.** A themed group built to the party's XP budget, using the 2024 rules (budget per character, Low, Moderate or High, plus 10% grace). A 7 rolls the Coville Loot Table instead.
4. **Who spots who (1d4).** The side that gets spotted is Surprised and rolls Initiative with Disadvantage.

## Two modes

The switch on the second card picks the mode:

- **Hexploration** is the roller as it has always been: the party enters a hex, the area danger's d6 decides whether
  anything happens, and every hex goes in the Travel Log.
- **Habitats** come from D&D Beyond's tags in the catalog. For the creatures it lists none for, `data/habitats.json` fills
  them in (reviewed 2026-12-16; `tools/build.py` merges it, so a fresh catalog export doesn't wipe it). Rolls made on the
  page use them and say so with a trailing `.h3` in the seed code; older codes, and headless rolls unless `habitats: 3`,
  keep the habitats they were rolled with. A creature D&D Beyond lists for any habitat (a performer, a bandit) can turn up
  in all of them, underwater too: it is a template for the DM to fit to the place, with gills, say. Codes ending in `.h2`
  (rolled 2026-12-28 to 29) left land people out of the water; they still replay, but nothing rolls them now.
- **A group shares a habitat.** The creatures of a group (a pack, a leader's band, rivals, a swarm and its heart) have at
  least one habitat in common, and it is one that is on: with Desert and Hill on, a desert beast doesn't lead hill ones.
  With every habitat on, any one will do. Codes ending in `.h` (`habitats: true`, rolled before 2026-12-29) replay without this rule.
- **Habitats** and **Creature types** work in both modes. Every chip starts on; turn some off to keep them out (a
  mountain hex, say, with Underwater off). A creature can turn up if any of its habitats is on, and creatures with no
  habitat listed only when every habitat is on. All / None beside each heading turns them all on or off; with none
  on, Roll Encounter is greyed out until at least one is back on. Named rosters are not filtered by habitat.
- **Single encounter** (the mode a first visit starts in) has no hex, no encounter check and no theme. It rolls the
  Random encounter table (key `shapes`), a 2d6 of group shapes over every creature the **Creature types** and
  **Habitats** left on allow: 2 Rivals (two groups of different types that share a habitat), 3 Predator and prey,
  4 Elite pair, 5-6 Lone monster, 7-8 Pack, 9 Leader and band, 10 Mother and young, 11 Swarm with a heart (one real
  threat in a crowd of CR 1/4 or lower), 12 Wounded (a pack or band that starts at half hit points, or is fleeing).
  Older single-encounter seeds (with a theme, or Random monsters) still load and replay with it. It is not tied to a campaign: there is no Faction zone (or Bandit gang), and a single encounter is rolled in the
  `open` (No campaign) zone, where the campaign's named factions come out as plain versions with the same creatures (the
  bandit gangs become Deserters, Cutthroats, Cultist bandits and Backwoods clan; the Covenant becomes a Rival wizard).  The Creature types filter works in both modes. The Travel
  Log and the encounter-check table are hidden, Roll tables shows only the group shapes, and Save Encounter writes a
  plain note (theme and habitat, no campaign or vault links). Their seed codes load back into Single
  encounter mode.

## Using it

Open `dist/index.html` in Chrome or Edge. It's one self-contained file, so no server or install is needed.

- **Party.** Set each character's level. The budgets update as you go.
- **Encounter.** In the Encounter column, pick Hexploration or Single encounter, then the difficulties, area danger and theme. Then click **Roll Encounter**. Difficulty is chips like the ones below: each roll picks one of those turned on, evenly (from the seed, so the seed code keeps the tier picked and replays it). There is no faction zone: on the Countryside table the Secondary Faction result is a faction picked at random (zone `any` in the seed), and Bandit hideout's gang results a gang at random. Older seeds with a zone still replay with it.
- **Rebuild group** rerolls the creatures without changing the type. **Reroll the 2d6** or **Try Moderate/High** show up when nothing in a theme fits the budget.
- **Seeds.** Every roll has a seed, shown in the Seed field in the Journal column, beside **Copy** and **Load**. A seed captures the party, all the settings, the dice and any rebuilds, so loading it replays the exact same result.
- **Save Encounter** writes the encounter as an Obsidian note in my session beat format: Who, Where, Read Aloud, creatures with links, difficulty math and the seed. Opened as a local file, it uses the browser's Save As dialog.
- **Sources** controls which books the creature filters draw from. The 2025 and 2014 Monster Manuals, Monsters of the Multiverse and the 2014 basic monsters are on by default.

Settings and the travel log are kept in the browser's local storage.

## Headless use

The roller also works without the page, for other tools such as Dungeon-Maker. `python tools/build.py` writes
`dist/encounters.js`, the engine and catalog with no page, which loads in a browser (`<script src="encounters.js">`, then
`window.Encounters`) or in Node (`require("./dist/encounters.js")`). It holds the catalog.

One call makes a whole roll, with the same dice in the same order as the page:

```js
const r = Encounters.roll({ levels: [3, 3, 3, 3], difficulty: "moderate", area: "certain", zone: "dwarves", seed: 12345 });
Encounters.roll("C1.3-3-3-3.4100..f.abc123.r");   // replay a seed code from the page
```

Every option is optional: `levels`, `difficulty` (low, moderate, high), `area` (wilderness, dangerous, treacherous,
certain), `zone`, `gang`, `hex`, `books`, `seed` (a number up to 4294967295, or any text, which is hashed, so a caller can
seed from its own key like `"482910337:room-5"`) and `ops` (the page's buttons replayed in order: `r` rebuild group, `h`
harder, `e` easier, `t` reroll the 2d6). It returns plain JSON: `code` (the seed code that replays it, here or on the
page), `check`, `type`, `encounter` (theme, groups of creatures with CR, XP, source and link, the XP window), `loot`,
`spot` and a one-line `summary`. Seed codes from the page and from `roll` are interchangeable.

**Tables and creature types.** `table` picks the 2d6 table: `coville` (Countryside, the default) or a dungeon
table: `crypt` (Crypt or tomb), `underdark` (Underdark caverns), `hideout` (Bandit hideout, using the zone's gang),
`temple` (Fiendish temple), `lair` (Monster lair), `vault` (Arcane vault), `wilds` (Wilderness: any creature, best with an `env`) or `random` (Random monsters: no theme, one group of a single creature type, made for a `types` filter) or `shapes` (Random encounter, the group shapes Single encounter mode rolls). Dungeon tables have no loot result. `types`
keeps encounters to some creature types (like `["undead", "ooze"]`): every theme is filtered to them, and a 2d6 result
that can give none of them is rolled again. `env` (a habitat: arctic, coastal, desert, forest, grassland, hill,
mountain, planar, swamp, underdark, underwater or urban; or several, as a list or joined by `+`, like `["forest", "hill"]`
or `"forest+hill"`) keeps filtered themes to creatures that live in one of them; named rosters are not filtered. All three are in the seed code, as up to three more parts at the end
(`...<actions>.wilds.ooze+undead.swamp`, or `.forest+hill` for two environments), only when they are not the starting values, so older codes are unchanged. A
single encounter is `area: "certain"` with no hex. The page has
them too: **Theme** in the Encounter column, and **Creature types** below the log.

From the command line:

```
node tools/roll.js --levels 3,3,3,3 --difficulty moderate --area treacherous --zone dwarves
node tools/roll.js --area certain --seed 12345 --json
node tools/roll.js C1.3-3-3-3.4100..f.abc123.r
node tools/roll.js --table crypt --types undead,ooze --area certain
```

## Links

The page's address with a seed code after `#` opens that encounter, like
`https://encounter.duckweed.dev/dist/#C1.3-3-3-3.1100..f.abc123..shapes...h3`. Dungeon Drafter's rooms and Map Maker's hexes
link to theirs this way. A link shows the encounter as rolled and changes nothing the page keeps: your party, filters and
sources stay, the Travel Log gets no entry, and a line over the result says so. Rebuild group and the other buttons go on
with the link's own party, filters and books, and the address follows. Roll Encounter uses yours again. Pasting a seed code
(or a whole link) in the Seed field and pressing **Load** works the same way. The share button beside **Roll Encounter**
copies a link to the encounter on screen, with any rebuilds.

## Loot

Under a rolled encounter, **Roll loot** rolls its treasure with the Loot Generator: **Individual treasure** (pocket coins
for each creature group, by CR and count) or a **Treasure hoard** (one hoard by the highest CR, items by party level,
theme picked from the creatures). The party levels go across as they are, and the party level is their average, rounded
down. Loot is seeded from the encounter's seed code, so loading a seed and pressing Roll loot gives the same loot again;
Beasts, oozes and plants carry no coins, except in codes from before `.h3`.
Reroll loot rolls fresh, and rolling loot never changes the encounter. Save Encounter adds the loot to the note when it
has been rolled. The rules are in the Loot-Generator README (`Loot.forEncounter`).

The Loot Generator's `loot.js` is not copied into this repo. The page loads it from a copy of the Loot-Generator repo
beside this one (`../Loot-Generator/loot.js`), else from
https://loot.duckweed.dev/loot.js. Without either, Roll loot says it could not be reached.

## How encounters are built

The themes live in `src/engine.js`. There are two kinds:

- **Filter themes** (Fiend, Magical, Fungus, Plant Life, Wolves, Wildcats) pick from every matching creature in the catalog, by type, subtype, habitat and name. Unique villains, legacy duplicates and "variant" entries are excluded.
- **Roster themes** (the bandit gangs, Coville, the Erzmark, the Covenant, my vault hobgoblins) use named lists, looked up in the catalog.

Each theme has a style. In **leader** style, one big creature takes most of the budget and smaller followers fill the rest. **Pack** style uses many of one kind with an optional small alpha. **Solo** style uses one creature, or a pair if one isn't enough. The builder tries themes in random order, keeps the first that lands in the XP window, and picks at random among near-best results for variety. Groups over 20 creatures are treated as a poor fit and flagged.

## The monster catalog

`data/catalog.json` is built from a Foundry VTT export of my D&D Beyond monsters (the DDB Importer's monster compendium). It holds about 1,600 creatures, each with name, CR, XP, type, subtype, habitat, source book and D&D Beyond link. It contains no stat block text. Duplicates are resolved in favor of the 2024 version, then non-legacy entries.

To rebuild it after importing new books into Foundry:

```
python tools/extract_catalog.py path/to/fvtt-Actor-pack-...-monsters.json data/catalog.json
python tools/build.py
```

Keep raw exports out of the repo. `data/raw/` and `fvtt-*.json` are ignored.

The catalog is drawn from books I own. The repo is public and the roller is published on GitHub Pages so Dungeon-Maker can
load it: https://encounter.duckweed.dev/ opens the page (the root
`index.html` forwards to `dist/index.html`), and `.../dist/encounters.js` is the headless build. To publish, Settings,
Pages, Deploy from a branch, `main`, `/ (root)`. Pages serves whatever is committed in `dist/`, so run `python tools/build.py`
and commit before pushing.

## Developing

```
src/index.template.html   page markup, styles and UI script (has a /*ENGINE*/ placeholder)
src/engine.js             budgets, themes, rosters, dice tables, seed codes, the builder and Encounters.roll
data/catalog.json         monster catalog
tools/extract_catalog.py  Foundry export -> catalog
tools/build.py            inlines engine + catalog into dist/index.html, and writes dist/encounters.js (headless)
tools/roll.js             roll from the command line (uses dist/encounters.js)
tests/engine.test.js      every type, zone, gang and difficulty across five party setups
tests/roll.test.js        Encounters.roll replays 420 seed codes the page rolled (tests/pinned-seeds.json, and
                          tests/pinned-table-seeds.json with dungeon tables and type filters) the same way
tests/browser_smoke.py    seeds, Save Encounter state, Roll button stability
```

After changing anything in `src/` or `data/`, run `python tools/build.py`, then:

```
node tests/engine.test.js
node tests/roll.test.js
python tests/browser_smoke.py      # needs: pip install playwright
```

## Roadmap

- Support multiple Aeldara regions, each with its own 2d6 table, zones, rosters and loot table.
- Hex lookup: type a hex like K9 and pick up its danger, terrain and zone from the region map.
- Stronger creatures in the faction rosters for higher-level parties.
