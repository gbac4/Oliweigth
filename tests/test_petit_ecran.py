"""v3.23.1 : écran de 320 px (petits Android) et poids cible vide."""
import pytest

from conftest import FAKE_CLOCK, fixture, load_state


@pytest.fixture
def petit(browser, base_url):
    ctx = browser.new_context(viewport={"width": 320, "height": 640})
    ctx.add_init_script(FAKE_CLOCK % "2026-11-12T12:30:00")
    pg = ctx.new_page()
    pg.goto(base_url + "/index.html")
    load_state(pg, fixture("backup-v2.0.3.json"))
    yield pg
    ctx.close()


def test_status_buttons_all_reachable(petit):
    petit.locator(".tl-open").nth(2).click()
    card = petit.locator(".meal-card").nth(2)
    c = card.locator(".tl-card").bounding_box()
    btns = card.locator(".statuses button")
    assert btns.count() == 4
    for i in range(4):
        b = btns.nth(i).bounding_box()
        assert b["x"] >= c["x"] and b["x"] + b["width"] <= c["x"] + c["width"] + 1


def test_kcal_fields_are_wide_enough(petit):
    petit.evaluate("document.querySelectorAll('#today details').forEach(d => d.open = true)")
    for sel in ["#extraKcal", "#calcLabelKcal"]:
        b = petit.locator(sel).bounding_box()
        assert b["width"] >= 90 and b["x"] + b["width"] <= 320, sel


@pytest.mark.parametrize("screen", ["today", "menus", "weigh", "progress", "settings"])
def test_no_sideways_overflow(petit, screen):
    petit.evaluate(f"goto('{screen}')")
    petit.wait_for_timeout(150)
    assert petit.evaluate("document.documentElement.scrollWidth") <= 320


def test_empty_target_weight_is_not_zero_kg(page):
    d = fixture("backup-v2.0.3.json")
    load_state(page, d)
    # vidé après le chargement : la mise à jour des très vieilles sauvegardes propose un poids cible
    page.evaluate("data.settings.targetWeight = ''; goto('progress')")
    g = page.evaluate("goalStats()")
    assert g["total"] == 0 and g["left"] == 0 and g["planDate"] is None and g["realDate"] is None
    t = page.inner_text("#progress")
    assert "0,0 kg" not in t.split("CALORIES")[0] and "Indique le poids cible" in t
