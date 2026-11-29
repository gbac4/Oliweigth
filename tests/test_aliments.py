"""Fiche #48 : base d'aliments officielle (Santé Canada + FAO)."""
import json
import os
import re
import unicodedata

DB = os.path.join(os.path.dirname(__file__), "..", "data", "aliments.json")


def load():
    with open(DB, encoding="utf-8") as fh:
        return json.load(fh)


def nrm(s):
    return unicodedata.normalize("NFD", s.lower().replace("œ", "oe")).encode("ascii", "ignore").decode()


def test_file_is_complete_and_traceable():
    d = load()
    m = d["meta"]
    assert m["colonnes"][:4] == ["id", "n", "g", "k"]
    assert m["sources"]["cnf"]["aliments"] > 5800 and m["sources"]["fao"]["aliments"] > 1000
    assert all(len(h) == 64 for k in ("cnf", "fao") for h in m["sources"][k]["fichiers"].values())  # empreintes SHA-256
    assert all(v["url"].startswith("https://") for v in m["sources"]["litterature"].values())  # ajouts sourcés
    ids = [f[0] for f in d["foods"]]
    assert len(ids) == len(set(ids))
    assert all(f[3] is not None and 0 <= f[3] <= 902 for f in d["foods"])  # kcal pour 100 g, ≤ huile pure


def test_no_baby_food_and_key_foods_present():
    names = [nrm(f[1]) for f in load()["foods"]]
    assert not any(n.startswith("aliment pour bebe") for n in names)
    for p in ["taro", "plantain", "manioc", "gari", "gombo", "vernonie", "chou caraibe", "igname", "riz blanc.*cuit",
              "avoine, sec", "poulet", "boeuf.*hache", "^porc", "crevette", "sardine", "maquereau", "tilapia",
              "huile.*palme", "arachide", "haricot", "lentille", "mangue", "^lait", "yogourt", "^oeuf", "spaghetti"]:
        assert any(re.search(p, n) for n in names), p


def test_values_are_coherent_atwater():
    # énergie ≈ 4 × protéines + 4 × glucides + 9 × lipides : au plus 7 % d'aliments hors ±20 % (fibres, alcool, polyols)
    rows = [f for f in load()["foods"] if None not in f[3:7] and f[3] >= 20]
    off = [f for f in rows if abs(4 * f[4] + 4 * f[6] + 9 * f[5] - f[3]) / f[3] > 0.20]
    assert len(off) / len(rows) < 0.07


def test_search_synonyms_and_recipe_calculation(page):
    page.evaluate("loadFoods()")
    page.wait_for_function("FOOD_DB !== null")
    assert any("chou caraibe" in nrm(n) for n in page.evaluate("searchFoods('macabo').map(f => f.n)"))
    assert any("vernonie" in nrm(n) for n in page.evaluate("searchFoods('ndolé').map(f => f.n)"))
    assert page.evaluate("searchFoods('x')") == []
    assert page.evaluate("foodNutrients('cnf:4421', 50).kcal") == 195  # avoine sèche, 389 kcal/100 g
    # Recette de Bertrand « Poulet grillé, riz, salade » : 442 kcal et 45 g de protéines (calcul du 28 nov.)
    tot = page.evaluate("""[['cnf:7322',130],['cnf:4475',120],['cnf:2460',100],['cnf:2363',80],['cnf:2401',20],
        ['cnf:2394',3],['cnf:422',5],['cnf:2405',5]].map(([i,g]) => foodNutrients(i,g))
        .reduce((t,n) => ({k: t.k + n.kcal, p: t.p + (n.prot||0)}), {k:0, p:0})""")
    assert 435 <= tot["k"] <= 450 and 44 <= tot["p"] <= 46
    labels = [m["label"] for m in page.evaluate("foodMeasures('cnf:4475')")]
    assert "1 tasse (250 ml)" in labels


def test_search_ranks_simple_food_first(page):
    page.evaluate("loadFoods()")
    page.wait_for_function("FOOD_DB !== null")
    first = lambda q: nrm(page.evaluate(f"searchFoods({q!r}, 1)[0].n"))
    assert first("macabo").startswith("chou caraibe")
    assert first("steak").startswith("boeuf") and "bifteck" in first("steak")
    assert first("poulet grillé").startswith("poulet") and "grill" in first("poulet grillé")
    assert first("oeuf").startswith("oeuf, poule")
    assert first("banane") == "banane, crue"
    assert "partiellement ecreme" in first("lait 1%")  # pas le lait à la fraise
    assert "maternel" not in first("lait")


def test_literature_foods_and_whey(page):
    page.evaluate("loadFoods()")
    page.wait_for_function("FOOD_DB !== null")
    first = lambda q: page.evaluate(f"searchFoods({q!r}, 1)[0].id")
    assert first("safou") == "lit:safou" and first("okok") == "lit:okok" and first("eru") == "lit:okok"
    assert page.evaluate("foodNutrients('lit:safou', 100).kcal") == 263
    assert "FAO/USDA" in page.evaluate("foodSourceLabel(FOOD_DB.byId.get('lit:safou'))")
    # « whey » = poudre protéinée (≈ 78 g de protéines), pas la poudre de lactosérum (≈ 12 g)
    assert first("whey") == "cnf:7231"
