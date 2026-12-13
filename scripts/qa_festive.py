"""
The Christmas look's own QA walk (lib/festive, components/Festive*, TreeClock).

Run it the same way as qa.py, against a throwaway server:

    NEXT_PUBLIC_CLUB_LIVE=1 npx next build
    DATABASE_URL= SESSION_SECRET=qa NEXT_PUBLIC_CLUB_LIVE=1 npx next start -p 3177 &
    python3 scripts/qa_festive.py

The look is switched by the PHONE's date, so most checks run with the page's
clock moved (a Date shim injected before any script) — Dec 6 / Dec 7 / Dec 25 /
Dec 26 / Jan 6 / Jan 7 — rather than with the admin's preview switch, which is
checked on its own. Everything is pressed for real and read back off the page.
"""
import datetime
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import qa  # noqa: E402  (seeding, sign-in, tab helpers, the live-site guard)

from playwright.sync_api import sync_playwright  # noqa: E402

U = qa.U
TODAY = datetime.date.today().isoformat()
problems: list[str] = []


def check(label, ok, detail=""):
    print(f"  {'ok  ' if ok else 'FAIL'}  {label}{'' if ok else ' — ' + detail}")
    if not ok:
        problems.append(label)


SHIM = """(()=>{const off=new Date(%d,%d,%d,11,0).getTime()-Date.now();const R=Date;
 class D extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+off)} static now(){return R.now()+off}}
 window.Date=D;})()"""


def open_app(browser, name, *, date=None, preview=None, palette="dark", width=390,
             reduced=False, logs=()):
    """Sign in as `name` with the clock at `date` (y, m0, d) and the preview set."""
    c = browser.new_context(viewport={"width": width, "height": 844}, device_scale_factor=1,
                            color_scheme=palette, reduced_motion="reduce" if reduced else "no-preference")
    init = f"try{{localStorage.setItem('amacomp-palette','{palette}');"
    # A fresh context has empty storage, so "no preview" needs no write — and
    # must not clear one, or a reload would undo what the page itself stored.
    if preview:
        init += f"localStorage.setItem('amacomp-festive','{preview}');"
    init += "}catch(e){}"
    c.add_init_script(init)
    if date:
        c.add_init_script(SHIM % date)
    qa.jpost(c, "/api/session", {"name": name})
    for sport, km in logs:
        qa.jpost(c, "/api/activities", {"sport": sport, "occurredOn": TODAY, "km": km,
                                        "elevationM": None, "note": None})
    pg = c.new_page()
    errs: list[str] = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "418" in m.text else None)
    pg.goto(U, wait_until="networkidle")
    pg.wait_for_timeout(2200)
    # Season cards (champion, kickoff) cover the app — tap through them.
    for _ in range(8):
        if not pg.query_selector("[role=dialog]"):
            break
        pg.evaluate("()=>{const b=[...document.querySelectorAll('[role=dialog] button')]"
                    ".filter(e=>!e.disabled).pop(); b&&b.click()}")
        pg.wait_for_timeout(700)
    got = pg.query_selector("text=Got it")
    if got:
        got.click()
        pg.wait_for_timeout(300)
    return c, pg, errs


def festive(pg):
    return pg.evaluate("document.documentElement.getAttribute('data-festive')") == "xmas"


def to_this_week(pg):
    # A moved clock opens the Week tab on the server's week; step to the phone's.
    for _ in range(10):
        n = pg.locator('button[aria-label="Next week"]')
        if n.count() == 0 or n.is_disabled():
            break
        n.click()
        pg.wait_for_timeout(200)
    pg.evaluate("window.scrollTo(0,0)")
    pg.wait_for_timeout(300)


def overflow(pg):
    return pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")


def dates(browser):
    print("\n— it switches itself on and off by the date")
    for label, d, want in [("Sun Dec 6 (last day of S2)", (2026, 11, 6), False),
                           ("Mon Dec 7 (kickoff)", (2026, 11, 7), True),
                           ("Christmas Day", (2026, 11, 25), True),
                           ("Wed Jan 6 (Epiphany)", (2027, 0, 6), True),
                           ("Thu Jan 7", (2027, 0, 7), False)]:
        c, pg, errs = open_app(browser, "Philippe", date=d)
        check(f"{label}: {'on' if want else 'off'}", festive(pg) == want,
              f"data-festive={pg.evaluate('document.documentElement.getAttribute(`data-festive`)')}")
        flakes = pg.locator(".snowflake").count()
        check(f"{label}: snow {'falls' if want else 'is gone'}", (flakes > 0) == want, f"{flakes} flakes")
        check(f"{label}: no errors", not errs, "; ".join(errs[:2]))
        c.close()

    print("\n— the admin's preview overrides the date, on this phone only")
    c, pg, _ = open_app(browser, "Ryan", preview="on")
    check("preview On shows it before Dec 7", festive(pg))
    c.close()
    c, pg, _ = open_app(browser, "Ryan", date=(2026, 11, 25), preview="off")
    check("preview Off hides it on Christmas Day", not festive(pg))
    c.close()
    # "Today" outside the window, pinned, so this holds whatever day it's run on.
    c, pg, _ = open_app(browser, "Philippe", date=(2026, 10, 27))
    check("someone with no preview sees nothing on Nov 27", not festive(pg))
    c.close()

    print("\n— the switch itself")
    c, pg, _ = open_app(browser, "Ryan", date=(2026, 10, 27))
    pg.click('button[aria-label="Settings"]')
    pg.wait_for_timeout(700)
    check("admin has the Christmas look switch", pg.locator("text=Christmas look").count() == 1)
    pg.locator("button", has_text="On").last.click()
    pg.wait_for_timeout(500)
    check("pressing On turns it on at once", festive(pg))
    check("…and remembers it", pg.evaluate("localStorage.getItem('amacomp-festive')") == "on")
    pg.reload(wait_until="networkidle")
    pg.wait_for_timeout(1500)
    check("…across a reload, before React (ThemeScript)", festive(pg))
    pg.click('button[aria-label="Settings"]')
    pg.wait_for_timeout(700)
    pg.locator("button", has_text="Auto").last.click()
    pg.wait_for_timeout(500)
    check("Auto follows the date again (off on Nov 27)", not festive(pg))
    c.close()
    c, pg, _ = open_app(browser, "Jona", preview="on")
    pg.click('button[aria-label="Settings"]')
    pg.wait_for_timeout(700)
    check("a regular athlete has no switch", pg.locator("text=Christmas look").count() == 0)
    c.close()


def screens(browser):
    print("\n— every screen, both palettes, festive on")
    for pal in ("dark", "light"):
        c, pg, errs = open_app(browser, "Ryan", preview="on", palette=pal)
        for tab in ("WEEK", "BOARD", "RECORDS", "CLUB", "BETS"):
            pg.evaluate("window.scrollTo(0,0)")
            pg.evaluate(qa.TAB, tab)
            pg.wait_for_timeout(900)
            check(f"{pal} {tab}: nothing spills sideways", overflow(pg) <= 0, f"{overflow(pg)}px")
            check(f"{pal} {tab}: the nativity is at the foot", pg.locator('button[aria-label="The manger"]').count() == 1)
        pg.evaluate(qa.TAB, "WEEK")
        pg.wait_for_timeout(500)
        pg.click('button[aria-label="Settings"]')
        pg.wait_for_timeout(700)
        check(f"{pal} Settings opens", pg.locator("text=Christmas look").count() == 1)
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(400)
        check(f"{pal}: no errors on any screen", not errs, "; ".join(errs[:2]))
        c.close()

    print("\n— narrow phones")
    # Measured against the same screen without the look: at 320px the header
    # itself is a few pixels too wide (not Christmas's doing), so what's checked
    # is that the look adds nothing on top.
    for w in (320, 360, 375):
        c0, pg0, _ = open_app(browser, "Philippe", width=w)
        base_week = overflow(pg0)
        pg0.evaluate(qa.TAB, "BOARD")
        pg0.wait_for_timeout(900)
        base_board = overflow(pg0)
        c0.close()
        c, pg, errs = open_app(browser, "Philippe", preview="on", width=w)
        check(f"{w}px Week: the look adds no sideways spill", overflow(pg) <= max(0, base_week),
              f"{overflow(pg)}px vs {base_week}px without it")
        box = pg.locator('[role=img][aria-label*="points this week"]').bounding_box()
        check(f"{w}px: the snow globe fits", box is not None and box["x"] >= 0 and box["x"] + box["width"] <= w,
              str(box))
        pg.evaluate(qa.TAB, "BOARD")
        pg.wait_for_timeout(900)
        check(f"{w}px Board: the look adds no sideways spill", overflow(pg) <= max(0, base_board),
              f"{overflow(pg)}px vs {base_board}px without it")
        c.close()


def globe(browser):
    print("\n— the snow globe counts right")
    # Each bulb is 5 points; 20 bulbs is the quota.
    for name, logs in [("James", []), ("Davide", [("run", 6)]), ("Philippe", [("bike", 33), ("run", 4)])]:
        c, pg, errs = open_app(browser, name, preview="on", logs=logs)
        st = qa.state(c)
        me = st["me"]["id"]
        mine = [a for a in st["activities"] if a["athleteId"] == me and a["occurredOn"] >= _monday()]
        label = pg.locator('[role=img][aria-label*="points this week"]').get_attribute("aria-label") or ""
        pts = float(label.split(" of ")[0]) if " of " in label else -1
        lit = pg.evaluate("""()=>[...document.querySelectorAll('[role=img][aria-label*="points this week"] ellipse')]
            .filter(e=>e.getAttribute('class')==='xmas-bulb').length""")
        want = min(20, int(pts // 5 + 1e-9)) if pts >= 0 else -1
        check(f"{name} at {pts:g} pts: {want} bulbs lit", lit == want, f"{lit} lit ({len(mine)} sessions)")
        check(f"{name}: no errors", not errs, "; ".join(errs[:2]))
        c.close()
    c, pg, _ = open_app(browser, "Ryan", preview="on", logs=[("bike", 140)])
    lit = pg.evaluate("""()=>[...document.querySelectorAll('[role=img][aria-label*="points this week"] ellipse')]
        .filter(e=>e.getAttribute('class')==='xmas-bulb').length""")
    check("quota met: all 20 bulbs lit", lit == 20, f"{lit}")
    check("quota met: the glass sparkles", pg.locator('[role=img][aria-label*="points this week"] path.xmas-bulb').count() >= 4)
    check("quota met: the star blazes", pg.locator(".xmas-star-blaze").count() == 1)
    check("quota met: 'Quota met' under the globe", pg.locator("text=Quota met").count() >= 1)
    check("quota met: a gift beside Met", pg.locator("li span.eyebrow svg").count() >= 1)
    c.close()


def _monday():
    t = datetime.date.today()
    return (t - datetime.timedelta(days=t.weekday())).isoformat()


def dressing(browser):
    print("\n— the dressing")
    c, pg, _ = open_app(browser, "Ryan", preview="on")
    check("the cross beside the Bible box", pg.locator("text=I read the Bible today").locator("svg").count() == 1)
    check("the holly on the wordmark", pg.locator("h1 span[aria-hidden] svg").count() == 1)
    check("the tree beside Everyone", pg.locator("h2", has_text="Everyone").locator("svg").count() == 1)
    check("the background forest", pg.locator("svg.xmas-forest").count() == 1)
    vars_ = pg.evaluate("""()=>{const s=getComputedStyle(document.documentElement);
        return ['swim','bike','run','gym'].map(k=>s.getPropertyValue('--color-'+k).trim())}""")
    check("sports in Christmas colours (dark)", vars_ == ["#8fd3ff", "#3ddc84", "#ff4d5e", "#f2c94c"], str(vars_))
    check("no verses anywhere", pg.locator("text=/Luke|Matthew|Isaiah|John 3/").count() == 0)
    pg.evaluate(qa.TAB, "BOARD")
    pg.wait_for_timeout(1200)
    anim = pg.evaluate("getComputedStyle(document.querySelector('.lane-rope')).animationName")
    check("lane ropes are strings of lights", anim == "xmas-twinkle", anim)
    hats = pg.evaluate("""()=>[...document.querySelectorAll('.pixel-avatar')]
        .filter(e=>(e.innerHTML||e.getAttribute('src')||'').toLowerCase().includes('c6202c')).length""")
    figs = pg.locator(".pixel-avatar").count()
    check("every figure wears a Santa hat", figs > 0 and hats == figs, f"{hats}/{figs}")
    c.close()
    c, pg, _ = open_app(browser, "Ryan", date=(2027, 0, 7))
    pg.evaluate(qa.TAB, "BOARD")
    pg.wait_for_timeout(1200)
    hats = pg.evaluate("""()=>[...document.querySelectorAll('.pixel-avatar')]
        .filter(e=>(e.innerHTML||e.getAttribute('src')||'').toLowerCase().includes('c6202c')).length""")
    check("…and takes it off when it isn't Christmas", hats == 0, f"{hats} hats")
    c.close()

    print("\n— reduce motion")
    c, pg, _ = open_app(browser, "Ryan", preview="on", reduced=True)
    vis = pg.evaluate("getComputedStyle(document.querySelector('.snowfall')).display")
    check("no snowfall for reduce-motion", vis == "none", vis)
    c.close()


def eggs(browser):
    print("\n— the easter eggs")
    c, pg, errs = open_app(browser, "Ryan", preview="on")
    holly = pg.locator("h1 span[aria-hidden]")
    holly.click()
    holly.click()
    check("two taps on the holly: nothing yet", pg.locator(".xmas-sleigh").count() == 0)
    holly.click()
    pg.wait_for_timeout(300)
    check("three taps: the sleigh flies", pg.locator(".xmas-sleigh").count() == 1)
    check("…and the House rules didn't open under it", pg.locator('[role=dialog]').count() == 0)
    pg.locator('button[aria-label="The star"]').click(force=True)
    pg.wait_for_timeout(300)
    check("tap the star: Merry Christmas!", pg.locator("text=Merry Christmas!").count() == 1)
    pg.wait_for_timeout(4600)
    check("…which goes away again", pg.locator("text=Merry Christmas!").count() == 0)
    pg.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    pg.wait_for_timeout(300)
    pg.locator('button[aria-label="The manger"]').click(force=True)
    pg.wait_for_timeout(300)
    check("tap the stable: its star flares", pg.locator(".xmas-star-flare").count() == 1)
    check("a shooting star is in the sky", pg.locator(".xmas-shooting-star").count() == 1)
    check("no errors from any of it", not errs, "; ".join(errs[:2]))
    c.close()

    print("\n— the special days")
    c, pg, _ = open_app(browser, "Philippe", date=(2026, 11, 25))
    to_this_week(pg)
    check("Christmas Day: the banner", pg.locator("text=Merry Christmas").first.is_visible())
    check("Christmas Day: 'The 1st day of Christmas'", pg.locator("text=The 1st day of Christmas").count() == 1)
    c.close()
    c, pg, _ = open_app(browser, "Philippe", date=(2026, 11, 26))
    to_this_week(pg)
    check("Dec 26: no banner", pg.locator("span.stamp", has_text="Merry Christmas").count() == 0)
    check("Dec 26: 'The 2nd day of Christmas'", pg.locator("text=The 2nd day of Christmas").count() == 1)
    c.close()
    c, pg, _ = open_app(browser, "Philippe", date=(2027, 0, 6))
    check("Jan 6: the wise men", pg.locator("text=Epiphany").count() == 1)
    c.close()
    c, pg, _ = open_app(browser, "Philippe", date=(2026, 11, 10))
    check("an ordinary December day: 'Merry Christmas from AmaComp'",
          pg.locator("text=Merry Christmas from AmaComp").count() == 1)
    c.close()


def kickoff(browser):
    print("\n— the Season 3 kickoff card")
    c, pg = None, None
    cx = browser.new_context(viewport={"width": 390, "height": 844}, color_scheme="dark")
    cx.add_init_script(SHIM % (2026, 11, 7))
    qa.jpost(cx, "/api/session", {"name": "James"})
    pg = cx.new_page()
    pg.goto(U, wait_until="networkidle")
    pg.wait_for_timeout(2500)
    for _ in range(4):
        if pg.locator('[aria-label="Season 3 starts now"]').count():
            break
        nxt = pg.locator("text=On to Season 3")
        if nxt.count():
            nxt.click()
        pg.wait_for_timeout(1500)
    card = pg.locator('[aria-label="Season 3 starts now"]')
    check("Dec 7 opens on SEASON 3 STARTS NOW", card.count() == 1)
    if card.count():
        bg = card.evaluate("e=>getComputedStyle(e).backgroundColor")
        check("…on a winter-night pine, not the pool", bg == "rgb(10, 24, 17)", bg)
        check("…with snow on it", card.locator(".snowflake").count() > 0)
    cx.close()


def still_writes(browser):
    print("\n— logging still works with the look on")
    c, pg, errs = open_app(browser, "Ryan", preview="on")
    before = len(qa.state(c)["activities"])
    pg.evaluate("""()=>{const b=document.querySelector('[aria-label="Log a session"]'); if(b) b.click();}""")
    pg.wait_for_timeout(900)
    pg.evaluate(qa.HAS, "Run")
    pg.wait_for_timeout(300)
    pg.locator('input[inputmode="decimal"]').first.fill("5")
    pg.evaluate(qa.CLICK, "Add to the board")
    pg.wait_for_timeout(1800)
    check("log a session", len(qa.state(c)["activities"]) == before + 1)
    label = pg.locator('[role=img][aria-label*="points this week"]').get_attribute("aria-label") or ""
    check("the globe moved with it", label.startswith("20 of") or float(label.split(" of ")[0]) >= 20, label)
    check("no errors", not errs, "; ".join(errs[:2]))
    c.close()


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=qa.CHROME)
        qa.seed(b)
        for walk in (dates, screens, globe, dressing, eggs, kickoff, still_writes):
            walk(b)
        b.close()
    print("\n=== " + ("clean ===" if not problems else f"{len(problems)} failing ===\n  " + "\n  ".join(problems)))
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
