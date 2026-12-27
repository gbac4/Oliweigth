"""v3.18 : nouveau style (ivoire, sauge, vert forêt), Aujourd'hui, Menus et Recettes."""
import re

from conftest import fixture, load_state

EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\u23E9-\u23FF]")


def loaded(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    page.wait_for_timeout(300)


def test_palette_and_light_titles(page):
    loaded(page)
    st = page.evaluate(
        """() => { const h1 = getComputedStyle(document.querySelector('#today h1')),
        h2 = getComputedStyle(document.querySelector('#today .section-head h2'));
        return {bg: getComputedStyle(document.body).backgroundColor, h1: h1.fontWeight, h1s: h1.fontSize,
                h2: h2.textTransform, h2c: h2.color, h2s: h2.fontSize}; }"""
    )
    assert st["bg"] == "rgb(245, 242, 234)"  # ivoire
    assert st["h1"] == "500" and st["h1s"] == "31px"  # grand titre léger
    assert st["h2"] == "uppercase" and st["h2c"] == "rgb(83, 107, 80)" and st["h2s"] == "12px"  # étiquette olive


def test_nav_uses_line_icons(page):
    loaded(page)
    nav = page.locator(".nav")
    assert nav.locator("svg").count() == 5
    assert not EMOJI.search(nav.inner_text())
    assert page.locator(".nav button.active").inner_text().strip() == "Aujourd’hui"


def test_today_banners_have_icons_not_emoji(page):
    loaded(page)  # profil incomplet + semaine prochaine prête (jeudi)
    b = page.locator("#banners")
    assert b.locator(".alert.banner").count() >= 2
    assert b.locator(".alert.banner svg.ico").count() == b.locator(".alert.banner").count()
    assert not EMOJI.search(b.inner_text())
    # le bouton reste dans le bandeau et ne prend plus toute la largeur
    w = page.evaluate("[document.querySelector('#banners .banner-body > button').offsetWidth, document.querySelector('#banners .alert').offsetWidth]")
    assert w[0] < w[1] * 0.8


def test_round_check_with_green_dot(page):
    loaded(page)
    card = page.locator(".meal-card").first
    chk = card.locator(".tl-check")
    box = chk.bounding_box()
    assert box["width"] >= 44 and box["height"] >= 44  # zone à toucher
    ring = page.evaluate("(() => { const s = getComputedStyle(document.querySelector('.meal-card .tl-check'), '::before'); return [s.width, s.borderRadius]; })()")
    assert ring == ["22px", "50%"]  # petit rond visible
    assert chk.locator("svg").count() == 0
    chk.click()
    page.wait_for_timeout(250)
    chk = page.locator(".meal-card").first.locator(".tl-check")
    assert "on" in chk.get_attribute("class") and chk.get_attribute("aria-pressed") == "true"
    dot = page.evaluate("getComputedStyle(document.querySelector('.meal-card .tl-check.on'), '::after').transform")
    assert dot in ("none", "matrix(1, 0, 0, 1, 0, 0)")  # point vert visible
    assert page.evaluate("JSON.parse(localStorage.getItem('oliweight.v2')).logs['2026-11-12'].meals['0'].status") == "done"


def test_meal_thumb_own_then_bank_then_icon(page):
    html = page.evaluate("mealThumb(DEFAULT_MEALS.B12)")
    assert 'class="thumb"' in html and "data/plats/koki-et-plantain-mur-bouilli.jpg" in html
    assert "thumb-ico" in page.evaluate("mealThumb({nom: 'Plat sans photo', ing: []})")
    own = page.evaluate("photoUrls['koki-et-plantain-mur-bouilli'] = 'blob:x'; mealThumb(DEFAULT_MEALS.B12)")
    assert 'src="blob:x"' in own and "data/plats" not in own
    # pas de photo « similaire » sans légende dans une vignette
    assert "<img" not in page.evaluate("mealThumb({nom: 'Mon poulet maison', ing: ['P:poulet']})")


def test_broken_bank_thumb_becomes_icon(page):
    gone = page.evaluate(
        """() => new Promise(res => { BANK_PHOTOS.add('plat-inexistant'); const d = document.createElement('div');
        d.innerHTML = mealThumb({nom: 'Plat inexistant', ing: []}); document.body.append(d);
        d.querySelector('img').loading = 'eager';
        setTimeout(() => res([!!d.querySelector('img'), !!d.querySelector('.thumb-ico')]), 1500); })"""
    )
    assert gone == [False, True]


def test_today_today_cards_show_thumb(page):
    loaded(page)
    assert page.locator(".meal-card .tl-open .thumb").count() == page.locator(".meal-card").count()


def test_menus_day_rows_and_meal_headers(page):
    loaded(page)
    page.click("[data-screen=menus]")
    page.wait_for_timeout(300)
    s = page.locator("#menuDays details.day-panel summary").first
    assert s.locator(".thumb").count() == 1
    assert s.locator("b").inner_text() == "Lundi 9"  # jour et date
    page.evaluate("document.querySelectorAll('#menuDays details.day-panel').forEach(d => d.open = true)")
    me = page.locator("#menuDays .meal-edit").first
    assert me.locator(".me-head .thumb").count() == 1 and me.locator(".me-name").inner_text()
    assert "P1" not in me.locator(".me-meta").inner_text()  # pas de code interne
    assert me.locator(".dish-photo").count() == 0  # liste légère : la grande photo reste dans Aujourd'hui et Recettes


def test_menu_title_follows_tab(page):
    loaded(page)
    page.click("[data-screen=menus]")
    for tab, title in [("shop", "Courses"), ("recipes", "Recettes"), ("week", "Menus")]:
        page.click(f"[data-menutab={tab}]")
        page.wait_for_timeout(200)
        assert page.inner_text("#menuTitle") == title
    assert not EMOJI.search(page.inner_text("#menus .seg"))


def test_recipe_filters_are_pills(page):
    loaded(page)
    page.click("[data-screen=menus]")
    page.click("[data-menutab=recipes]")
    page.wait_for_timeout(300)
    sel = page.locator("#rf-moment")
    assert sel.evaluate("s => s.options[s.selectedIndex].text") == "Moment"  # sans choix, la pastille dit son nom
    assert sel.evaluate("s => getComputedStyle(s).borderRadius") == "18px"
    page.select_option("#rf-moment", "P")
    page.wait_for_timeout(200)
    assert page.locator("#rf-moment").evaluate("s => getComputedStyle(s).backgroundColor") == "rgb(229, 233, 220)"  # sauge
    ck = page.locator("#rf-compat").bounding_box()
    assert ck["width"] <= 17 and ck["height"] <= 17  # case fine
    assert page.locator("#recipeList summary .thumb").count() > 0


def test_wide_screen_centered_column(browser, base_url):
    ctx = browser.new_context(viewport={"width": 1280, "height": 800})
    pg = ctx.new_page()
    pg.goto(base_url + "/index.html")
    load_state(pg, fixture("backup-v2.0.3.json"))  # hors accueil : la barre du bas est visible
    w = pg.evaluate("document.querySelector('main').getBoundingClientRect().width")
    assert 540 <= w <= 560
    nav = pg.evaluate("(() => { const b = document.querySelectorAll('.nav button'); return [b[0].getBoundingClientRect().left, b[4].getBoundingClientRect().right]; })()")
    assert nav[0] > 300 and nav[1] < 980  # boutons de la barre dans la colonne
    ctx.close()


def test_dark_mode_primary_button_readable(browser, base_url):
    ctx = browser.new_context(viewport={"width": 390, "height": 800}, color_scheme="dark")
    pg = ctx.new_page()
    pg.goto(base_url + "/index.html")
    pg.wait_for_timeout(300)
    c = pg.evaluate(
        """(() => { const b = document.createElement('button'); b.className = 'primary'; document.body.append(b);
        const s = getComputedStyle(b); return [s.backgroundColor, s.color]; })()"""
    )
    assert c == ["rgb(182, 211, 173)", "rgb(20, 32, 26)"]  # sauge clair, texte foncé
    ctx.close()
