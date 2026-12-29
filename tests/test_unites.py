"""3.28.0 : kg ou livres, cm ou pieds-pouces. Les données restent en kg et en cm. Données fictives."""
import re

import pytest

from conftest import load_state, onboard, open_settings, state
from test_energy import base
from test_profile import new_phone


def lb(**p):
    d = base(**p)
    d["settings"]["uPoids"] = "lb"
    d["settings"]["uTaille"] = "ft"
    return d


def test_kg_by_default_and_equivalent_shown(page):
    load_state(page, base())
    page.click("[data-screen=weigh]")
    page.fill("#weightKg", "187")
    assert "187 kg = 412 lb" in page.inner_text("#weigh")


def test_switching_units_never_changes_data(page):
    d = base()
    d["weights"] = [{"date": "2026-11-02", "kg": 110.3}, {"date": "2026-11-09", "kg": 109.7}]
    load_state(page, d)
    before = state(page)
    for _ in range(3):
        open_settings(page, "profil")
        page.click("#profileForm [data-uset='uPoids:lb']")
        page.click("#profileForm [data-uset='uTaille:ft']")
        page.click("#profileSave")
        page.click("#profileForm [data-uset='uPoids:kg']")
        page.click("#profileForm [data-uset='uTaille:cm']")
        page.click("#profileSave")
        page.click("[data-screen=today]")
    after = state(page)
    assert after["weights"] == before["weights"]
    for k in ("startWeight", "targetWeight", "targetLoss"):
        assert float(after["settings"][k]) == float(before["settings"][k]), k
    assert after["profile"]["taille"] == before["profile"]["taille"]


def test_weighing_in_pounds_is_stored_in_kg(page):
    load_state(page, lb())
    page.click("[data-screen=weigh]")
    assert page.is_hidden("#weightKg")
    page.fill("#weigh [data-ualt=lb]", "250")
    assert "250,0 lb = 113,4 kg" in page.inner_text("#weigh")
    page.click("#addWeight")
    assert state(page)["weights"][-1]["kg"] == 113.4
    assert "250,0 lb" in page.inner_text("#weightHistory") and "kg" not in page.inner_text("#weightHistory")
    assert page.input_value("#weigh [data-ualt=lb]") == ""


def test_no_kg_left_on_screens_in_pounds(page):
    d = lb()
    d["weights"] = [{"date": f"2026-{m}", "kg": k} for m, k in (("10-12", 116), ("10-26", 114), ("11-09", 112))]
    d["settings"]["startDate"] = "2026-10-05"
    load_state(page, d)
    for s in ("today", "weigh", "progress"):
        page.click(f"[data-screen={s}]")
        t = page.evaluate("s => document.getElementById(s).textContent", s)
        t = t.replace("0,5 kg (environ 1 lb)", "")
        assert not re.search(r"\d\s?kg", t), (s, re.search(r".{40}\d\s?kg", t))
    assert "lb" in page.inner_text("#progress")
    page.evaluate("renderSettings()")
    assert "lb" in page.text_content("#sv-profil") and "lb/semaine" in page.text_content("label[for=targetLoss]")


def test_summary_for_bertrand_stays_in_kg(page):
    d = lb()
    d["weights"] = [{"date": "2026-11-09", "kg": 112}]
    load_state(page, d)
    t = page.evaluate("summaryText()")
    assert "112,0 kg" in t and " lb" not in t


def test_onboarding_in_pounds_and_feet(page):
    new_phone(page)
    onboard(page, until="corps", prenom="Awa", age="32", sexe="F")
    page.click("#obForm [data-uset='uTaille:ft']")
    page.click("[data-ob=corps] [data-uset='uPoids:lb']")
    page.fill("[data-ob=corps] [data-ualt=ft]", "5")
    page.fill("[data-ob=corps] [data-ualt=in]", "5")
    page.fill("[data-ob=corps] [data-ualt=lb]", "187")
    page.wait_for_timeout(50)
    page.reload()  # le brouillon garde la valeur et l'unité
    page.wait_for_timeout(300)
    assert page.input_value("[data-ob=corps] [data-ualt=lb]") == "187"
    onboard(page, until="objectif")
    page.fill("[data-ob=objectif] [data-ualt=lb]", "100")
    page.click("#obNext")
    assert "Le minimum sain est 111,4 lb" in page.inner_text("#obErr")
    page.click("#obErr button")
    assert page.input_value("[data-ob=objectif] [data-ualt=lb]") == "111.4"
    onboard(page)
    d = state(page)
    assert d["profile"]["taille"] == 165.1 and d["settings"]["startWeight"] == 84.82
    assert d["settings"]["targetWeight"] >= page.evaluate("healthyMin()")


def test_wrong_unit_is_asked_then_fixed(page):
    new_phone(page)
    onboard(page, until="bebe", prenom="Awa", age="32", sexe="F", taille="165", startWeight="187")
    assert page.is_visible("[data-ob=corps]")
    t = page.inner_text(".u-ask")
    assert "187 kg" in t and "livres" in t
    page.click(".u-ask [data-a=other]")
    assert page.is_visible("[data-ob=bebe]")
    assert page.evaluate("data.settings.uPoids") == "lb"
    assert float(page.input_value("#ob-startWeight")) == 84.82


def test_true_value_is_accepted_and_not_asked_again(page):
    new_phone(page)
    onboard(page, until="bebe", prenom="Awa", age="32", sexe="F", taille="165", startWeight="187")
    page.click(".u-ask [data-a=same]")
    assert page.is_visible("[data-ob=bebe]")
    page.click("#obBack")
    page.click("#obNext")
    assert page.is_visible("[data-ob=bebe]")
    assert float(page.input_value("#ob-startWeight")) == 187


@pytest.mark.parametrize(
    "unit,kg,prev,cm,ask",
    [
        ("kg", 187, 0, 165, True),
        ("kg", 116, 0, 165, False),  # poids élevé mais courant : aucune question
        ("lb", 38.56, 0, 165, True),  # 85 tapé en livres : sans doute 85 kg
        ("kg", 250, 113, 165, True),  # 250 livres tapées en kg à la pesée
        ("kg", 118, 113, 165, False),
        ("kg", 187, 187, 165, False),  # poids déjà connu
        ("kg", 187, 0, "", False),  # taille inconnue : on ne devine pas
    ],
)
def test_when_the_question_is_asked(page, unit, kg, prev, cm, ask):
    load_state(page, base())
    page.evaluate("u => { data.settings.uPoids = u; }", unit)
    assert page.evaluate("([k, p, c]) => unitDoubt(k, p, c)", [kg, prev, cm]) is ask


def test_weigh_in_doubt_then_saved(page):
    d = base()
    d["weights"] = [{"date": "2026-11-05", "kg": 113}]
    load_state(page, d)
    page.click("[data-screen=weigh]")
    page.fill("#weightKg", "249")
    page.click("#addWeight")
    assert len(state(page)["weights"]) == 1
    page.click(".u-ask [data-a=other]")
    assert state(page)["weights"][-1]["kg"] == 112.94


def test_food_stays_in_grams(page):
    load_state(page, lb())
    assert re.search(r"\d+ g\b", page.text_content("#todayMeals"))


def test_small_screen(page):
    page.set_viewport_size({"width": 320, "height": 640})
    load_state(page, lb())
    for s in ("weigh", "progress"):
        page.click(f"[data-screen={s}]")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), s
    open_settings(page, "profil")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
