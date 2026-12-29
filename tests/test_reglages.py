"""v3.19 : Réglages en liste et sous-pages, page Synchronisation (connectée / en panne), bandeau de panne,
rappel de sauvegarde inutile avec la synchronisation, « Annuler » après + Eau et + Tétée."""
from conftest import fixture, load_state, open_settings, state

H = {"access-control-allow-origin": "*"}
DAY = 86400 * 1000
SYNC = {"owner": "gbac4", "repo": "oliweight-fri", "token": "github_pat_X"}


def now_ms(page):
    return page.evaluate("Date.now()")


def github(page, status=200):
    """Toute l'API GitHub répond `status` (401 = clé expirée) ; 200 = repo privé, rien à recevoir."""

    def handler(route):
        req = route.request
        if status != 200:
            return route.fulfill(status=status, json={}, headers=H)
        if req.url.endswith("/repos/gbac4/oliweight-fri"):
            return route.fulfill(status=200, json={"private": True}, headers=H)
        if req.method == "PUT":
            return route.fulfill(status=201, json={"content": {"sha": "d1"}}, headers=H)
        return route.fulfill(status=404, json={}, headers=H)

    page.route("https://api.github.com/**", handler)


def with_logs(n=8):
    d = fixture("backup-v2.0.3.json")
    base = next(iter(d["logs"].values()))
    for i in range(n):
        d["logs"][f"2026-10-{10 + i:02d}"] = base
    d["meta"]["lastBackup"] = None
    return d


def test_settings_is_a_grouped_list(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    page.click("[data-screen=settings]")
    labels = page.locator("#setList > h2").all_inner_texts()
    assert [x.upper() for x in labels] == ["MON PROFIL", "OBJECTIFS ET RAPPELS", "SUIVI ET AVIS", "MES DONNÉES"]
    assert page.locator("#setList .set-row").count() == 11
    assert page.locator("#settings .set-page:visible").count() == 0  # les pages sont fermées
    assert "Pesée le lundi" in page.inner_text("#sv-rythme") and "eau 2\u202f500 ml" in page.inner_text("#sv-rythme")
    assert page.inner_text("#sv-synchro") == "Pas configurée"


def test_row_opens_page_and_back_returns_to_list(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    open_settings(page, "rythme")
    assert page.inner_text("#setTitle") == "Pesée, eau et heures"
    assert page.is_visible("#saveSettings") and page.is_visible("#setBack")
    assert not page.is_visible("#setList")
    page.click("#setBack")
    page.wait_for_timeout(200)
    assert page.is_visible("#setList") and page.inner_text("#setTitle") == "Réglages"
    # bouton Retour du téléphone : retour à la liste, l'app reste ouverte sur Réglages
    page.click("#setList [data-sub=avis]")
    page.go_back()
    page.wait_for_timeout(200)
    assert page.is_visible("#setList") and page.is_visible("#settings")
    # quitter Réglages puis revenir : on retrouve la liste
    page.click("#setList [data-sub=sauvegarde]")
    page.click("[data-screen=today]")
    page.click("[data-screen=settings]")
    assert page.is_visible("#setList")


def test_sync_connected_hides_fields(page):
    github(page, 200)
    t = now_ms(page)
    load_state(page, fixture("backup-v2.0.3.json"), sync={**SYNC, "lastPush": t, "lastOk": t})
    page.wait_for_timeout(1800)
    open_settings(page, "synchro")
    panel = page.inner_text("#syncPanel")
    assert "Connectée" in panel and "oliweight-fri" in panel and "aujourd’hui à" in panel
    assert not page.is_visible("#syncToken") and not page.is_visible("#syncOwner")
    assert page.is_visible("#syncNow") and page.is_visible("#syncChange") and page.is_visible("#syncOff")
    page.click("#syncChange")
    assert page.is_visible("#syncToken") and page.is_visible("#syncCancel")
    page.click("#syncCancel")
    assert not page.is_visible("#syncToken")
    page.click("#setBack")
    assert page.inner_text("#sv-synchro").startswith("Connectée · dernier envoi")
    assert "espace privé" in page.inner_text("#setFootTxt")


def test_expired_key_shows_repair_page_and_today_banner(page):
    github(page, 401)
    t = now_ms(page)
    load_state(page, with_logs(), sync={**SYNC, "lastPush": t - 4 * DAY, "lastOk": t - 4 * DAY})
    page.wait_for_timeout(1800)  # synchronisation du démarrage : 401
    page.evaluate("renderToday()")
    b = page.inner_text("#banners")
    assert "ne marche plus depuis 4 jours" in b
    assert "Pas de sauvegarde" not in b  # un seul bandeau pour les données
    page.click("#banners [data-sub=synchro]")
    page.wait_for_timeout(200)
    assert page.inner_text("#setTitle") == "Synchronisation"
    p = page.inner_text("#syncPanel")
    assert "Plus d’envoi depuis 4 jours" in p and "clé a probablement expiré" in p and "rien n’est perdu" in p
    assert page.is_visible("#syncToken") and page.is_visible("#syncSave")
    assert not page.is_visible("#syncOwner") and not page.is_visible("#syncRepo")  # seule la clé à coller
    assert "dernier envoi réussi" in page.inner_text("#syncStatus")
    page.click("#setBack")
    assert page.inner_text("#sv-synchro") == "En panne depuis 4 jours"


def test_recent_error_is_not_a_breakdown(page):
    github(page, 401)
    t = now_ms(page)
    load_state(page, with_logs(), sync={**SYNC, "lastPush": t - 1 * DAY, "lastOk": t - 1 * DAY})
    page.wait_for_timeout(1800)
    page.evaluate("renderToday()")
    b = page.inner_text("#banners")
    assert "ne marche plus" not in b and "Pas de sauvegarde" not in b
    assert page.evaluate("syncHealth().state") == "souci"


def test_backup_reminder_only_without_sync(page):
    load_state(page, with_logs())
    assert "Pas de sauvegarde depuis plus de 7 jours" in page.inner_text("#banners")
    github(page, 200)
    load_state(page, with_logs(), sync={**SYNC, "lastOk": now_ms(page)})
    assert "Pas de sauvegarde" not in page.inner_text("#banners")


def test_success_records_last_ok_and_error_kind(page):
    github(page, 200)
    load_state(page, fixture("backup-v2.0.3.json"), sync=SYNC)
    page.wait_for_timeout(1800)
    c = page.evaluate("syncCfg()")
    assert c["lastOk"] and not c["lastError"]
    page.unroute("https://api.github.com/**")
    github(page, 401)
    page.evaluate("syncAll(true)")
    page.wait_for_timeout(800)
    assert page.evaluate("syncCfg().lastErrorKind") == "cle"


def test_water_button_shows_total_and_undo(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    page.click(".quick-row [data-counter=water]")
    t = page.locator("#toast")
    assert t.is_visible() and "0,25 L sur 2,5 L aujourd’hui" in t.inner_text()
    page.click(".quick-row [data-counter=water]")
    assert "0,5 L sur 2,5 L" in t.inner_text()
    assert "0,5 L d’eau" in page.inner_text(".ring-side")  # même chiffre au-dessus
    page.click("#toast .toast-undo")  # un appui de trop : on annule le dernier
    assert not t.is_visible()
    assert state(page)["logs"]["2026-11-12"]["water"] == 250


def test_water_goal_reached_message(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    page.evaluate("logFor(selectedDate).water = 2250; save(); renderToday()")
    page.click(".quick-row [data-counter=water]")
    assert "Objectif d’eau atteint : 2,5 L" in page.inner_text("#toast")


def test_feed_button_undo(page):
    d = fixture("backup-v2.0.3.json")
    d["profile"] = {"prenom": "Test", "age": 30, "sexe": "F", "allaitement": True}
    load_state(page, d)
    page.click("#quickFeed")
    assert "Tétée notée · 1 aujourd’hui" in page.inner_text("#toast")
    page.click("#toast .toast-undo")
    assert state(page)["logs"]["2026-11-12"].get("feedsDay", 0) == 0


def test_fold_counters_have_no_undo_toast(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    page.evaluate("document.querySelectorAll('#today details.fold').forEach(d => d.open = true)")
    btn = page.locator("#today details [data-counter=water][data-delta='250']")
    assert btn.count() == 1
    btn.click()
    assert page.locator("#toast .toast-undo").count() == 0


def test_profile_banner_opens_profile_page(page):
    load_state(page, fixture("backup-v2.0.3.json"))  # profil incomplet
    page.click("#banners [data-sub=profil]")
    page.wait_for_timeout(200)
    assert page.inner_text("#setTitle") == "Mon profil" and page.is_visible("#profileSave")


def test_rights_notice_in_settings(page):
    from test_energy import base

    load_state(page, base())
    page.click("[data-screen=settings]")
    assert "© 2026 Bertrand Guehoada. Tous droits réservés." in page.inner_text("#setFoot")
