"""Build dist/index.html: one self-contained page with the engine and monster catalog inlined.

Usage: python tools/build.py
"""
from pathlib import Path

root = Path(__file__).resolve().parent.parent
template = (root / "src" / "index.template.html").read_text(encoding="utf-8")
engine = (root / "src" / "engine.js").read_text(encoding="utf-8")
catalog = (root / "data" / "catalog.json").read_text(encoding="utf-8")

if "/*ENGINE*/" not in template:
    raise SystemExit("Template is missing the /*ENGINE*/ placeholder.")

out = root / "dist" / "index.html"
out.parent.mkdir(exist_ok=True)
out.write_text(template.replace("/*ENGINE*/", "window.CATALOG = " + catalog + ";\n" + engine), encoding="utf-8")
print(f"Wrote {out.relative_to(root)} ({out.stat().st_size // 1024} KB)")
