"""Fiche #23 : refaire ses menus à partir de lundi prochain."""
from conftest import onboard, fixture, load_state, state, open_settings


def new_user(page, deux_jours):
    page.evaluate("localStorage.clear()")
    page.reload()
    page.wait_for_timeout(300)
    onboard(page, prenom="Test", age="35", sexe="F", taille="165", startWeight="90", deuxJours=deux_jours)


def suppers(week):
    return [week["plan"][str(d)][4] for d in range(1, 8)]


def test_regenerate_keeps_current_week(page):
    new_user(page, "oui")
    d = state(page)
    cur = d["current"]["basePlan"]
    assert len(set(suppers(d["weeks"][0]))) == 4  # cuisine pour 2 jours
    open_settings(page, "profil")
    page.select_option("#pf-deuxJours", "non")
    page.click("#profileSave")
    page.once("dialog", lambda dlg: dlg.accept())
    page.click("#profileWarn [data-regen]")
    d = state(page)
    assert d["current"]["basePlan"] == cur  # semaine en cours inchangée
    assert d["weeks"][0]["startDate"] == "2026-11-16"
    assert len(set(suppers(d["weeks"][0]))) == 7  # un plat différent chaque jour
    assert "Profil modifié" not in page.text_content("#banners")


def test_not_offered_for_published_cycle(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    page.click("[data-screen=settings]")
    assert page.locator("[data-regen]").count() == 0
    assert page.evaluate("regenerateFromNextWeek()") is False
