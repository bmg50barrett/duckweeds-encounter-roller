import json, re, sys, collections
src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src))
XP = {0:10, 0.125:25, 0.25:50, 0.5:100, 1:200, 2:450, 3:700, 4:1100, 5:1800, 6:2300, 7:2900, 8:3900, 9:5000, 10:5900,
      11:7200, 12:8400, 13:10000, 14:11500, 15:13000, 16:15000, 17:18000, 18:20000, 19:22000, 20:25000, 21:33000,
      22:41000, 23:50000, 24:62000, 25:75000, 26:90000, 27:105000, 28:120000, 29:135000, 30:155000}
def crs(c):
    return {0.125:"1/8", 0.25:"1/4", 0.5:"1/2"}.get(c, str(int(c)) if c == int(c) else str(c))
def slug(n):
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", n.lower().replace("'", ""))).strip("-")
rows = []
for a in d["items"]:
    s = a["system"]; det = s["details"]; f = a["flags"].get("ddbimporter", {})
    cr = det.get("cr")
    if cr is None or cr not in XP: continue
    t = det.get("type") or {}
    rows.append({
        "n": a["name"], "cr": crs(cr), "xp": XP[cr],
        "t": (t.get("value") or "").lower(), "st": (t.get("subtype") or "").lower(),
        "h": [x["type"] for x in (det.get("habitat") or {}).get("value", [])],
        "b": s["source"].get("book") or "", "r": s["source"].get("rules") or "",
        "leg": bool(f.get("isLegacy")), "id": f.get("id"),
    })
# Dedupe by name: 2024 rules first, then non-legacy, then anything.
rank = lambda r: (r["r"] == "2024", not r["leg"])
best = {}
for r in rows:
    k = r["n"].lower()
    if k not in best or rank(r) > rank(best[k]): best[k] = r
# Homebrew stays out, except the creatures a named roster uses (the Ankheg hive).
ROSTER_HOMEBREW = {"ankheg queen", "ankheg drone", "ankheg youngling", "ankheg broodling"}
best = {k: r for k, r in best.items() if r["b"] != "Homebrew" or k in ROSTER_HOMEBREW}
# Acquisitions Incorporated stays out too (Nick, 2026-12-16).
best = {k: r for k, r in best.items() if r["b"] != "AI"}
cat = sorted(best.values(), key=lambda r: r["n"])
for r in cat:
    r["u"] = f"{r['id']}-{slug(r['n'])}" if r["id"] else ""
    del r["id"], r["r"]
    if not r["leg"]: del r["leg"]
    if not r["st"]: del r["st"]
    if not r["h"]: del r["h"]
json.dump(cat, open(out, "w"), separators=(",", ":"))
print("raw", len(rows), "unique", len(cat))
print(collections.Counter(r["b"] for r in cat).most_common())
