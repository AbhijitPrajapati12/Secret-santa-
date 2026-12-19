import re, sys
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8787"
SHOTS = "/tmp/shots/e2e"
results = []
errors = []

def check(name, fn):
    try:
        fn()
        results.append(("PASS", name))
    except Exception as e:
        results.append(("FAIL", f"{name}: {str(e).splitlines()[0][:200]}"))

def new_user(b):
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    pg = ctx.new_page()
    pg.on("console", lambda m: m.type == "error" and errors.append(f"[console] {m.text}"))
    pg.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
    pg.on("dialog", lambda d: (errors.append(f"[dialog] {d.message}"), d.dismiss()))
    return ctx, pg

NAMES = ["Abhijit", "Priya", "Rahul Sharma", "Neha", "Amit", "<img src=x onerror=alert(1)>"]
state = {}

with sync_playwright() as p:
    b = p.chromium.launch()
    hctx, host = new_user(b)
    hctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=BASE)

    def landing():
        host.goto(BASE)
        expect(host.get_by_text("Create a room")).to_be_visible()
        expect(host.get_by_text("Join a room")).to_be_visible()
        expect(host.get_by_text("How it works")).to_be_visible()
        w = host.evaluate("document.documentElement.scrollWidth")
        assert w <= 390, f"horizontal overflow: {w}px"
    check("Landing shows Create / Join / How it works, no horizontal overflow", landing)

    def create_validation():
        host.get_by_text("Create a room").click()
        cta = host.locator("button.cta")
        expect(cta).to_be_disabled()
        expect(cta).to_have_text("Name your room to start")
        host.fill("input[placeholder^='e.g.']", "Office Party 2026")
        expect(cta).to_have_text("Add 3 more names to start")
        host.fill("input[placeholder^='Type a name']", "Abhijit, Priya, Rahul Sharma")
        host.keyboard.press("Enter")
        expect(host.locator(".chips li")).to_have_count(3)
        expect(cta).to_be_enabled()
        expect(cta).to_have_text("Generate room for 3")
        host.fill("input[placeholder^='Type a name']", "priya")
        host.keyboard.press("Enter")
        expect(host.get_by_text("Duplicate names were skipped")).to_be_visible()
        expect(host.locator(".chips li")).to_have_count(3)
        host.fill("input[placeholder^='Type a name']", "Neha, Amit")
        host.keyboard.press("Enter")
        expect(host.locator(".chips li")).to_have_count(5)
        expect(cta).to_have_text("Generate room for 5")
        host.get_by_label("Remove Amit").click()
        host.get_by_label("Remove Neha").click()
        expect(host.locator(".chips li")).to_have_count(3)
        expect(cta).to_be_enabled()
        host.get_by_label("Remove Rahul Sharma").click()
        expect(cta).to_be_disabled()
        expect(cta).to_have_text("Add 1 more name to start")
        host.fill("input[placeholder^='Type a name']", "Neha")
        host.keyboard.press("Enter")
        host.fill("input[placeholder^='Type a name']", "Rahul Sharma")
        host.keyboard.press("Enter")
        host.fill("input[placeholder^='Type a name']", "Amit")
        host.locator("button.add-btn").click()
        host.fill("input[placeholder^='Type a name']", NAMES[5])
        host.keyboard.press("Enter")
        expect(host.locator(".chips li")).to_have_count(6)
        expect(cta).to_have_text("Generate room for 6")
        host.screenshot(path=f"{SHOTS}-01-create.png")
    check("Create form: room name required, min 3, odd allowed, dupes skipped, add/remove, paste list", create_validation)

    def back_nav():
        host.get_by_text("Back", exact=True).click()
        expect(host.get_by_text("Join a room")).to_be_visible()
        host.get_by_text("Create a room").click()
        # state kept? (component-level state persists while mounted)
        expect(host.locator(".chips li")).to_have_count(6)
    check("Back button returns to choices and keeps entered names", back_nav)

    def generate():
        host.locator("button.cta").click()
        host.wait_for_url(re.compile(r"/r/[a-z0-9]+/host#t="))
        state["room"] = re.search(r"/r/([a-z0-9]+)/host", host.url).group(1)
        state["hostUrl"] = host.url
        expect(host.locator("h1.title")).to_have_text("Office Party 2026")
        expect(host.get_by_text("Share invite")).to_be_visible()
        expect(host.get_by_text("Copy link only")).to_be_visible()
    check("Generate lands on host page with room name; Share invite shown before host draws", generate)

    def host_dropdown():
        expect(host.locator("#name option:not([value=''])")).to_have_count(6)
        expect(host.get_by_role("button", name="Reveal my Secret Santa")).to_be_disabled()
        assert host.locator("input#name").count() == 0, "name must not be a free-text input"
    check("Host: name is a dropdown of all participants; Reveal disabled until picked", host_dropdown)

    def host_reveal():
        host.select_option("#name", "Abhijit")
        host.get_by_text("Reveal my Secret Santa").click()
        expect(host.get_by_text("Unwrapping…")).to_be_visible()
        expect(host.locator(".giftee")).to_be_visible(timeout=5000)
        g = host.locator(".giftee").inner_text()
        assert g != "Abhijit" and g in NAMES, f"bad giftee {g}"
        state["Abhijit"] = g
        host.screenshot(path=f"{SHOTS}-02-host-reveal.png")
    check("Host picks name and reveals: animation then valid match", host_reveal)

    def invite():
        txt = host.locator("pre.invite").inner_text()
        assert "Office Party 2026" in txt and f"/r/{state['room']}" in txt
        for n in NAMES: assert n in txt, f"{n} missing from invite"
        host.get_by_text("Copy link only").click()
        expect(host.get_by_text("Copied", exact=True)).to_be_visible()
        clip = host.evaluate("navigator.clipboard.readText()")
        assert clip == f"{BASE}/r/{state['room']}", clip
    check("Invite text has room name, link, all names; Copy link works", invite)

    def xss_safe():
        chip = host.locator(".status li", has_text="<img src=x onerror=alert(1)>")
        expect(chip).to_be_visible()
        assert host.locator(".status img").count() == 0
    check("HTML in a name is shown as text, never executed", xss_safe)

    # Participant via link
    pctx, priya = new_user(b)
    def join_link():
        priya.goto(f"{BASE}/r/{state['room']}")
        expect(priya.locator("h1.title")).to_have_text("Office Party 2026")
        expect(priya.locator("#name option:not([value=''])")).to_have_count(6)
        priya.fill("#wishlist", "A cozy hoodie (M)")
        expect(priya.locator("#name option[value='Abhijit']")).to_be_disabled()  # host already drew
        priya.select_option("#name", "Priya")
        priya.get_by_text("Reveal my Secret Santa").click()
        expect(priya.locator(".giftee")).to_be_visible(timeout=5000)
        g = priya.locator(".giftee").inner_text()
        assert g != "Priya"
        state["Priya"] = g
        priya.screenshot(path=f"{SHOTS}-03-priya.png")
    check("Participant opens invite link, picks name (drawn names disabled), adds wishlist, reveals", join_link)

    def refresh_persists():
        priya.reload()
        expect(priya.locator(".giftee")).to_have_text(state["Priya"])
        assert priya.get_by_text("Unwrapping…").count() == 0
    check("Refresh keeps the result on that device (no re-animation)", refresh_persists)

    # Thief tries Priya's name on another device
    tctx, thief = new_user(b)
    def peek_blocked():
        thief.goto(f"{BASE}/r/{state['room']}")
        expect(thief.locator("#name option[value='Priya']")).to_be_disabled()
        expect(thief.locator("#name option[value='Priya']")).to_have_text("Priya (already drawn)")
        expect(thief.get_by_text("2/6 drawn")).to_be_visible()
        # Stale page: open before Priya drew → server still blocks it with a clear message
        stale_ctx, stale = new_user(b)
        stale.route("**/api/rooms/*", lambda route: route.fulfill(json={"roomName": "Office Party 2026", "participants": NAMES, "revealed": []}) if route.request.method == "GET" else route.continue_())
        stale.goto(f"{BASE}/r/{state['room']}")
        expect(stale.locator("#name option[value='Priya']")).to_be_enabled()  # stale list loaded
        stale.unroute("**/api/rooms/*")
        stale.select_option("#name", "Priya")
        stale.get_by_text("Reveal my Secret Santa").click()
        expect(stale.locator(".error")).to_have_text("Priya has already drawn their Secret Santa.")
        assert stale.locator(".giftee").count() == 0
        expect(stale.locator("#name option[value='Priya']")).to_be_disabled()  # list refreshed
        stale_ctx.close()
    check("Drawn names disabled for others; stale page still blocked by server and refreshes list", peek_blocked)

    def wishlist_flow():
        # Whoever drew Priya should see Priya's wishlist; Priya edits it, Santa sees the update
        santa = next(n for n in ["Abhijit"] if state[n] == "Priya") if state["Abhijit"] == "Priya" else None
        expect(priya.locator(".wish-title", has_text="Your wishlist")).to_be_visible()
        expect(priya.locator("#my-wishlist")).to_have_value("A cozy hoodie (M)")
        priya.fill("#my-wishlist", "A cozy hoodie (M)\nDark chocolate")
        priya.get_by_role("button", name="Save wishlist").click()
        expect(priya.get_by_role("button", name="Saved")).to_be_visible()
        if santa:  # host drew Priya → host page shows it after reload
            host.reload()
            expect(host.locator(".wish-text")).to_have_text("A cozy hoodie (M)\nDark chocolate")
        state["priyaWish"] = "A cozy hoodie (M)\nDark chocolate"
        priya.screenshot(path=f"{SHOTS}-05-wishlist.png", full_page=True)
    check("Wishlist typed before reveal is saved; editing after reveal works", wishlist_flow)

    # Join via code from landing
    rctx, rahul = new_user(b)
    def join_code():
        rahul.goto(BASE)
        rahul.get_by_text("Join a room").click()
        rahul.fill("input", "not a code!!")
        rahul.get_by_text("Continue").click()
        expect(rahul.locator(".error")).to_contain_text("Paste the invite link")
        rahul.fill("input", state["room"].upper())
        rahul.get_by_text("Continue").click()
        rahul.wait_for_url(f"{BASE}/r/{state['room']}")
        rahul.select_option("#name", "Rahul Sharma")
        rahul.get_by_text("Reveal my Secret Santa").click()
        expect(rahul.locator(".giftee")).to_be_visible(timeout=5000)
        state["Rahul Sharma"] = rahul.locator(".giftee").inner_text()
    check("Join via code (case-insensitive), garbage rejected, then pick name", join_code)

    def join_full_link():
        c, pg = new_user(b)
        pg.goto(BASE)
        pg.get_by_text("Join a room").click()
        pg.fill("input", f"  {BASE}/r/{state['room']}  ")
        pg.get_by_text("Continue").click()
        pg.wait_for_url(f"{BASE}/r/{state['room']}")
        pg.select_option("#name", "Neha"); pg.get_by_text("Reveal my Secret Santa").click()
        expect(pg.locator(".giftee")).to_be_visible(timeout=5000)
        state["Neha"] = pg.locator(".giftee").inner_text()
        c.close()
    check("Join a room via pasted full link", join_full_link)

    def remaining():
        for n in ["Amit", NAMES[5]]:
            c, pg = new_user(b)
            pg.goto(f"{BASE}/r/{state['room']}")
            pg.select_option("#name", n); pg.get_by_text("Reveal my Secret Santa").click()
            expect(pg.locator(".giftee")).to_be_visible(timeout=5000)
            state[n] = pg.locator(".giftee").inner_text()
            if state[n] == "Priya":
                expect(pg.locator(".wish-text")).to_have_text(state["priyaWish"])
                state["santaSawWish"] = True
            c.close()
        pairs = {n: state[n] for n in NAMES}
        assert all(k != v for k, v in pairs.items()), pairs
        assert sorted(pairs.values()) == sorted(NAMES), pairs
    check("All 6 revealed: valid assignment (no self, each person gifted once)", remaining)

    def santa_saw():
        who = [n for n in NAMES if state.get(n) == "Priya"]
        assert who, "nobody drew Priya?"
        if who[0] in ("Amit", NAMES[5]):
            assert state.get("santaSawWish"), "Priya's Santa did not see her wishlist"
        elif who[0] in ("Abhijit",):
            pass  # checked on host page in wishlist_flow
    check("Priya's Secret Santa sees her updated wishlist", santa_saw)

    def host_status():
        host.wait_for_timeout(5500)  # poll interval
        expect(host.locator(".status li", has=host.get_by_text("Drawn", exact=True))).to_have_count(6)
        expect(host.get_by_text("6/6 drawn")).to_be_visible()
        expect(host.locator(".status li", has_text="Priya").get_by_text("Wishlist", exact=True)).to_be_visible()
        expect(host.locator(".status li", has_text="Neha").get_by_text("No wishlist")).to_be_visible()
        expect(host.get_by_text("1/6 wishlists")).to_be_visible()
        assert "hoodie" not in host.locator(".status").inner_text(), "host must not see wishlist content"
        host.get_by_text("Copy wishlist reminder (5)").click()
        clip = host.evaluate("navigator.clipboard.readText()")
        assert "Neha" in clip and "Priya" not in clip and f"/r/{state['room']}" in clip, clip
        body = host.locator(".status").inner_text()
        assert "→" not in body
        host.screenshot(path=f"{SHOTS}-04-host-status.png", full_page=True)
    check("Host status: 6/6 drawn, wishlist yes/no per person (no content), reminder lists only missing names", host_status)

    def host_link_rules():
        c, pg = new_user(b)
        pg.goto(f"{BASE}/r/{state['room']}/host")
        expect(pg.get_by_text("Host link needed")).to_be_visible()
        pg.goto(state["hostUrl"])
        expect(pg.locator(".status li")).to_have_count(6)
        pg.goto(f"{BASE}/r/{state['room']}/host#t=wrong-token")
        expect(pg.locator(".error")).to_contain_text("Not authorised")
        c.close()
    check("Host page: needs token; works with host link; wrong token rejected", host_link_rules)

    def logo_home():
        c, pg = new_user(b)
        pg.goto(BASE)
        assert pg.locator("a.logo").count() == 0, "no logo needed on home"
        pg.goto(f"{BASE}/r/{state['room']}")
        expect(pg.locator("a.logo")).to_be_visible()
        pg.locator("a.logo").click()
        pg.wait_for_url(f"{BASE}/")
        expect(pg.get_by_text("Create a room")).to_be_visible()
        # host page: logo goes home, host link still works afterwards
        pg.goto(state["hostUrl"])
        pg.locator("a.logo").click()
        pg.wait_for_url(f"{BASE}/")
        pg.goto(f"{BASE}/r/{state['room']}/host")  # token remembered on this device
        expect(pg.locator(".status li")).to_have_count(6)
        # revealed person: result still there after going home and back
        c.close()
        priya.locator("a.logo").click()
        priya.wait_for_url(f"{BASE}/")
        priya.goto(f"{BASE}/r/{state['room']}")
        expect(priya.locator(".giftee")).to_have_text(state["Priya"])
    check("Logo on room pages goes home; nothing is lost going back", logo_home)

    def not_found():
        c, pg = new_user(b)
        pg.goto(f"{BASE}/r/nosuchroom9")
        expect(pg.get_by_text("Room not found")).to_be_visible()
        pg.goto(f"{BASE}/some/random/path")
        expect(pg.get_by_text("Create a room")).to_be_visible()
        c.close()
    check("Unknown room shows 'Room not found'; unknown path falls back to home", not_found)

    def browser_back():
        c, pg = new_user(b)
        pg.goto(BASE)
        pg.get_by_text("Join a room").click()
        pg.fill("input", state["room"]); pg.get_by_text("Continue").click()
        pg.wait_for_url(f"{BASE}/r/{state['room']}")
        pg.go_back()
        expect(pg.get_by_text("Create a room")).to_be_visible()
        c.close()
    check("Browser back button works after navigating to a room", browser_back)

    b.close()

print("\n".join(f"{s}  {n}" for s, n in results))
print(f"\n{sum(s=='PASS' for s,_ in results)}/{len(results)} passed")
real = [e for e in errors if "favicon" not in e]
print("Console/page errors:", real if real else "none")
