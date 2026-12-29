"""Serveur local + navigateur mobile pour les tests OliWeight."""
import functools, http.server, json, os, threading
import pytest
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIX = os.path.join(ROOT, "tests", "fixtures")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


@pytest.fixture(scope="session")
def base_url():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_address[1]}"
    srv.shutdown()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        exe = os.environ.get("CHROME_PATH")
        b = p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
        yield b
        b.close()


# Mise à jour ponctuelle (menus refaits pour toutes, déc. 2026) : déjà « faite » dans les données de test,
# pour que les tests du comportement normal restent valables. test_banque la teste à part (fresh_fixture).
# formule-2023 : montée par étapes, testée à part (test_formule.py)
ONE_OFF_PATCHES = ["menus-refaits-2026-12", "formule-2023"]


def fresh_fixture(name):
    with open(os.path.join(FIX, name), encoding="utf-8") as f:
        return json.load(f)


def fixture(name):
    d = fresh_fixture(name)
    if isinstance(d, dict):
        p = d.setdefault("meta", {}).setdefault("patches", [])
        p.extend(x for x in ONE_OFF_PATCHES if x not in p)
    return d


FAKE_CLOCK = """(() => {
  const D = Date, key = '__now';
  const base = new D(localStorage.getItem(key) || '%s').getTime(), start = D.now();
  class FD extends D {
    constructor(...a) { super(...(a.length ? a : [base + (D.now() - start)])); }
    static now() { return base + (D.now() - start); }
  }
  window.Date = FD;
})()"""


@pytest.fixture
def page(browser, base_url):
    """Page mobile (360x740) avec une horloge figée au jeudi 12 nov. 2026, 18 h."""
    ctx = browser.new_context(viewport={"width": 360, "height": 740}, device_scale_factor=2)
    ctx.add_init_script(FAKE_CLOCK % "2026-11-12T18:00:00")
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.errors = errors
    pg.goto(base_url + "/index.html")
    yield pg
    assert errors == [], errors
    ctx.close()


def load_state(pg, state, sync=None):
    pg.evaluate(
        "([d, s]) => { localStorage.clear(); localStorage.setItem('oliweight.v2', JSON.stringify(d));"
        " if (s) localStorage.setItem('oliweight.sync', JSON.stringify(s)); }",
        [state, sync],
    )
    pg.reload()
    pg.wait_for_timeout(300)


def state(pg):
    return pg.evaluate("JSON.parse(localStorage.getItem('oliweight.v2'))")


def open_meal(pg, i):
    """Déplie le repas i dans le fil de la journée et renvoie sa carte."""
    card = pg.locator(".meal-card").nth(i)
    if card.locator(".tl-body").is_hidden():
        card.locator("[data-open]").click()
    return pg.locator(".meal-card").nth(i)


def open_settings(page, sub):
    """Réglages › une sous-page (v3.19 : les réglages sont une liste, chaque ligne ouvre sa page)."""
    page.click("[data-screen=settings]")
    page.click(f"#setList [data-sub={sub}]")



def new_day(pg, iso):
    """Avance l'horloge du test et rouvre l'app (données gardées)."""
    pg.evaluate("t => localStorage.setItem('__now', t)", iso)
    pg.reload()
    pg.wait_for_timeout(300)


def onboard(pg, finish=True, until=None, later=False, **answers):
    """Remplit l'inscription page par page. Un champ caché n'est jamais rempli (comme pour la personne).
    until : s'arrête en arrivant sur cette page. S'arrête aussi sur une erreur. finish : ouvre l'app à la fin."""
    if pg.is_visible("#obStart"):
        pg.click("#obStart")
    for _ in range(9):
        if pg.is_visible("#obDone"):
            break
        if until and pg.is_visible(f"[data-ob={until}]"):
            return
        for k, v in answers.items():
            if k == "sante":
                for x in v:
                    if pg.is_visible(f"#obForm [data-pf=sante][value={x}]"):
                        pg.check(f"#obForm [data-pf=sante][value={x}]")
                continue
            if k == "mois":
                if pg.is_visible("#ob-bebeNaissance"):
                    pg.select_option("[data-ob=bebe] [data-pfm=a]", v[:4])
                    pg.select_option("#ob-bebeNaissance", v[5:])
                continue
            el = pg.locator(f"#ob-{k}")
            if el.is_visible():
                el.select_option(v) if el.evaluate("e => e.tagName") == "SELECT" else el.fill(v)
        pg.click("#obLater" if later and pg.is_visible("#obLater") else "#obNext")
        if pg.is_visible("#obErr") or pg.locator(".u-ask").count():
            return
    if finish:
        pg.click("#obDone")
