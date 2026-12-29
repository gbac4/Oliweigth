"""3.26.0 : sécurité santé (trois niveaux), accouchement récent, âge du bébé automatique. Données fictives.
Horloge des tests : jeudi 12 novembre 2026."""
import re

import pytest

from conftest import load_state, new_day, open_settings, state
from test_energy import base

NUM = re.compile(r"kcal|calorie|≈\s*\d\d", re.I)


def ev(page, x):
    return page.evaluate(x)


def bf(**p):
    return base(allaitement=True, allaitementType="exclusif", **p)


# ---------- niveau 2 : reins, diabète avec médicaments ----------
@pytest.mark.parametrize(
    "p,stable",
    [
        (dict(sante=["rein"]), True),
        (dict(sante=["diabete"], diabeteTraitement="oui"), True),
        (dict(sante=["diabete"]), True),  # sans réponse : prudence
        (dict(sante=["diabete"], diabeteTraitement="non"), False),
        (dict(sante=["hypertension", "anemie", "thyroide", "coeliaque"]), False),
        (dict(sante=["rein"], accordPro=True), False),
    ],
)
def test_levels(page, p, stable):
    load_state(page, base(**p))
    assert (ev(page, "energyBreakdown().deficit") == 0) is stable
    assert ("On garde ton poids stable" in page.inner_text("#banners")) is stable


def test_strictest_rule_wins(page):
    load_state(page, bf(bebeAge="0-6", sante=["rein"]))
    e = ev(page, "energyBreakdown()")
    assert e["deficit"] == 0 and e["lact"] == 540
    load_state(page, base(sante=["tca", "rein"], accordPro=True))
    assert ev(page, "careKey()") == "tca" and ev(page, "weeklyLoss()") == 0


def test_stable_mode_starts_from_current_weight_without_old_cut(page):
    d = base(sante=["rein"])
    d["settings"]["kcalAdjust"] = -200
    d["weights"] = [{"date": "2026-11-10", "kg": 100}]
    load_state(page, d)
    assert ev(page, "energyBreakdown().adj") == 0
    assert ev(page, "stabRange()") == [99, 101]
    assert state(page)["weights"] == d["weights"]


def test_agreement_unlocks_and_new_illness_resets_it(page):
    load_state(page, base(sante=["diabete"], diabeteTraitement="oui"))
    open_settings(page, "profil")
    assert page.is_hidden("#pf-targetWeight")
    page.select_option("#pf-accordPro", "oui")
    assert page.is_visible("#pf-targetWeight")
    page.check("[data-pf=sante][value=rein]")
    assert page.input_value("#pf-accordPro") == "non"
    page.select_option("#pf-accordPro", "oui")
    page.click("#profileSave")
    assert state(page)["profile"]["accordPro"] is True
    assert ev(page, "energyBreakdown().deficit") > 0


def test_agreement_is_forgotten_when_illness_removed(page):
    load_state(page, base(sante=["rein"], accordPro=True))
    open_settings(page, "profil")
    page.uncheck("#profileForm [data-pf=sante][value=rein]")
    page.click("#profileSave")
    assert state(page)["profile"]["accordPro"] is False


# ---------- niveau 1 : antécédents de troubles alimentaires ----------
def visible_text(page):
    return page.evaluate(
        """() => { const o = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const e = w.currentNode.parentElement;
          if (!e.closest('script,style,.chiffres') && (e.closest('option,details') || e.offsetParent)) o.push(w.currentNode.nodeValue); }
        return o.join('\\n') + [...document.querySelectorAll('optgroup')].map(g => g.label).join('\\n'); }"""
    )


def test_no_numbers_anywhere(page):
    load_state(page, base(sante=["tca"]))
    for s in ("today", "menus", "settings"):
        page.click(f"[data-screen={s}]")
        if s == "today":
            for i in range(page.locator("[data-open]").count()):
                page.locator("[data-open]").nth(i).click()
        if s == "menus":
            for t in ("shop", "recipes", "week"):
                page.click(f"[data-menutab={t}]")
                assert not NUM.search(visible_text(page)), (t, NUM.search(visible_text(page)))
        page.wait_for_timeout(100)
        t = visible_text(page)
        m = NUM.search(t)
        assert not m, (s, t[max(0, m.start() - 80) : m.end() + 40])
    open_settings(page, "profil")
    assert page.is_hidden("#pf-targetWeight") and page.is_hidden("#pf-objectif")
    assert "calories" not in page.inner_text("#profileForm")


def test_no_weigh_or_progress(page):
    d = base(sante=["tca"])
    d["settings"]["weighDay"] = 4  # jeudi : jour de pesée dans ce test
    load_state(page, d)
    assert page.is_hidden("[data-screen=weigh]") and page.is_hidden("[data-screen=progress]")
    b = page.inner_text("#banners")
    assert "pesée" not in b and "menus et des recettes" in b
    page.evaluate("goto('weigh')")
    assert page.is_visible("#today")
    assert page.locator(".tl-card").first.bounding_box()["width"] > 200  # plats lisibles
    assert ev(page, "screenOrder()") == ["today", "menus", "settings"]
    assert "Cuisine fermée" not in page.inner_text("#today")


def test_tca_cannot_be_unlocked_by_agreement(page):
    load_state(page, base(sante=["tca", "diabete"]))
    open_settings(page, "profil")
    assert page.is_hidden("#pf-accordPro")
    page.click("#profileSave")
    assert ev(page, "careKey()") == "tca"


def test_numbers_come_back_and_data_is_kept(page):
    d = base(sante=["tca"])
    d["weights"] = [{"date": "2026-11-02", "kg": 110}]
    load_state(page, d)
    open_settings(page, "profil")
    page.uncheck("#profileForm [data-pf=sante][value=tca]")
    page.click("#profileSave")
    page.click("[data-screen=today]")
    assert "kcal" in page.inner_text("#kcalRing") and "kcal" in page.inner_text("#todayMeals")
    assert state(page)["weights"] == d["weights"]


def test_sans_kcal_text(page):
    f = lambda t: page.evaluate("t => sansKcal(t)", t)
    assert f("Dîner · 770 kcal") == "Dîner"
    assert f("Saveurs (160 à 195 kcal) : matcha") == "Saveurs : matcha"
    assert f("Cuire 10 min. Environ 230 kcal. Servir chaud.") == "Cuire 10 min. Servir chaud."
    assert f("120 g de riz") == "120 g de riz"


# ---------- accouchement et âge du bébé ----------
def test_no_loss_until_end_of_next_month(page):
    for today, rest in (("2027-03-20", True), ("2027-04-30", True), ("2027-05-01", False)):
        got = page.evaluate("t => recentBirth({sexe:'F', bebeNaissance:'2027-03'}, t)", today)
        assert got is rest, today
    assert page.evaluate("recentBirth({sexe:'F', bebeNaissance:'2027-06'}, '2027-05-01')") is False


def test_baby_age_follows_the_calendar(page):
    a = lambda t: page.evaluate("t => babyAge({bebeNaissance:'2027-03', bebeAge:'0-6'}, t)", t)
    assert a("2027-09-30") == "0-6" and a("2027-10-01") == "7+"
    assert page.evaluate("babyAge({bebeAge:'7+'})") == "7+"


def test_recent_birth_without_breastfeeding(page):
    load_state(page, base(bebeNaissance="2026-10", accouche=True))
    assert ev(page, "energyBreakdown().deficit") == 0
    assert "après l’accouchement" in page.inner_text("#banners")


def test_end_of_rest_is_announced_once(page):
    load_state(page, bf(bebeNaissance="2026-10", bebeAge="0-6"))
    assert ev(page, "energyBreakdown().deficit") == 0
    new_day(page, "2026-12-01T09:00:00")
    assert ev(page, "energyBreakdown().deficit") > 0
    page.locator("[data-care-ok]").first.click()
    page.reload()
    assert page.locator("[data-care-ok]").count() == 0


def test_seven_months_changes_milk_and_tells_her(page):
    load_state(page, bf(bebeNaissance="2026-05", bebeAge="0-6"))
    assert ev(page, "energyBreakdown().lact") == 540
    new_day(page, "2026-12-01T09:00:00")
    assert ev(page, "energyBreakdown().lact") == 380
    assert "environ 7 mois" in page.inner_text("#banners")


def test_old_profile_is_asked_once_and_never_blocked(page):
    load_state(page, bf(bebeAge="0-6"))
    assert page.locator("[data-birth-no]").count() == 1
    open_settings(page, "profil")
    page.click("#profileSave")
    assert page.is_hidden("#profileErr")
    page.click("[data-screen=today]")
    page.click("[data-birth-no]")
    page.reload()
    assert page.locator("[data-birth-no]").count() == 0


def test_month_is_required_for_new_answers_and_saved(page):
    load_state(page, base())
    open_settings(page, "profil")
    page.select_option("#pf-accouche", "oui")
    page.click("#profileSave")
    assert "Mois de ton accouchement" in page.inner_text("#profileErr")
    page.select_option("#pf-bebeNaissance", "12")
    page.select_option("[data-fk=bebeNaissance] [data-pfm=a]", "2026")
    page.click("#profileSave")
    assert "futur" in page.inner_text("#profileErr")
    page.select_option("#pf-bebeNaissance", "11")
    page.click("#profileSave")
    p = state(page)["profile"]
    assert p["bebeNaissance"] == "2026-11" and p["accouche"] is True
