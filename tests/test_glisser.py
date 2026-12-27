"""v3.23 : glisser le doigt entre les écrans. Vrais événements tactiles envoyés à Chromium (écran de 390 px)."""
import pytest

from conftest import FAKE_CLOCK, fixture, load_state


@pytest.fixture
def tel(browser, base_url):
    ctx = browser.new_context(viewport={"width": 390, "height": 800}, has_touch=True, is_mobile=True)
    ctx.add_init_script(FAKE_CLOCK % "2026-11-12T12:30:00")
    pg = ctx.new_page()
    pg.goto(base_url + "/index.html")
    load_state(pg, fixture("backup-v2.0.3.json"))
    cdp = ctx.new_cdp_session(pg)

    def swipe(x0, x1, y0=400, y1=None, pause=0):
        y1 = y0 if y1 is None else y1
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x0, "y": y0}]})
        for i in range(1, 7):
            p = {"x": x0 + (x1 - x0) * i / 6, "y": y0 + (y1 - y0) * i / 6}
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [p]})
        pg.wait_for_timeout(pause)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        pg.wait_for_timeout(300)

    pg.swipe = swipe
    yield pg
    ctx.close()


def active(pg):
    a = pg.evaluate("[document.querySelector('.screen.active').id, document.querySelector('.nav button.active').dataset.screen]")
    assert a[0] == a[1]
    return a[0]


def test_follows_the_bar_order_without_wrapping(tel):
    tel.swipe(100, 300)
    assert active(tel) == "today"  # rien avant
    seen = []
    for _ in range(5):
        tel.swipe(300, 100)
        seen.append(active(tel))
    assert seen == ["menus", "weigh", "progress", "settings", "settings"]  # rien après
    tel.swipe(100, 300)
    assert active(tel) == "progress"
    assert tel.evaluate("document.querySelectorAll('.slide-next, .slide-prev').length") == 0


def test_ignored_gestures(tel):
    for args in [(385, 150), (5, 250), (300, 260)]:  # bords, trop court
        tel.swipe(*args)
        assert active(tel) == "today", args
    tel.swipe(300, 180, 600, 450)  # défilement en biais
    assert active(tel) == "today"
    tel.swipe(300, 100, pause=900)  # trop lent
    assert active(tel) == "today"


def test_sideways_zone_and_tabs_keep_their_role(tel):
    tel.click("[data-screen=menus]")
    b = tel.locator("#weekChips").bounding_box()
    tel.swipe(300, 100, b["y"] + 15)
    assert active(tel) == "menus" and tel.evaluate("document.getElementById('weekChips').scrollLeft") > 0


def test_ignored_with_keyboard_open(tel):
    tel.click("[data-screen=weigh]")
    tel.focus("#weightKg")
    tel.swipe(300, 100, 110)
    assert active(tel) == "weigh"
    tel.evaluate("document.activeElement.blur()")
    tel.swipe(300, 100, 110)
    assert active(tel) == "progress"


def test_settings_page_goes_back_to_the_list_first(tel):
    tel.click("[data-screen=settings]")
    tel.click("#setList [data-sub=alarmes]")
    tel.swipe(300, 100)
    assert tel.inner_text("#setTitle") == "Alarmes du soir"
    tel.swipe(100, 300)
    assert active(tel) == "settings" and tel.is_visible("#setList")
    tel.swipe(100, 300)
    assert active(tel) == "progress"


def test_day_is_not_changed_and_vertical_scroll_works(tel):
    tel.swipe(200, 200, 600, 250)
    assert tel.evaluate("scrollY") > 100 and active(tel) == "today"
    tel.swipe(300, 100)
    tel.swipe(100, 300)
    assert tel.evaluate("selectedDate") == "2026-11-12"


def test_disabled_on_first_launch(tel):
    tel.evaluate("localStorage.clear()")
    tel.reload()
    tel.wait_for_timeout(300)
    tel.swipe(300, 100, 130)
    assert tel.evaluate("document.querySelector('.screen.active').id") == "onboarding"
