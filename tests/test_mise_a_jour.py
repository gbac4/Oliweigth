"""Mise à jour de l'app installée (v3.19.1) : jamais une page d'une version avec les scripts d'une autre.

On sert une « v1 » puis une « v2 » de l'app depuis le même adresse, avec les en-têtes de GitHub Pages
(Cache-Control: max-age=600), et on regarde ce que voit la testeuse à la 1re ouverture après la mise à jour."""
import http.server
import os
import re
import time
import shutil
import threading
from pathlib import Path

import pytest

from conftest import ROOT, fixture, load_state

FILES = ["index.html", "sw.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "css", "js"]


def build(tmp, name, version):
    d = tmp / name
    d.mkdir()
    for f in FILES:
        src = Path(ROOT) / f
        (shutil.copytree if src.is_dir() else shutil.copy)(src, d / f)
    cfg = d / "js" / "config.js"
    cfg.write_text(re.sub(r"APP_VERSION = '[^']+'", f"APP_VERSION = '{version}'", cfg.read_text(encoding="utf-8")), encoding="utf-8")
    sw = d / "sw.js"
    sw.write_text(re.sub(r"const VERSION = '[^']+'", f"const VERSION = 'oliweight-v{version}'", sw.read_text(encoding="utf-8")), encoding="utf-8")
    html = d / "index.html"
    html.write_text(html.read_text(encoding="utf-8").replace("<head>", f'<head><meta name="ow-test" content="{version}">', 1), encoding="utf-8")
    # dates de fichiers distinctes : sinon le serveur répond « 304 non modifié » (Last-Modified à la seconde)
    t = time.time() + (60 if name == "v2" else 0)
    for p in d.rglob("*"):
        os.utime(p, (t, t))
    return d


@pytest.fixture
def site(tmp_path):
    root = {"d": build(tmp_path, "v1", "9.0.1")}
    v2 = build(tmp_path, "v2", "9.0.2")

    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def translate_path(self, path):
            self.directory = str(root["d"])
            return super().translate_path(path)

        def end_headers(self):
            self.send_header("Cache-Control", "max-age=600")  # comme GitHub Pages
            super().end_headers()

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_address[1]}/index.html", lambda: root.update(d=v2)
    srv.shutdown()


def seen(pg):
    """Version de la page (HTML) et version des scripts réellement chargés."""
    return pg.evaluate("[document.querySelector('meta[name=ow-test]').content, APP_VERSION]")


def test_update_never_mixes_versions_and_reloads_once(browser, site):
    url, publish_v2 = site
    ctx = browser.new_context(viewport={"width": 390, "height": 800})
    pg = ctx.new_page()
    pg.goto(url)
    pg.wait_for_function("navigator.serviceWorker.controller !== null", timeout=10000)
    load_state(pg, fixture("backup-v2.0.3.json"))
    assert seen(pg) == ["9.0.1", "9.0.1"]
    pg.evaluate("goto('settings')")

    publish_v2()  # moins de 10 minutes après : le cache HTTP du navigateur a encore la v1
    pg.goto(url)
    page_v, js_v = seen(pg)
    assert page_v == js_v  # jamais nouvelle page + anciens scripts
    # la v2 s'installe en arrière-plan, puis l'app se recharge une fois toute seule
    pg.wait_for_function("typeof APP_VERSION !== 'undefined' && APP_VERSION === '9.0.2'", timeout=15000)
    pg.wait_for_timeout(600)
    assert seen(pg) == ["9.0.2", "9.0.2"]
    assert pg.evaluate("document.querySelector('.screen.active').id") in ("today", "settings")
    assert "à jour (version 9.0.2)" in pg.inner_text("#toast")
    # pas de boucle : la page reste en place
    pg.wait_for_timeout(1500)
    assert seen(pg) == ["9.0.2", "9.0.2"]
    ctx.close()


def test_no_reload_while_typing(browser, site):
    url, publish_v2 = site
    ctx = browser.new_context(viewport={"width": 390, "height": 800})
    pg = ctx.new_page()
    pg.goto(url)
    pg.wait_for_function("navigator.serviceWorker.controller !== null", timeout=10000)
    pg.reload()
    pg.wait_for_timeout(500)
    pg.evaluate("window.__marque = 1")
    pg.click("#obStart")
    pg.fill("#ob-prenom", "Awa")
    pg.focus("#ob-prenom")
    publish_v2()
    pg.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())")
    pg.wait_for_timeout(4000)
    assert pg.evaluate("window.__marque") == 1  # pas rechargée pendant la saisie
    pg.evaluate("document.activeElement.blur()")
    pg.wait_for_function("typeof APP_VERSION !== 'undefined' && APP_VERSION === '9.0.2'", timeout=15000)
    pg.wait_for_selector("[data-ob=toi]", state="visible")
    assert pg.input_value("#ob-prenom") == "Awa"  # l'inscription reprend au même endroit
    ctx.close()
