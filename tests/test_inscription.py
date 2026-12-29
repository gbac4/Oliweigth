"""3.27.0 : inscription par pages. Données fictives. Horloge : jeudi 12 novembre 2026."""
from conftest import new_day, onboard, open_settings, state
from test_profile import new_phone

WHO = dict(prenom="Awa", age="32", taille="165", startWeight="90")
W = dict(WHO, sexe="F")


def test_welcome_says_where_data_goes(page):
    new_phone(page)
    t = page.inner_text("#obWelcome")
    assert "Bienvenue" in t and "synchronisation" in t and "pas un avis médical" in t
    assert page.is_hidden("#obForm")


def test_full_path_for_a_nursing_mother(page):
    new_phone(page)
    seen = []
    onboard(page, until="toi")
    for name in ("toi", "corps", "bebe", "sante", "objectif", "gouts", "cuisine"):
        assert page.is_visible(f"[data-ob={name}]")
        assert page.locator("[data-ob]:visible").count() == 1  # une page à la fois
        seen.append(page.inner_text("#obStep"))
        for k, v in dict(W, allaitement="oui", allaitementType="partiel", targetWeight="75").items():
            el = page.locator(f"#ob-{k}")
            if el.is_visible():
                el.select_option(v) if el.evaluate("e => e.tagName") == "SELECT" else el.fill(v)
        if name == "bebe":
            page.select_option("#ob-bebeNaissance", "08")
            page.select_option("[data-ob=bebe] [data-pfm=a]", "2026")
        page.click("#obNext")
    assert seen == [f"Étape {i} sur 7" for i in range(1, 8)]
    assert "C’est prêt, Awa" in page.inner_text("#onboarding") and "kcal" in page.inner_text(".ob-budget")
    p = state(page)["profile"]
    assert p["bebeNaissance"] == "2026-08" and p["allaitementType"] == "partiel" and p["done"] is True
    page.click("#obDone")
    assert page.is_visible("#today") and page.is_visible(".nav")


def test_errors_only_about_this_page(page):
    new_phone(page)
    page.click("#obStart")
    page.click("#obNext")
    e = page.inner_text("#obErr")
    assert "Prénom" in e and "Âge" in e and "Taille" not in e
    assert page.is_visible("[data-ob=toi]")


def test_answers_survive_closing_the_app(page):
    new_phone(page)
    onboard(page, until="sante", allaitement="oui", mois="2026-06", **W)
    page.check("#obForm [data-pf=sante][value=diabete]")
    page.select_option("#ob-diabeteTraitement", "non")
    page.wait_for_timeout(50)
    page.reload()
    page.wait_for_timeout(300)
    assert page.is_visible("[data-ob=sante]") and page.is_checked("#obForm [data-pf=sante][value=diabete]")
    assert page.input_value("#ob-diabeteTraitement") == "non"
    page.click("#obBack")
    assert page.input_value("#ob-bebeNaissance") == "06"
    onboard(page, **W)
    assert state(page)["profile"]["bebeNaissance"] == "2026-06"
    assert page.evaluate("localStorage.getItem('oliweight.inscription')") is None  # brouillon effacé


def test_phone_back_button_goes_to_previous_page(page):
    new_phone(page)
    onboard(page, until="bebe", **W)
    page.go_back()
    page.wait_for_timeout(100)
    assert page.is_visible("[data-ob=corps]")
    page.go_back()
    page.wait_for_timeout(100)
    assert page.is_visible("[data-ob=toi]") and page.input_value("#ob-prenom") == "Awa"


def test_later_only_on_two_pages_and_reminded_next_day(page):
    new_phone(page)
    onboard(page, until="toi")
    for name in ("toi", "corps", "bebe", "sante", "objectif"):
        onboard(page, until=name, **W)
        assert page.is_hidden("#obLater"), name
    onboard(page, later=True, **W)
    assert state(page)["meta"]["plusTard"]["pages"] == ["gouts", "cuisine"]
    assert page.locator("[data-later-no]").count() == 0
    new_day(page, "2026-11-13T09:00:00")
    assert "« Tes goûts » et « Ta cuisine »" in page.inner_text("#banners")
    open_settings(page, "profil")
    page.fill("#pf-aimes", "ndolé")
    page.click("#profileSave")
    assert "plusTard" not in state(page)["meta"]


def test_pregnant_has_no_goal_page_and_no_loss_afterwards(page):
    new_phone(page)
    onboard(page, until="gouts", grossesse="oui", **W)
    assert "sur 6" in page.inner_text("#obStep")
    onboard(page, finish=False, **W)
    assert "Pendant la grossesse" in page.inner_text("#onboarding")
    assert state(page)["profile"]["objectif"] == "stabiliser"


def test_kidney_disease_skips_goal_unless_agreed(page):
    new_phone(page)
    onboard(page, until="gouts", sante=["rein"], **W)
    assert "sur 6" in page.inner_text("#obStep")
    page.click("#obBack")
    page.select_option("#ob-accordPro", "oui")
    page.click("#obNext")
    assert page.is_visible("[data-ob=objectif]")


def test_eating_disorder_history_sees_no_numbers(page):
    new_phone(page)
    onboard(page, finish=False, sante=["tca"], **W)
    t = page.inner_text("#onboarding")
    assert "C’est prêt" in t and "kcal" not in t and "poids stable" not in t
    page.click("#obDone")
    assert page.is_hidden("#kcalRing")


def test_change_of_mind_goes_back_to_missing_answer(page):
    """Homme, puis retour et « Femme » : la page bébé réapparaît."""
    new_phone(page)
    onboard(page, until="sante", sexe="H", **WHO)
    page.click("#obBack")
    page.click("#obBack")
    page.select_option("#ob-sexe", "F")
    page.click("#obNext")
    page.click("#obNext")
    assert page.is_visible("[data-ob=bebe]")


def test_sources_link_and_small_screen(page):
    page.set_viewport_size({"width": 320, "height": 640})
    new_phone(page)
    for name in ("toi", "corps", "bebe", "sante", "objectif", "gouts", "cuisine"):
        onboard(page, until=name, allaitement="oui", mois="2026-08", **W)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
    onboard(page, finish=False, **W)
    page.click("#obSources")
    assert page.is_visible("[data-page=sources]")


def test_existing_user_never_sees_it(page):
    from conftest import load_state
    from test_energy import base

    load_state(page, base())
    assert page.is_hidden("#onboarding") and page.is_visible("#today")


def test_update_on_ready_screen_opens_the_day(page):
    new_phone(page)
    onboard(page, finish=False, **W)
    page.evaluate("sessionStorage.setItem('oliweight.reload', 'onboarding')")
    page.reload()
    page.wait_for_timeout(600)
    assert page.is_visible("#today") and page.is_visible(".nav") and page.is_hidden("#onboarding")


def test_family_question_is_hidden_but_answer_kept(page):
    from conftest import load_state
    from test_energy import base

    new_phone(page)
    assert page.locator("#ob-foyer").count() == 0
    load_state(page, base(foyer=4))
    open_settings(page, "profil")
    assert page.is_hidden("#pf-foyer")
    page.click("#profileSave")
    assert int(state(page)["profile"]["foyer"]) == 4
