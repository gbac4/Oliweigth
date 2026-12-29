"""3.30.0 : équations de 2023 (Santé Canada / National Academies) et montée par étapes."""
import pytest
from conftest import load_state, state
from test_energy import base

T0 = "2026-11-12"


def old_profile(weights=(), adj=0, **p):
    """Profil déjà en place avant la 3.30.0 : la mise à jour n'est pas encore passée."""
    d = base(**{"allaitement": True, "bebeAge": "0-6", "allaitementType": "exclusif", **p})
    d["meta"]["patches"] = [x for x in d["meta"]["patches"] if x != "formule-2023"] + ["lait-2023", "lait-tire"]
    d["settings"].update(startDate="2026-09-01", kcalAdjust=adj)
    d["weights"] = [{"date": x, "kg": kg, "waist": ""} for x, kg in weights]
    return d


def trend(first, per_week):
    days = ["2026-10-16", "2026-10-23", "2026-10-30", "2026-11-06", T0]
    return [(x, round(first - i * per_week, 2)) for i, x in enumerate(days)]


def target(page):
    return page.evaluate("energyBreakdown().target")


def later(page, days):
    page.evaluate(f"() => {{ data.settings.rampe.le = shiftDate(data.settings.rampe.le, -{days}); renderAll(); }}")


def banner(page):
    return page.inner_text("#banners").replace("\u202f", " ").replace("\u00a0", " ")


@pytest.mark.parametrize("args,kcal", [
    ("'F', 33, 165, 90, 'sedentaire'", 2351), ("'F', 33, 165, 90, 'legere'", 2526),
    ("'F', 33, 165, 90, 'moderee'", 2669), ("'F', 33, 165, 90, 'elevee'", 2907),
    ("'H', 35, 175, 90, 'sedentaire'", 2781), ("'H', 35, 175, 90, 'legere'", 3000),
    ("'H', 35, 175, 90, 'moderee'", 3199), ("'H', 35, 175, 90, 'elevee'", 3555),
])
def test_published_equations(page, args, kcal):
    assert round(page.evaluate(f"dailyNeeds({args})")) == kcal


def test_existing_profile_climbs_by_steps(page):
    load_state(page, old_profile(trend(116, 0.5)))  # 114 kg, au rythme prévu
    r = state(page)["settings"]["rampe"]
    seen = [target(page)]
    assert 0 < seen[0] - r["de"] <= 150
    assert "petites étapes" in banner(page)
    page.click("[data-ramp-ok]")
    assert page.locator("[data-ramp-ok]").count() == 0
    later(page, 6)
    assert target(page) == seen[0]  # pas avant 7 jours
    for _ in range(4):
        later(page, 7)
        seen.append(target(page))
    assert all(0 <= b - a <= 200 for a, b in zip(seen, seen[1:]))
    e = page.evaluate("energyBreakdown()")
    assert e["cut"] == 0 and seen[-1] == round((e["maint"] - e["deficit"]) / 10) * 10


def test_long_absence_gives_one_step_only(page):
    load_state(page, old_profile(trend(116, 0.5), activite="sedentaire"))
    before = target(page)
    later(page, 60)
    assert target(page) - before == 150


def test_climb_stops_when_weight_goes_up(page):
    load_state(page, old_profile(trend(116, 0.5), activite="sedentaire"))
    before = target(page)
    page.evaluate("data.weights.push({date: '2026-11-12', kg: 115.5, waist: ''}); data.weights.splice(-2, 1)")
    later(page, 7)
    e = page.evaluate("energyBreakdown()")
    assert state(page)["settings"]["rampe"]["arret"] and abs(e["target"] - before) <= 20  # poids plus élevé seulement
    assert "a un peu monté" in banner(page)
    page.evaluate("data.weights[data.weights.length - 1].kg = 113.8")
    later(page, 0)
    assert "arret" not in state(page)["settings"]["rampe"] and target(page) > before + 100


@pytest.mark.parametrize("d", [
    old_profile(trend(116, 0.1)),  # perte plus lente que prévu
    old_profile(trend(116, 0.5), adj=-100),  # budget déjà baissé
])
def test_budget_kept_when_weighings_say_so(page, d):
    load_state(page, d)
    now = target(page)
    old = page.evaluate("() => { data.settings.kcalAdjust = %d; return oldBudget(); }" % d["settings"]["kcalAdjust"])
    assert state(page)["settings"]["rampe"]["fixe"] and now == old
    assert page.locator("[data-ramp-ok]").count() == 0


def test_fast_loss_climbs(page):
    load_state(page, old_profile(trend(116, 1.2)))
    r = state(page)["settings"]["rampe"]
    assert not r.get("fixe") and target(page) > r["de"]


def test_new_profile_uses_the_formula_directly(page):
    load_state(page, base(allaitement=False))
    assert "rampe" not in state(page)["settings"] and page.evaluate("energyBreakdown().cut") == 0


def test_no_numbers_with_eating_disorder_history(page):
    load_state(page, old_profile(trend(116, 0.5), sante=["tca"]))
    assert page.evaluate("careKey()") == "tca" and page.locator("[data-ramp-ok]").count() == 0


def test_never_under_the_minimum(page):
    d = old_profile(allaitement=False, age=75, taille=145, activite="sedentaire")
    d["settings"]["startWeight"] = 48
    load_state(page, d)
    assert target(page) == 1500 and "rampe" not in state(page)["settings"]
