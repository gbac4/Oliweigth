"""3.25.0 : calories du lait (tables 2023), allaitement mixte et page des sources. Données fictives."""
from conftest import load_state, open_settings, state
from test_energy import base


def bf(kind="exclusif", age="0-6", **p):
    return base(allaitement=True, bebeAge=age, allaitementType=kind, **p)


def test_milk_energy_by_age_and_share(page):
    load_state(page, bf())
    got = page.evaluate(
        "['0-6','7+'].map(b => ['exclusif','partiel','moitie','biberon'].map(t => milkKcal({bebeAge:b, allaitementType:t})))"
    )
    assert got == [[540, 405, 270, 135], [380, 285, 190, 95]]
    assert page.evaluate("milkKcal({})") == 540  # réponse manquante : la valeur la plus prudente


def test_planned_loss_stays_under_2kg_per_month(page):
    load_state(page, bf())
    e = page.evaluate("energyBreakdown()")
    real_deficit = e["tdee"] + 540 - e["target"]
    assert real_deficit * 30.4 / 7700 <= 2.05


def test_mixed_feeding_choices_in_profile(page):
    load_state(page, bf("partiel"))
    open_settings(page, "profil")
    assert page.input_value("#pf-allaitementType") == "partiel"  # ancien choix gardé
    page.select_option("#pf-allaitementType", "moitie")
    page.click("#profileSave")
    assert state(page)["profile"]["allaitementType"] == "moitie"
    assert page.evaluate("energyBreakdown().lact") == 270


def test_notice_once_with_old_and_new_budget(page):
    load_state(page, bf())
    b = page.inner_text("#banners").replace("\u202f", " ").replace("\u00a0", " ")
    assert "de 2 370 à 2 580 kcal" in b
    page.click("[data-milk-ok]")
    page.reload()
    assert page.locator("[data-milk-ok]").count() == 0


def test_no_notice_without_breastfeeding(page):
    load_state(page, base(allaitement=False))
    assert page.locator("[data-milk-ok]").count() == 0


def test_sources_page_is_honest_and_links_are_safe(page):
    load_state(page, bf())
    open_settings(page, "sources")
    t = page.inner_text("[data-page=sources]")
    assert "Source publiée" in t and "Choix de l’app" in t and "n’ont pas évalué OliWeight" in t
    links = page.locator("#sourcesList a")
    assert links.count() >= 5
    for i in range(links.count()):
        assert links.nth(i).get_attribute("href").startswith("https://") and "noopener" in links.nth(i).get_attribute("rel")


# ---------- 3.29.0 : lait tiré ----------
def test_question_is_about_milk_not_container(page):
    load_state(page, bf())
    open_settings(page, "profil")
    t = page.inner_text("#profileForm")
    assert "Quel lait boit ton bébé ?" in t and "au sein ou tiré" in t and "je tire mon lait" in t
    assert "biberon" not in t


def test_mixed_feeding_is_checked_once(page):
    load_state(page, bf("biberon"))
    assert "Tu tires ton lait ?" in page.inner_text("#banners")
    page.click("[data-lait-ok]")
    page.reload()
    assert page.locator("[data-lait-ok]").count() == 0


def test_correcting_the_answer_raises_the_budget(page):
    load_state(page, bf("biberon"))
    before = page.evaluate("energyBreakdown().lact")
    open_settings(page, "profil")
    page.select_option("#pf-allaitementType", "exclusif")
    page.click("#profileSave")
    assert (before, page.evaluate("energyBreakdown().lact")) == (135, 540)
    page.click("[data-screen=today]")
    assert page.locator("[data-lait-ok]").count() == 0


def test_exclusive_is_not_bothered(page):
    load_state(page, bf())
    assert page.locator("[data-lait-ok]").count() == 0
