"""Build dist/index.html: one self-contained page with the engine and monster catalog inlined.
Also builds dist/encounters.js: the engine and catalog with no page, for other tools (Dungeon-Maker, the
command line, Node). Published on GitHub Pages with the page.

Usage: python tools/build.py
"""
from pathlib import Path

root = Path(__file__).resolve().parent.parent
template = (root / "src" / "index.template.html").read_text(encoding="utf-8")
engine = (root / "src" / "engine.js").read_text(encoding="utf-8")
catalog = (root / "data" / "catalog.json").read_text(encoding="utf-8")

for mark in ("/*ENGINE*/", "/*AELDARA_CSS*/", "/*AELDARA_JS*/"):
    if mark not in template:
        raise SystemExit(f"Template is missing the {mark} placeholder.")

# The house style shared by Duckweed's D&D Tools (copies of Dungeon-Maker's aeldara.css and aeldara.js), inlined so the
# page stays one file. The page is in dist/, so its fonts are in ../fonts/.
aeldara_css = (root / "aeldara.css").read_text(encoding="utf-8").replace("url('fonts/", "url('../fonts/")
aeldara_js = (root / "aeldara.js").read_text(encoding="utf-8")
template = template.replace("/*AELDARA_CSS*/", aeldara_css).replace("/*AELDARA_JS*/", aeldara_js)

out = root / "dist" / "index.html"
out.parent.mkdir(exist_ok=True)
out.write_text(template.replace("/*ENGINE*/", "window.CATALOG = " + catalog + ";\n" + engine), encoding="utf-8")
print(f"Wrote {out.relative_to(root)} ({out.stat().st_size // 1024} KB)")

lib = root / "dist" / "encounters.js"
lib.write_text(
    "/* Encounter Roller, headless: the engine and monster catalog with no page. Built by tools/build.py.\n"
    " * Browser: <script src=\"encounters.js\"></script>, then window.Encounters.roll({...}).\n"
    " * Node: const E = require(\"./encounters.js\"); E.roll({...}). See README, Headless use.\n"
    " * Served from https://bmg50barrett.github.io/duckweeds-encounter-roller/dist/encounters.js */\n"
    "(function (g) {\n"
    "var prev = g.CATALOG;\n"
    "g.CATALOG = " + catalog.strip() + ";\n"
    + engine +
    "\nif (prev === undefined) delete g.CATALOG; else g.CATALOG = prev;\n"
    "if (typeof module === \"object\" && module.exports) module.exports = g.Encounters;\n"
    "})(typeof window !== \"undefined\" ? window : globalThis);\n",
    encoding="utf-8")
print(f"Wrote {lib.relative_to(root)} ({lib.stat().st_size // 1024} KB)")
