"""Alarmes du soir (v3.19.2) : lien Google Agenda prérempli sur Android et ordinateur, fichier .ics sur iPhone,
textes neutres (un agenda peut être partagé)."""
from urllib.parse import parse_qs, urlparse

from conftest import FAKE_CLOCK, fixture, load_state, open_settings

IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36"


def q(page, kind):
    u = urlparse(page.evaluate(f"googleAgendaUrl('{kind}')"))
    assert u.netloc == "calendar.google.com" and u.path == "/calendar/render"
    return {k: v[0] for k, v in parse_qs(u.query).items()}


def test_google_link_is_prefilled_daily_at_chosen_time(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    page.evaluate("data.settings.reminderTime = '19:30'; save()")
    p = q(page, "rappel")
    assert p["action"] == "TEMPLATE" and p["text"] == "OliWeight — noter ma journée"
    assert p["dates"] == "20261112T193000/20261112T194000"  # heure locale, 10 minutes
    assert p["recur"] == "RRULE:FREQ=DAILY" and p["ctz"]


def test_late_cutoff_ends_next_day(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    page.evaluate("data.settings.cutoffTime = '23:55'; save()")
    assert q(page, "cuisine")["dates"] == "20261112T235500/20261113T000500"


def test_texts_are_neutral(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    txt = page.evaluate("JSON.stringify(AGENDA)").lower()
    for w in ["tétée", "allait", "lait", "poids", "faim"]:
        assert w not in txt


def test_android_opens_google_agenda(browser, base_url):
    ctx = browser.new_context(viewport={"width": 390, "height": 800}, user_agent=ANDROID)
    ctx.add_init_script(FAKE_CLOCK % "2026-11-12T18:00:00")
    pg = ctx.new_page()
    pg.goto(base_url + "/index.html")
    load_state(pg, fixture("backup-v2.0.3.json"))
    pg.evaluate("window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; 0")
    open_settings(pg, "alarmes")
    assert "· 20 h" in pg.inner_text("#icsExport") and "· 21 h" in pg.inner_text("#icsCutoff")
    assert pg.is_visible("#agendaFile")  # secours : fichier pour Samsung Calendrier, Outlook…
    pg.click("#icsCutoff")
    assert pg.evaluate("window.__opened.length") == 1 and "calendar.google.com" in pg.evaluate("window.__opened[0]")
    with pg.expect_download() as d:
        pg.click("#agendaFile [data-ics=rappel]")
    assert d.value.suggested_filename == "oliweight-rappel.ics"
    ctx.close()


def test_iphone_gets_calendar_file(browser, base_url):
    ctx = browser.new_context(viewport={"width": 390, "height": 800}, user_agent=IPHONE)
    ctx.add_init_script(FAKE_CLOCK % "2026-11-12T18:00:00")
    pg = ctx.new_page()
    pg.goto(base_url + "/index.html")
    load_state(pg, fixture("backup-v2.0.3.json"))
    open_settings(pg, "alarmes")
    assert not pg.is_visible("#agendaFile")
    with pg.expect_download() as d:
        pg.click("#icsExport")
    body = open(d.value.path(), encoding="utf-8").read()
    assert "RRULE:FREQ=DAILY" in body and "SUMMARY:OliWeight — noter ma journée" in body and "TRIGGER:PT0M" in body
    ctx.close()
