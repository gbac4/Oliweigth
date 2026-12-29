"""3.24.0 : poids visé jamais sous le minimum sain (IMC 18,5). Données fictives, date simulée : 12 novembre 2026."""
from conftest import load_state, open_settings, state
from test_energy import base
from test_profile import new_phone


def loser(target, taille=170, start=80, weights=None, **p):
    d = base(allaitement=False, taille=taille, **p)
    d["settings"].update(startWeight=start, targetWeight=target, startDate="2026-10-01")
    d["weights"] = weights or [{"date": "2026-11-10", "kg": start}]
    return d


def load_target(page, d):
    """Une très vieille sauvegarde reçoit « départ − 40 kg » au chargement : on remet la cible voulue après."""
    load_state(page, d)
    page.evaluate("(t) => {data.settings.targetWeight = t; save(); renderAll();}", d["settings"]["targetWeight"])


def test_minimum_for_height(page):
    assert page.evaluate("[healthyMinFor(170), healthyMinFor(165), healthyMinFor(''), healthyMinFor(1.7)]") == [53.5, 50.4, None, None]


def test_onboarding_refuses_low_target_and_offers_minimum(page):
    new_phone(page)
    fill = {"#ob-prenom": "T", "#ob-age": "32", "#ob-taille": "170", "#ob-startWeight": "90", "#ob-targetWeight": "40"}
    for k, v in fill.items():
        page.fill(k, v)
    page.select_option("#ob-sexe", "F")
    page.click("#obSave")
    assert page.is_visible("#onboarding") and "53,5 kg" in page.inner_text("#obErr")
    page.click("#obErr button")
    assert page.input_value("#ob-targetWeight") == "53.5"
    page.click("#obSave")
    assert page.is_visible("#today") and float(state(page)["settings"]["targetWeight"]) == 53.5


def test_onboarding_needs_height_in_cm(page):
    for bad, msg in (("", "Taille"), ("1.65", "centimètres")):
        new_phone(page)
        page.fill("#ob-prenom", "T")
        page.fill("#ob-age", "32")
        page.fill("#ob-taille", bad)
        page.fill("#ob-startWeight", "90")
        page.fill("#ob-targetWeight", "70")
        page.select_option("#ob-sexe", "F")
        page.click("#obSave")
        assert page.is_visible("#onboarding") and msg in page.inner_text("#obErr")


def test_already_at_minimum_must_stabilize(page):
    load_target(page, loser(60))
    open_settings(page, "profil")
    page.fill("#pf-startWeight", "52")
    page.fill("#pf-targetWeight", "50")
    page.click("#profileSave")
    assert "Stabiliser" in page.inner_text("#profileErr") and page.locator("#profileErr button").count() == 0


def test_existing_low_target_banner_and_calculations(page):
    load_target(page, loser(40))
    assert "trop bas pour ta taille" in page.inner_text("#banners")
    assert page.evaluate("goalStats().target") == 53.5  # dates et étapes jamais sous le minimum
    assert state(page)["settings"]["targetWeight"] == 40  # rien n'est changé sans son accord
    page.click("[data-safe-target]")
    assert state(page)["settings"]["targetWeight"] == 53.5
    assert "trop bas pour ta taille" not in page.inner_text("#banners")


def test_no_deficit_at_minimum_weight(page):
    d = loser(40, weights=[{"date": "2026-11-10", "kg": 53}])
    d["settings"].update(kcalAdjust=-200, targetLoss=0.5)
    load_target(page, d)
    e = page.evaluate("energyBreakdown()")
    assert e["deficit"] == 0 and e["adj"] == 0
    assert "poids minimum sain" in page.inner_text("#banners") and page.locator("[data-goal-stab-no]").count() == 0
    page.click("[data-goal-stab]")
    assert state(page)["profile"]["objectif"] == "stabiliser"


def test_missing_height_asks_for_it(page):
    d = loser(60)
    del d["profile"]["taille"]
    load_target(page, d)
    assert "Indique ta taille" in page.inner_text("#banners")


def test_settings_page_refuses_low_target(page):
    load_target(page, loser(60))
    open_settings(page, "rythme")
    page.fill("#targetWeight", "45")
    page.click("#saveSettings")
    assert "53,5 kg" in page.inner_text("#toast")
    assert float(state(page)["settings"]["targetWeight"]) == 60
    page.fill("#targetWeight", "58")
    page.click("#saveSettings")
    assert float(state(page)["settings"]["targetWeight"]) == 58


def bf(weights, start="2026-10-15", **s):
    d = base(allaitement=True, bebeAge="0-6", allaitementType="exclusif")
    d["settings"].update(startDate=start, **s)
    d["weights"] = [{"date": x, "kg": k} for x, k in weights]
    return d


def test_soft_alert_starts_above_2kg_per_month(page):
    """Seuil de l'Institute of Medicine : environ 2 kg par mois, soit 0,5 kg par semaine."""
    load_state(page, bf([("2026-10-27", 100), ("2026-11-03", 99.4), ("2026-11-10", 98.8)]))
    a = page.evaluate("fastLossAlert()")
    assert a and a["level"] == "doux" and a["loss"] == 0.6
    load_state(page, bf([("2026-10-27", 100), ("2026-11-03", 99.5), ("2026-11-10", 99.0)]))
    assert page.evaluate("fastLossAlert()") is None


def test_soft_alert_text_and_silence_after_adjustment(page):
    load_state(page, bf([("2026-10-27", 100), ("2026-11-03", 99.1), ("2026-11-10", 98.3)]))
    a = page.evaluate("fastLossAlert()")
    assert a["level"] == "doux" and 0.5 < a["loss"] < 1
    assert "un peu vite" in page.inner_text("#banners")
    page.click('[data-fast="add"]')
    assert state(page)["settings"]["kcalAdjust"] == 150
    # 8 jours plus tard : silence, le temps de voir l'effet
    assert page.evaluate("fastLossAlert('2026-11-20')") is None


def test_soft_alert_ignores_first_week_water_and_safe_pace(page):
    # 1,8 kg d'eau la 1re semaine, puis 0,5 kg par semaine : pas d'alerte
    load_state(page, bf([("2026-10-20", 100), ("2026-10-28", 98.2), ("2026-11-04", 97.7), ("2026-11-11", 97.2)], start="2026-10-20"))
    assert page.evaluate("fastLossAlert()") is None
