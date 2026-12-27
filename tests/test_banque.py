"""Banque, lot 1 : recettes de la testeuse 1 visibles par toutes, et passage aux menus de l'app."""
import os

from conftest import ROOT, fixture, fresh_fixture, load_state, state, open_settings

NEW = ["P13", "C13", "C14", "C15", "C16", "C17", "B1", "B2", "B3", "B4", "B5", "B6", "B7"]


def bank(page):
    # D1 = B7 et D4C = S-C (même nom → une seule fiche) : on indexe aussi par le code d'origine
    b = page.evaluate("Object.fromEntries(recipeBank().map(r => [r.code, r]))")
    for a, c in [("B7", "D1"), ("S-C", "D4C")]:
        b.setdefault(a, b.get(c))
    return b


def test_new_recipes_in_bank_with_kcal_and_moment(page):
    b = bank(page)
    for c in NEW:
        assert c in b, c
        assert b[c]["kcal"] > 0
    assert b["P13"]["moment"] == "P"
    assert all(b[c]["moment"] == "C" for c in ["C13", "C14", "C15", "C16", "C17"])
    assert all(b[c]["moment"] == "R" for c in ["B1", "B2", "B3", "B4", "B5", "B6", "B7"])
    assert b["S-C"]["kcal"] == 498


def test_families_for_ma_semaine_type(page):
    fam = page.evaluate("Object.fromEntries(['B1','B2','B3','B4','B5','B6','B7','S-C'].map(c => [c, familyOfMeal(DEFAULT_MEALS[c])]))")
    assert fam == {
        "B1": "volaille",
        "B2": "volaille",
        "B3": "boeuf",
        "B4": "boeuf",
        "B5": "boeuf",
        "B6": "volaille",
        "B7": "mer",
        "S-C": "boeuf",
    }


def excluded(page, prof):
    return set(
        page.evaluate(
            "p => { const ok = new Set(compatibleRecipes(p).map(r => r.code));"
            " return recipeBank().filter(r => !ok.has(r.code)).map(r => r.code); }",
            prof,
        )
    )


def test_allergies_cover_new_recipes(page):
    ex = excluded(page, {"allergies": "crustacés"})
    assert {"B3", "B4", "B5"} <= ex and ({"B7", "D1"} & ex) and ({"S-C", "D4C"} & ex)  # écrevisses séchées et crevettes
    assert "B3" in excluded(page, {"allergies": "écrevisse"})
    lait = excluded(page, {"allergies": "lait"})
    assert {"P13", "C13", "C15", "C16", "C17"} <= lait
    assert "B4" not in lait
    assert "C15" in excluded(page, {"allergies": "noix"})
    assert "B2" in excluded(page, {"sante": ["coeliaque"]})  # croûtons


def test_soy_drink_is_not_dairy(page):
    tags = page.evaluate("recipeMeta('X1', {nom:'Test', ing:['O:Lait de soya', 'L:Noix de coco']}).tags")
    assert "lait" not in tags and "noix" not in tags


def test_migration_adds_recipes_and_updates_s_c(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    d = state(page)
    for c in NEW:
        assert c in d["meals"], c
    assert d["meals"]["S-C"]["kcal"] == 498
    assert "120 g de bœuf" in d["meals"]["S-C"]["details"]


def test_switch_published_cycle_to_bank(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    before = state(page)
    assert before["meta"].get("menusFrom") != "banque"
    open_settings(page, "profil")
    assert page.locator("[data-regen]").count() == 0
    page.once("dialog", lambda dlg: dlg.accept())
    page.click("#profileWarn [data-tobank]")
    d = state(page)
    assert d["meta"]["menusFrom"] == "banque"
    assert d["current"]["basePlan"] == before["current"]["basePlan"]  # semaine en cours inchangée
    assert d["weeks"][0]["startDate"] == "2026-11-16"
    assert page.locator("#profileWarn [data-tobank]").count() == 0


def test_failing_patch_does_not_block_startup(page):
    r = page.evaluate(
        "() => { PATCHES.push({id: 'test-boom', run: () => { throw new Error('boom'); }});"
        " const d = {meta: {patches: []}, meals: {}}; applyPatches(d); PATCHES.pop();"
        " return {done: d.meta.patches.includes('test-boom'), lot1: d.meta.patches.includes('banque-lot1'), log: diagText()}; }"
    )
    assert r["done"] is False and r["lot1"] is True
    assert "boom" in r["log"]


def test_lot1_patch_on_real_user_data(page):
    """Bug v3.12.0 : chez une vraie utilisatrice (S-C d'origine, sans les nouveaux plats), le patch plantait."""
    r = page.evaluate(
        "() => { const p = PATCHES.find(x => x.id === 'banque-lot1');"
        " const d = {meta: {patches: []}, meals: {'S-C': {nom: 'ancien', details: 'Gombo et épinards…', kcal: 510}}};"
        " p.run(d); return {n: Object.keys(d.meals).length, sc: d.meals['S-C'].kcal, p13: d.meals.P13 && d.meals.P13.kcal}; }"
    )
    assert r == {"n": 14, "sc": 498, "p13": 395}


def test_whey_dose_in_grams_everywhere(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    d = state(page)
    maps = [d["meals"], d["current"].get("meals", {})] + [w.get("meals", {}) for w in d.get("weeks", [])]
    texts = [m.get("details", "") for mp in maps for m in mp.values() if m.get("nom") == "Whey + fruit"]
    assert texts and all("30 g" in t and "1 dose" not in t for t in texts)
    assert page.evaluate("kcalOf('C2')") == 200


def test_gombo_with_potatoes_replaced(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    d = state(page)
    maps = [d["meals"], d["current"].get("meals", {})] + [w.get("meals", {}) for w in d.get("weeks", [])]
    names = [m.get("nom") for mp in maps for m in mp.values()]
    assert "Poulet grillé, gombo sauté" not in names
    assert page.evaluate("recipeBank().some(r => r.nom === 'Poulet grillé, gombo sauté')") is False
    assert page.evaluate("DEFAULT_MEALS.D1.nom").startswith("Sauce gombo")



def test_menus_redone_once_for_everyone(page):
    load_state(page, fresh_fixture("backup-v2.0.3.json"))  # cycle importé, comme la testeuse 1
    d = state(page)
    assert d["meta"]["menusFrom"] == "banque"
    assert "regenPending" not in d["meta"]
    assert d["weeks"][0]["startDate"] == "2026-11-16" and "refaits" in d["weeks"][0]["label"]
    codes = {c for w in d["weeks"] for day in w["plan"].values() for c in day}
    assert codes & {"B1", "B2", "B3", "B4", "B5", "B6", "B7", "P13", "C13", "C14", "C15", "C16", "C17"}
    page.reload()
    assert state(page)["weeks"][0]["label"] == d["weeks"][0]["label"]  # une seule fois


def test_pork_recipes(page):
    b = page.evaluate(
        "Object.fromEntries(recipeBank().filter(r => /porc/i.test(r.nom)).map(r => [r.code, [r.nom, r.kcal, r.moment, familyOfMeal(r), r.cuisine]]))"
    )
    assert {k: v[1] for k, v in b.items()} == {"B8": 475, "B9": 450, "B10": 486, "B11": 490}
    assert all(v[2] == "R" and v[3] == "porc" for v in b.values())
    # exclus pour une personne qui ne mange pas de porc
    ex = page.evaluate("compatibleRecipes({allergies: 'porc'}).filter(r => /porc/i.test(r.nom)).length")
    assert ex == 0
    # variante du même plat d'abord : sans tomates, sauce tomate → sauce oignons
    alt = page.evaluate(
        "pickReplacement('B10', DEFAULT_MEALS.B10, 4, new Set(['tomates en dés (conserve)']), new Set(), {}, semaineRules()).nom"
    )
    assert alt == "Porc au four sauce oignons + riz"


def test_pork_patch_for_existing_users(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    meals = state(page)["meals"]
    assert all(k in meals for k in ["B8", "B9", "B10", "B11"])


LOT2 = {
    "P14": ("Pancakes brownie protéinés", 396, "P"),
    "P15": ("Tartines cottage, avocat et petits fruits", 487, "P"),
    "P16": ("Crêpes protéinées Flourish aux œufs", 415, "P"),
    "C18": ("Gâteau skyr et fruits rouges", 202, "C"),
    "C19": ("Brownie fondant protéiné", 195, "C"),
    "C20": ("Moelleux au cacao et fruits rouges", 229, "C"),
    "C21": ("Œufs durs, banane et yogourt grec", 248, "C"),
    "C22": ("Mini-crêpes banane et œuf", 175, "C"),
    "B12": ("Koki et plantain mûr bouilli", 567, "R"),
    "B13": ("Garba : tilapia grillé, attiéké et crudités", 587, "R"),
    "B14": ("Saumon épicé, riz et légumes sautés", 406, "R"),
    "B15": ("Saumon rôti au four, pommes de terre et légumes", 443, "R"),
    "B16": ("Gésiers de poulet aux épinards, pomme de terre au four", 470, "R"),
    "B17": ("Bœuf haché, patate douce rôtie et sauce yogourt", 433, "R"),
}


def test_lot2_recipes_in_bank(page):
    b = bank(page)
    for c, (nom, kcal, mom) in LOT2.items():
        assert b[c]["nom"] == nom and b[c]["kcal"] == kcal and b[c]["moment"] == mom, c
    fam = page.evaluate("['B12','B13','B14','B15','B16','B17'].map(c => familyOfMeal(DEFAULT_MEALS[c]))")
    assert fam == ["legumineuse", "poisson", "poisson", "poisson", "volaille", "boeuf"]
    assert [b[c]["cuisine"] for c in ["B12", "B13", "B15", "B17"]] == ["cm", "mo", "ca", "ca"]
    assert "gluten" in b["C19"]["tags"] and "sel" in b["B13"]["tags"]
    assert "B12" not in excluded(page, {"allergies": "lait"}) and "C20" in excluded(page, {"allergies": "lait"})
    # garba : crudités du jour → à assembler ; koki : se congèle
    assert page.evaluate("[conservOf(DEFAULT_MEALS.B13), conservOf(DEFAULT_MEALS.B12)]") == ["assembler", "congele"]


def test_lot2_patch_for_existing_users(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    d = state(page)
    assert all(c in d["meals"] for c in LOT2)
    assert "banque-lot2" in d["meta"]["patches"]


def test_bank_photos_exist_and_match_a_recipe(page):
    slugs = page.evaluate("[...BANK_PHOTOS]")
    assert len(slugs) == 20
    names = set(page.evaluate("recipeBank().map(r => slugOf(r.nom))"))
    for sl in slugs:
        assert sl in names, sl
        path = os.path.join(ROOT, "data", "plats", sl + ".jpg")
        assert os.path.exists(path), sl
        assert os.path.getsize(path) < 80 * 1024, sl
    # la photo des gésiers (autre marque) n'est pas reprise
    assert page.evaluate("bankPhoto(slugOf(DEFAULT_MEALS.B16.nom))") is None


def test_bank_photo_shown_own_photo_first(page):
    html = page.evaluate("photoBlock(DEFAULT_MEALS.B12)")
    assert 'src="data/plats/koki-et-plantain-mur-bouilli.jpg"' in html and 'loading="lazy"' in html
    assert "Ma photo de ce plat" in html
    html = page.evaluate("photoUrls['koki-et-plantain-mur-bouilli'] = 'blob:test'; photoBlock(DEFAULT_MEALS.B12)")
    assert 'src="blob:test"' in html and "data/plats/" not in html and "Changer la photo" in html


def test_bank_photo_loads_and_missing_one_disappears(page):
    ok = page.evaluate(
        """() => new Promise(res => { const d = document.createElement('div');
        d.innerHTML = photoBlock(DEFAULT_MEALS.B13); document.body.append(d);
        const img = d.querySelector('img'); img.loading = 'eager';
        img.onload = () => res(img.naturalWidth > 0); img.onerror = () => res(false); })"""
    )
    assert ok
    gone = page.evaluate(
        """() => new Promise(res => { BANK_PHOTOS.add('plat-inexistant'); const d = document.createElement('div');
        d.innerHTML = photoBlock({nom: 'Plat inexistant', ing: []}); document.body.append(d);
        const img = d.querySelector('img'); img.loading = 'eager';
        setTimeout(() => res(!d.querySelector('img')), 1500); })"""
    )
    assert gone


def test_lot3_eru_and_taro(page):
    load_state(page, fixture("backup-v2.0.3.json"))
    d = state(page)
    assert all(c in d["meals"] for c in ["B18", "B19", "B20"]) and "banque-lot3" in d["meta"]["patches"]
    b = bank(page)
    for c, nom, kcal in [
        ("B18", "Eru au bœuf et water fufu", 732),
        ("B19", "Eru au bœuf et fufu de tapioca", 732),
        ("B20", "Taro et sauce jaune au bœuf", 646),
    ]:
        assert b[c]["nom"] == nom and b[c]["kcal"] == kcal and b[c]["moment"] == "R" and b[c]["cuisine"] == "cm", c
        assert page.evaluate(f"familyOfMeal(DEFAULT_MEALS.{c})") == "boeuf"
        assert page.evaluate(f"!!bankPhoto(slugOf(DEFAULT_MEALS.{c}.nom))"), c
    assert "sel" in b["B20"]["tags"] and "crustaces" in b["B18"]["tags"]
    out = excluded(page, {"allergies": "crevettes"})
    assert "B18" in out and "B19" in out and "B20" not in out
    # une variante remplace l'autre : même socle
    assert page.evaluate("DEFAULT_MEALS.B18.socle === DEFAULT_MEALS.B19.socle")
