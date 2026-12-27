"""Fiche #57 : « Pas cette semaine » dans la liste de courses, la semaine s'adapte.
Date simulée : jeudi 12 novembre 2026 (lundi à mercredi sont passés)."""
from conftest import state
from test_regen import new_user

# Repas encore modifiables de la semaine en cours : jeudi (aujourd'hui) à dimanche
FUTURE_DAYS = ["4", "5", "6", "7"]


def eff_plan(page, which="cur"):
    return page.evaluate(
        "w => effPlan(w === 'cur' ? data.current : data.weeks.find(x => x.startDate === w))", which
    )


def blocked_codes(page, plan, keys, days):
    """Codes de plats dont un ingrédient indispensable est dans keys."""
    return page.evaluate(
        "([plan, keys, days]) => { const s = new Set(keys); const out = [];"
        " days.forEach(d => (plan[d] || []).forEach((c, i) => { if (c && blockedBy(data.meals[c] || DEFAULT_MEALS[c], s).length) out.push(d + '-' + i + ':' + c); }));"
        " return out; }",
        [plan, keys, days],
    )


def mark(page, week, key, name, accept=True):
    """Marque un ingrédient « Pas cette semaine » pour la semaine donnée, comme le ferait le bouton."""
    if accept:
        page.once("dialog", lambda d: d.accept())
    else:
        page.once("dialog", lambda d: d.dismiss())
    page.evaluate(
        "([w, k, n]) => { viewWeek = w; markUnavailable(k, n); }",
        [week, key, name],
    )


def next_week(page):
    return page.evaluate("data.weeks[0].startDate")


def test_indispensables_cover_every_bank_recipe(page):
    """Option B : chaque plat de la banque a sa liste relue, et chaque indispensable existe dans ses ingrédients."""
    bad = page.evaluate(
        """() => recipeBank().filter(r => !INDISP[nrm(r.nom)]).map(r => r.nom)"""
    )
    assert bad == []
    unknown = page.evaluate(
        """() => { const out = [];
        recipeBank().forEach(r => { const keys = new Set((r.ing || []).map(x => ingKey(parseIng(x).name)));
          INDISP[nrm(r.nom)].forEach(n => n.split(/\\s*\\|\\s*/).forEach(a => { if (!keys.has(ingKey(a))) out.push(r.nom + ' → ' + a); })); });
        return out; }"""
    )
    assert unknown == []


def test_secondary_ingredient_changes_nothing(page):
    new_user(page, "oui")
    wk = next_week(page)
    before = eff_plan(page, wk)
    mark(page, wk, "céleri", "Céleri")  # aucun aperçu à confirmer : rien ne change
    assert eff_plan(page, wk) == before
    w = page.evaluate("w => data.weeks.find(x => x.startDate === w)", wk)
    assert w["unavail"] == {"céleri": "Céleri"}
    page.evaluate("w => { viewWeek = w; }", wk)
    assert "céleri" not in page.evaluate("shopText().toLowerCase()")


def test_missing_chicken_replaces_every_chicken_dish_and_undo_restores(page):
    new_user(page, "oui")
    wk = next_week(page)
    before = eff_plan(page, wk)
    days = [str(d) for d in range(1, 8)]
    had = blocked_codes(page, before, ["poulet"], days)
    assert had, "la semaine de test doit contenir du poulet"
    mark(page, wk, "poulet", "Poulet")
    after = eff_plan(page, wk)
    assert blocked_codes(page, after, ["poulet"], days) == []
    # les jours cuisinés ensemble gardent le même plat
    for d in ("1", "3", "5"):
        nd = str(int(d) + 1)
        for slot in (2, 4):
            if before[d][slot] == before[nd][slot]:
                assert after[d][slot] == after[nd][slot]
    # les plats sans poulet ne bougent pas
    for d in days:
        for i, c in enumerate(before[d]):
            if not blocked_codes(page, {d: [c]}, ["poulet"], [d]):
                assert after[d][i] == c
    page.evaluate("w => { viewWeek = w; markAvailableAgain('poulet'); }", wk)
    assert eff_plan(page, wk) == before


def test_refusing_the_preview_changes_nothing(page):
    new_user(page, "oui")
    wk = next_week(page)
    before = eff_plan(page, wk)
    mark(page, wk, "poulet", "Poulet", accept=False)
    assert eff_plan(page, wk) == before
    assert "unavail" not in page.evaluate("w => data.weeks.find(x => x.startDate === w)", wk)


def test_current_week_past_days_and_logged_meals_never_move(page):
    new_user(page, "oui")
    before = eff_plan(page)
    # jeudi souper déjà noté
    page.evaluate("data.logs['2026-11-12'] = {meals: {4: {status: 'done'}}}; save()")
    mark(page, "cur", "poulet", "Poulet")
    after = eff_plan(page)
    for d in ("1", "2", "3"):
        assert after[d] == before[d]
    assert after["4"][4] == before["4"][4]
    # ce qui reste de la semaine est adapté
    assert blocked_codes(page, after, ["poulet"], ["5", "6", "7"]) == []
    assert page.evaluate("data.plan") == after


def test_either_or_ingredients(page):
    r = page.evaluate(
        """() => {
      const fish = {nom: 'Poisson braisé sauce tomate + plantain'}, ndole = {nom: 'Ndolé aux graines de courge et plantain vapeur'};
      return [blockedBy(fish, new Set(['maquereau'])).length, blockedBy(fish, new Set(['tilapia ou maquereau'])).length,
              blockedBy(ndole, new Set(['bœuf maigre'])).length, blockedBy(ndole, new Set(['bœuf maigre', 'crevettes'])).length,
              blockedBy({nom: 'Plat renommé', ing: ['P:Poulet', 'L:Céleri', 'F:Riz']}, new Set(['céleri'])).length,
              blockedBy({nom: 'Plat renommé', ing: ['P:Poulet', 'L:Céleri', 'F:Riz']}, new Set(['riz'])).length]; }"""
    )
    # maquereau seul ne bloque pas « tilapia ou maquereau » ; bœuf seul ne bloque pas le ndolé (crevettes)
    # plat sans liste : protéine et féculent indispensables, pas le céleri
    assert r == [0, 1, 0, 1, 0, 1]


def test_same_ingredient_one_row_in_shopping_list(page):
    keys = page.evaluate(
        "['Concombre', 'Concombres', 'Riz basmati', 'Riz', 'Bœuf maigre à ragoût', 'Thon pâle en conserve', 'Thon au naturel'].map(ingKey)"
    )
    assert keys[0] == keys[1] and keys[2] == keys[3] and keys[5] == keys[6]
    assert keys[4] == "bœuf maigre"


def test_variant_of_same_dish_comes_first(page):
    """Sans thon, le poivron farci au thon devient le poivron farci à la sardine (même socle)."""
    new_user(page, "oui")
    r = page.evaluate(
        """() => { const m = DEFAULT_MEALS.C13, rules = semaineRules();
      const p = pickReplacement('C13', m, 1, new Set(['thon au naturel']), new Set(), {}, rules);
      return p && p.nom; }"""
    )
    assert r == "Poivron farci à la sardine"


def test_no_fish_warns_without_blocking(page):
    new_user(page, "oui")
    wk = next_week(page)
    fish = ["poisson", "saumon", "truite", "maquereau", "sardines", "tilapia ou maquereau", "tilapia",
            "maquereau ou sardines fraîches", "thon au naturel"]
    res = page.evaluate(
        """([wk, fish]) => { const w = clone(data.weeks.find(x => x.startDate === wk));
      const before = weekFamilyCounts(effPlan(w), c => mealOfWeek(w, c)).poisson || 0;
      w.unavail = Object.fromEntries(fish.map(k => [k, k]));
      const keep = data.plan, r = adaptWeek(w); data.plan = keep;
      return {before, after: weekFamilyCounts(effPlan(w), c => mealOfWeek(w, c)).poisson || 0, warnings: r.warnings}; }""",
        [wk, fish],
    )
    assert res["after"] == 0
    if res["before"] >= 2:
        assert any("Poisson" in x for x in res["warnings"])


def test_unavailable_list_follows_the_week_when_it_starts(page):
    new_user(page, "oui")
    page.evaluate(
        "data.weeks[0].unavail = {poulet: 'Poulet'}; data.weeks[0].startDate = '2026-11-09'; applyDueWeeks()"
    )
    assert page.evaluate("data.current.unavail") == {"poulet": "Poulet"}


def test_shopping_list_buttons_end_to_end(page):
    new_user(page, "oui")
    wk = next_week(page)
    before = eff_plan(page, wk)
    page.evaluate("w => { goto('menus'); viewWeek = w; setMenuTab('shop'); }", wk)
    page.wait_for_timeout(150)
    btn = page.locator('#shopList [data-unavail="poulet"]')
    assert btn.count() == 1
    page.once("dialog", lambda d: d.accept())
    btn.click()
    page.wait_for_timeout(150)
    assert page.locator('#shopList [data-reavail="poulet"]').count() == 1
    assert "Pas cette semaine (1)" in page.text_content("#shopList")
    assert eff_plan(page, wk) != before
    page.locator('#shopList [data-reavail="poulet"]').click()
    page.wait_for_timeout(150)
    assert eff_plan(page, wk) == before
    assert page.locator('#shopList [data-unavail="poulet"]').count() == 1


def test_friday_banner_opens_next_week_list(page):
    new_user(page, "oui")
    assert page.locator("[data-shopgo]").count() == 0  # jeudi : pas de bandeau
    page.evaluate("localStorage.setItem('__now', '2026-11-13T18:00:00')")
    page.reload()
    page.wait_for_timeout(300)
    assert page.locator("[data-shopgo]").count() == 1
    wk = next_week(page)
    page.click("[data-shopgo]")
    page.wait_for_timeout(150)
    assert page.evaluate("[viewWeek, menuTab]") == [wk, "shop"]
    assert state(page)["meta"]["shopBannerSeen"] == wk
    page.click("[data-screen=today]")
    assert page.locator("[data-shopgo]").count() == 0
