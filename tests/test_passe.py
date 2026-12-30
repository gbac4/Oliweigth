"""3.30.2 : un jour déjà noté garde ses calories quand le budget change."""
from conftest import load_state, state
from test_energy import base
from test_formule import old_profile, trend

NOTED = {"meals": {str(i): {"status": "done"} for i in range(5)}}
D = "2026-11-10"


def eaten(page, d=D):
    return page.evaluate(f"eatenKcal('{d}').k")


def test_budget_or_meal_count_change_keeps_the_past(page):
    d = base(allaitement=False)
    d["logs"][D] = NOTED
    load_state(page, d)
    k, lim = eaten(page), page.evaluate(f"kcalLimit('{D}')")
    page.evaluate("data.settings.kcalAdjust = -300; data.profile.repas = '3'; renderAll()")
    assert eaten(page) == k and page.evaluate(f"kcalLimit('{D}')") == lim
    assert page.evaluate(f"mealCount('{D}')") == 5 and page.evaluate("mealCount('2026-11-12')") == 3
    assert page.evaluate("kcalLimit()") < lim


def test_days_before_the_climb_use_the_old_budget(page):
    d = old_profile(trend(116, 0.5), activite="sedentaire")
    d["logs"][D] = NOTED
    load_state(page, d)
    r = state(page)["settings"]["rampe"]
    assert state(page)["logs"][D]["budget"] == r["de"] < page.evaluate("kcalTarget()")
    k = eaten(page)
    page.evaluate("data.settings.rampe.le = shiftDate(data.settings.rampe.le, -7); renderAll()")
    assert eaten(page) == k <= r["de"] + 5


def test_climb_already_started_before_this_version(page):
    """Testeuse déjà en 3.30.1 : montée commencée, jours passés sans budget enregistré."""
    d = base(allaitement=False)
    d["logs"][D] = NOTED
    d["settings"]["rampe"] = {"cut": 120, "le": "2026-11-11", "ref": 116, "de": 2000, "vu": 120}
    load_state(page, d)
    s = state(page)
    assert s["logs"][D]["budget"] == 2000 and s["settings"]["rampe"]["debut"] == "2026-11-11"


def test_today_follows_the_budget_then_freezes(page):
    load_state(page, base(allaitement=False))
    page.click("#allDone")
    t = "2026-11-12"
    page.evaluate("data.settings.kcalAdjust = -100; renderAll()")
    assert state(page)["logs"][t]["budget"] == page.evaluate("kcalTarget()")
    k = eaten(page, t)
    page.evaluate("localStorage.setItem('__now', '2026-11-13T12:00:00')")
    page.reload()
    page.evaluate("data.settings.kcalAdjust = 200; renderAll()")
    assert page.evaluate("todayISO()") == "2026-11-13" and eaten(page, t) == k


def test_days_without_notes_are_untouched(page):
    d = base(allaitement=False)
    d["logs"][D] = {"meals": {}, "water": 500}
    load_state(page, d)
    assert "budget" not in state(page)["logs"][D]


def test_no_computed_budget_stays_so_for_the_past(page):
    d = base(allaitement=False)
    del d["profile"]["sexe"]
    d["logs"][D] = NOTED
    load_state(page, d)
    k = eaten(page)
    page.evaluate("data.profile.sexe = 'F'; renderAll()")
    assert page.evaluate("kcalTarget()") and eaten(page) == k
