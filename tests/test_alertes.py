"""Fiche #50 : alerte de perte trop rapide en allaitement. Date simulée : 12 novembre 2026. Données fictives."""
from conftest import load_state, state
from test_energy import base

BF = dict(allaitement=True, bebeAge="0-6", allaitementType="exclusif")


def profile(start="2026-10-25", weights=None, **p):
    d = base(**p)
    d["settings"]["startDate"] = start
    d["weights"] = weights if weights is not None else [
        {"date": "2026-10-30", "kg": 110.0}, {"date": "2026-11-03", "kg": 109.0},
        {"date": "2026-11-06", "kg": 108.0}, {"date": "2026-11-10", "kg": 106.7},  # ≈ −2,4 kg par semaine
    ]
    return d


def test_fast_loss_breastfeeding_shows_alert_and_adds(page):
    load_state(page, profile(**BF))
    a = page.evaluate("fastLossAlert()")
    assert a and a["loss"] > 2 and a["canAdd"]
    assert "trop vite pour l’allaitement" in page.inner_text("#banners")
    target0 = page.evaluate("kcalTarget()")
    page.click('[data-fast="add"]')
    s = state(page)["settings"]
    assert s["kcalAdjust"] == 150 and s["fastAlertSnooze"] == "2026-11-12"
    assert page.evaluate("kcalTarget()") >= target0 + 140  # arrondi à 10 près
    assert "trop vite" not in page.inner_text("#banners")  # rappel dans 7 jours


def test_no_alert_when_not_breastfeeding_slow_or_too_early(page):
    load_state(page, profile(allaitement=False))
    assert page.evaluate("fastLossAlert()") is None
    slow = [{"date": "2026-10-30", "kg": 110.0}, {"date": "2026-11-05", "kg": 109.6}, {"date": "2026-11-11", "kg": 109.1}]
    load_state(page, profile(weights=slow, **BF))
    assert page.evaluate("fastLossAlert()") is None  # ≈ 0,5 kg par semaine
    load_state(page, profile(start="2026-11-02", **BF))
    assert page.evaluate("fastLossAlert()") is None  # moins de 14 jours de suivi


def test_at_max_adjustment_points_to_a_professional(page):
    d = profile(**BF)
    d["settings"]["kcalAdjust"] = 300
    load_state(page, d)
    assert page.evaluate("fastLossAlert().canAdd") is False
    txt = page.inner_text("#banners")
    assert "consultante en lactation" in txt and page.locator('[data-fast="add"]').count() == 0
