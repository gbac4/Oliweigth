"""3.30.1 : l'écran Menus montre les mêmes calories que l'écran Aujourd'hui."""
import re
import pytest
from conftest import load_state
from test_energy import base


def totals(page):
    return [int(re.sub(r"\D", "", t.split("≈")[-1])) for t in page.locator("#menuDays .dp-meta").all_inner_texts()]


@pytest.mark.parametrize("repas", ["5", "3"])
def test_every_week_follows_the_budget(page, repas):
    load_state(page, base(allaitement=False, repas=repas))
    page.click("[data-screen=menus]")
    t = totals(page)
    assert len(t) == 7
    today = page.evaluate("dayKcal('2026-11-12')")
    assert abs(t[3] - today) <= 5
    goal = page.evaluate("kcalTarget()")
    for i in range(1, page.evaluate("(data.upcoming || []).length") + 1):
        page.get_by_role("button", name=re.compile("^Sem. du")).nth(i - 1).click()
        assert all(0.85 * goal <= x <= goal + 5 for x in totals(page)), (i, goal, totals(page))


def test_budget_change_moves_the_menus(page):
    load_state(page, base(allaitement=False))
    page.click("[data-screen=menus]")
    before = totals(page)
    page.evaluate("data.settings.kcalAdjust = -300; renderAll()")
    after = totals(page)
    assert all(b < a for a, b in zip(before[3:], after[3:]))  # aujourd'hui (jeudi) et la suite
    noted = page.evaluate("[0, 1, 2].map((i) => dayNoted(data.logs[shiftDate('2026-11-09', i)]))")
    assert any(noted) and all(before[i] == after[i] for i in range(3) if noted[i])  # jours notés : figés (3.30.2)


def test_meals_not_planned_are_marked(page):
    load_state(page, base(allaitement=False, repas="3"))
    page.click("[data-screen=menus]")
    assert "pas dans tes 3 repas" in page.locator("#menuDays").text_content()


def test_no_budget_keeps_base_calories(page):
    d = base(allaitement=False)
    del d["profile"]["sexe"]
    load_state(page, d)
    page.click("[data-screen=menus]")
    want = page.evaluate("planFor('2026-11-12').reduce((t, c) => t + kcalOf(c), 0)")
    assert totals(page)[3] == want
