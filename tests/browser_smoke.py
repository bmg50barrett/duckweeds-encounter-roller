"""Browser smoke test for dist/index.html (run tools/build.py first).

Checks: seeds replay a roll exactly (including rebuilds), Save Encounter enables only when
there is something to save, and the Roll button doesn't move while rolling.
Usage: pip install playwright && python tests/browser_smoke.py
Set CHROME=/path/to/chrome to use an installed Chrome instead of Playwright's Chromium.
"""
import asyncio, os, re, sys
from pathlib import Path
from playwright.async_api import async_playwright

PAGE = (Path(__file__).resolve().parent.parent / "dist" / "index.html").as_uri()
flat = lambda t: re.sub(r"\s+", " ", t)

async def main():
    failures = []
    async with async_playwright() as p:
        kw = {"executable_path": os.environ["CHROME"], "args": ["--no-sandbox"]} if os.environ.get("CHROME") else {}
        b = await p.chromium.launch(**kw)
        pg = await b.new_page(viewport={"width": 1000, "height": 1150})
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(PAGE)

        if not await pg.is_disabled("#saveEnc"):
            failures.append("Save Encounter should start disabled")

        await pg.click("#modeHex")  # (a first visit starts on Single encounter)
        await pg.select_option("#area", "4")
        for _ in range(60):
            await pg.click("#roll"); await pg.wait_for_timeout(1700)
            if await pg.query_selector("button[data-act=rebuild]"):
                break
        else:
            failures.append("never rolled a combat encounter")
        await pg.click("button[data-act=rebuild]"); await pg.wait_for_timeout(300)
        if await pg.is_disabled("#saveEnc"):
            failures.append("Save Encounter should be enabled after an encounter")
        seed, original = await pg.input_value("#seedText"), flat(await pg.inner_text("#result"))

        await pg.click("#addPc")
        await pg.click("#roll"); await pg.wait_for_timeout(1700)
        # the seed is in the Journal column, which starts folded on a narrow window
        if await pg.is_hidden("#seedText"):
            await pg.click("#col-journal .col-toggle"); await pg.wait_for_timeout(300)
        await pg.fill("#seedText", seed); await pg.click("#loadSeed"); await pg.wait_for_timeout(2200)
        if flat(await pg.inner_text("#result")) != original:
            failures.append("seed did not replay the same result")

        # Button stability: scroll down like a reader, click, check the button didn't move.
        moved = 0
        for _ in range(20):
            # the button is disabled while a result is revealed; a reader waits for it, so the test does too
            await pg.wait_for_function("!document.getElementById('roll').disabled")
            await pg.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
            await pg.wait_for_timeout(50)
            before = (await (await pg.query_selector("#roll")).bounding_box())["y"]
            await pg.click("#roll"); await pg.wait_for_timeout(100)
            after = (await (await pg.query_selector("#roll")).bounding_box())["y"]
            moved += before != after
            await pg.wait_for_timeout(1500)
        if moved:
            failures.append(f"Roll button moved {moved} times")

        # A link (#seed code) shows its encounter, and changes nothing the page keeps.
        kept = "JSON.stringify(Object.entries(localStorage).sort())"
        before = await pg.evaluate(kept)
        await pg.goto("about:blank"); await pg.goto(PAGE + "#" + seed); await pg.wait_for_timeout(2200)
        if flat(await pg.inner_text("#result")) != original:
            failures.append("a link did not open its encounter")
        if await pg.evaluate(kept) != before:
            failures.append("opening a link changed the page's own settings or log")
        if await pg.is_hidden("#linkNote"):
            failures.append("nothing says the encounter came from a link")
        await pg.click("#roll"); await pg.wait_for_timeout(1700)
        if await pg.is_visible("#linkNote") or "#" in pg.url:
            failures.append("a new roll should no longer be the link's")

        # Load by the seed leaves them alone too, and Share copies a link to what is on screen.
        await pg.wait_for_function("!document.getElementById('roll').disabled")
        before = await pg.evaluate(kept)
        await pg.evaluate("navigator.clipboard.writeText = async t => { window.copied = t; }")
        await pg.fill("#seedText", seed); await pg.click("#loadSeed"); await pg.wait_for_timeout(2200)
        if await pg.evaluate(kept) != before:
            failures.append("loading a seed changed the page's own settings or log")
        await pg.click("#share"); await pg.wait_for_timeout(200)
        if await pg.evaluate("window.copied") != "https://encounter.duckweed.dev/dist/#" + seed:
            failures.append("Share did not copy a link to the encounter")

        if errors:
            failures.append("page errors: " + "; ".join(errors))
        await b.close()
    print("\n".join(failures) if failures else "PASSED")
    sys.exit(1 if failures else 0)

asyncio.run(main())
