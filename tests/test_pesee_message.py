"""v3.21 : message sous la pesée, seulement quand le poids monte. Date simulée : 12 novembre 2026. Données fictives."""
import pytest

from conftest import load_state, state
from test_energy import base


def kind(page, pts, start="2026-10-01", kg0=81.0, **p):
    d = base(**p)
    d["settings"].update(startDate=start, startWeight=kg0)
    d["weights"] = [{"date": a, "kg": k} for a, k in pts]
    load_state(page, d)
    m = page.evaluate("weighMessage()")
    return m and m["kind"]


@pytest.mark.parametrize(
    "pts,expected",
    [
        ([("2026-11-05", 78.7), ("2026-11-12", 79.2)], "hausse"),
        ([("2026-11-05", 78.7), ("2026-11-12", 78.2)], None),  # baisse
        ([("2026-11-05", 78.7), ("2026-11-12", 78.7)], None),  # stable
        ([("2026-10-22", 78.0), ("2026-10-29", 78.3), ("2026-11-05", 78.6), ("2026-11-12", 78.9)], "suite"),
        ([("2026-10-22", 78.0), ("2026-10-29", 78.3), ("2026-11-05", 78.2), ("2026-11-12", 78.9)], "hausse"),
        ([("2026-11-09", 78.0), ("2026-11-10", 78.2), ("2026-11-11", 78.4), ("2026-11-12", 78.6)], "hausse"),  # 3 jours
        ([("2026-11-05", 78.0), ("2026-11-12", 80.0)], "rapide"),
        ([("2026-10-15", 78.0), ("2026-11-12", 80.5)], "hausse"),  # 2,5 kg, mais sur 4 semaines
        ([("2026-10-25", 78.0), ("2026-11-01", 78.5)], None),  # dernière pesée trop ancienne
    ],
)
def test_kinds(page, pts, expected):
    assert kind(page, pts) == expected


def test_silent_when_pregnant_or_paused(page):
    pts = [("2026-11-05", 78.7), ("2026-11-12", 79.2)]
    assert kind(page, pts, grossesse=True) is None
    assert kind(page, pts, pause=True) is None


def test_message_under_new_weighing_and_removed_on_delete(page):
    kind(page, [("2026-11-05", 78.7)])
    page.click("[data-screen=weigh]")
    assert page.inner_text("#weighMsg") == ""
    page.fill("#weightKg", "79.2")
    page.click("#addWeight")
    t = page.inner_text("#weighMsg")
    assert "+0,5 kg en une semaine" in t and "eau, sel, cycle" in t
    page.once("dialog", lambda d: d.accept())
    page.click("[data-delweight='2026-11-12']")
    assert page.inner_text("#weighMsg") == "" and len(state(page)["weights"]) == 1


def test_three_rises_button_copies_summary(page):
    kind(page, [("2026-10-22", 78.0), ("2026-10-29", 78.3), ("2026-11-05", 78.6), ("2026-11-12", 78.9)])
    page.click("[data-screen=weigh]")
    assert "3 pesées en hausse" in page.inner_text("#weighMsg") and "eau, sel" not in page.inner_text("#weighMsg")
    page.click("#weighMsg [data-copy-summary]")
    page.wait_for_timeout(300)
    assert page.locator("#toast").is_visible()
