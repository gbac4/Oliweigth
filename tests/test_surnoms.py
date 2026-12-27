"""v3.20 : surnom d'un plat (affiché partout, nom d'origine gardé en coulisses), noms des plats dans Courses,
« Pas cette semaine » en petit lien."""
from conftest import state
from test_regen import new_user

KOKI = "Koki et plantain mûr bouilli"


def first_supper(page):
    """Code et nom d'origine du souper de lundi de la semaine en cours."""
    return page.evaluate("(() => { const c = vPlan()[1][4]; return [c, vMeal(c).nom]; })()")


def test_surnom_is_display_only(page):
    new_user(page, "oui")
    page.evaluate(f"setSurnom({KOKI!r}, 'Koki maison'); save()")
    assert page.evaluate(f"mealName({{nom: {KOKI!r}}})") == "Koki maison"
    assert page.evaluate(f"surnomOf({KOKI.upper()!r})") == "Koki maison"  # même plat, autre casse
    # le reste de l'app garde le nom d'origine : temps long, indispensables, photo
    assert page.evaluate("DEFAULT_MEALS.B12.nom") == KOKI
    assert "koki" in page.evaluate("slugOf(DEFAULT_MEALS.B12.nom)")
    assert state(page)["surnoms"] == {page.evaluate(f"nrm({KOKI!r})"): {"s": "Koki maison", "o": KOKI}}


def test_empty_or_same_name_removes_surnom(page):
    new_user(page, "oui")
    page.evaluate(f"setSurnom({KOKI!r}, 'Koki maison'); setSurnom({KOKI!r}, '  '); save()")
    assert "surnoms" not in state(page)
    page.evaluate(f"setSurnom({KOKI!r}, 'koki ET plantain mûr bouilli'); save()")
    assert "surnoms" not in state(page)


def test_surnom_shows_everywhere_and_survives_reload(page):
    new_user(page, "oui")
    code, nom = first_supper(page)
    page.evaluate(f"setSurnom({nom!r}, 'Mon souper <b>du lundi</b>'); save()")
    page.reload()
    page.wait_for_timeout(300)
    page.click("[data-screen=menus]")
    page.wait_for_timeout(200)
    s = page.locator("#menuDays details.day-panel summary").first.inner_text()
    assert "Mon souper <b>du lundi</b>" in s  # texte, jamais du HTML
    page.evaluate("document.querySelectorAll('#menuDays details.day-panel')[0].open = true")
    assert "Mon souper" in page.inner_text("#menuDays .day-panel >> nth=0")
    page.click("[data-menutab=shop]")
    page.wait_for_timeout(200)
    assert "Mon souper" in page.inner_text("#shopList")
    page.click("[data-menutab=recipes]")
    page.fill("#rf-q", "mon souper")  # la recherche trouve aussi le surnom
    page.dispatch_event("#rf-q", "input")
    page.wait_for_timeout(200)
    assert page.locator("#recipeList details").count() >= 1


def test_rename_from_recipe_card_and_reset(page):
    new_user(page, "oui")
    page.click("[data-screen=menus]")
    page.click("[data-menutab=recipes]")
    page.fill("#rf-q", "koki")
    page.dispatch_event("#rf-q", "input")
    page.wait_for_timeout(200)
    card = page.locator("#recipeList details").first
    card.locator("summary").click()
    card.locator("[data-rename-open]").click()
    inp = card.locator("[data-rename-in]")
    assert inp.input_value() == KOKI
    inp.fill("Koki de maman")
    card.locator("[data-rename-save]").click()
    page.wait_for_timeout(200)
    assert "Nom changé partout" in page.inner_text("#toast")
    assert "Koki de maman" in page.inner_text("#recipeList")
    page.locator("#recipeList details summary").first.click()
    box = page.locator("#recipeList [data-rename]").first
    assert f"Nom d’origine : {KOKI}" in box.inner_text()
    box.locator("[data-rename-open]").click()
    page.locator("#recipeList [data-rename-reset]").first.click()
    page.wait_for_timeout(200)
    assert page.evaluate(f"surnomOf({KOKI!r})") == ""


def test_escape_cancels_and_enter_saves(page):
    new_user(page, "oui")
    page.click("[data-screen=menus]")
    page.click("[data-menutab=recipes]")
    page.locator("#recipeList details summary").first.click()
    box = page.locator("#recipeList [data-rename]").first
    nom = box.get_attribute("data-rename")
    box.locator("[data-rename-open]").click()
    page.keyboard.type("XYZ")
    page.keyboard.press("Escape")
    assert page.evaluate(f"surnomOf({nom!r})") == ""
    page.locator("#recipeList [data-rename] [data-rename-open]").first.click()
    page.locator("#recipeList [data-rename-in]").first.fill("Plat du test")
    page.keyboard.press("Enter")
    page.wait_for_timeout(200)
    assert page.evaluate(f"surnomOf({nom!r})") == "Plat du test"


def test_summary_tells_bertrand_the_original_name(page):
    new_user(page, "oui")
    page.evaluate(f"setSurnom({KOKI!r}, 'Koki maison'); save()")
    assert f"Surnoms des plats : Koki maison ({KOKI})" in page.evaluate("summaryText()")


def test_menus_details_edit_no_longer_renames(page):
    new_user(page, "oui")
    page.click("[data-screen=menus]")
    assert page.locator("#menuDays [data-menu-name]").count() == 0
    assert page.locator("#menuDays [data-menu-details]").count() > 0
    assert page.locator("#menuDays .meal-edit [data-rename-open]").count() > 0


def test_courses_show_dish_names_not_codes(page):
    new_user(page, "oui")
    page.evaluate("goto('menus'); setMenuTab('shop')")
    page.wait_for_timeout(200)
    txt = page.inner_text("#shopList")
    codes = page.evaluate("Object.keys(data.meals).filter(c => /^[A-Z]\\d+$/.test(c))")
    assert not any(f" {c} " in f" {txt} " for c in codes)  # plus de « P1 D2 »
    more = page.locator("#shopList [data-uses-more]")
    assert more.count() > 0
    line = more.first.locator("xpath=ancestor::div[contains(@class,'shop-line')]")
    ck = line.locator("[data-shop]")
    was = ck.is_checked()
    more.first.click()
    assert line.locator(".shop-uses").get_attribute("class").endswith("all")
    assert line.locator(".uses-all").is_visible()
    assert ck.is_checked() == was  # « +3 » ne coche pas l'article


def test_pas_cette_semaine_is_a_small_link(page):
    new_user(page, "oui")
    page.evaluate("goto('menus'); setMenuTab('shop')")
    page.wait_for_timeout(200)
    b = page.locator("#shopList .shop-away").first
    assert "link-btn" in b.get_attribute("class")
    st = b.evaluate("e => [getComputedStyle(e).textDecorationLine, getComputedStyle(e).fontSize]")
    assert st == ["underline", "12.5px"]
    box = b.bounding_box()
    assert box["height"] >= 44  # facile à toucher malgré la petite taille du texte
