"""Fiche #49 : « Puis-je manger ça ? » (calculatrice, étape 2a)."""
from conftest import state
from test_regen import new_user

DAY = "2026-11-12"


def open_calc(page):
    new_user(page, "non")
    page.evaluate("goto('today')")
    page.evaluate("document.getElementById('calcSec').open = true")
    page.evaluate("loadFoods()")
    page.wait_for_function("FOOD_DB !== null")


def test_search_add_and_household_measure(page):
    open_calc(page)
    page.fill("#calcSearch", "riz blanc cuit")
    page.wait_for_selector("[data-calc-add]")
    page.evaluate("addCalcFood('cnf:4475')")  # riz blanc, grain moyen, cuit : 130 kcal/100 g
    assert "≈ 130 kcal" in page.inner_text("#calcItems")
    sel = page.locator('[data-calc-unit="0"]')
    tasse = [o for o in sel.locator("option").evaluate_all("os => os.map(o => [o.value, o.textContent])") if "1 tasse" in o[1]][0]
    sel.select_option(tasse[0])
    assert page.evaluate("calcItems[0].qty") == 1
    assert page.evaluate("calcTotals().kcal") == round(130 * float(tasse[0]) / 100)  # 1 tasse ≈ 196,5 g → 255 kcal


def test_add_as_extra_keeps_the_detail(page):
    open_calc(page)
    before = page.evaluate(f"eatenKcal('{DAY}').k")
    page.evaluate("addCalcFood('cnf:2394'); calcItems[0].qty = 10; renderCalc()")  # ail 10 g ≈ 15 kcal
    page.click('[data-calc-do="extra"]')
    ex = state(page)["logs"][DAY]["extras"][-1]
    assert ex["kcal"] == 15 and ex["calc"][0]["id"] == "cnf:2394"
    assert page.evaluate(f"eatenKcal('{DAY}').k") == before + 15
    assert page.evaluate("calcItems.length") == 0


def test_replace_a_meal(page):
    open_calc(page)
    page.evaluate("addCalcFood('cnf:7322'); calcItems[0].qty = 150; renderCalc()")  # poulet grillé 150 g ≈ 227 kcal
    page.evaluate("addCalcFood('cnf:4475'); calcItems[1].qty = 200; renderCalc()")  # riz cuit 200 g = 260 kcal
    assert page.locator('[data-calc-do="4"]').count() == 1
    page.click('[data-calc-do="4"]')
    m = state(page)["logs"][DAY]["meals"]["4"]
    assert m["status"] == "replaced" and m["kcal"] == page.evaluate("Math.round(151*1.5) + 260")
    assert "Poulet" in m["replacement"]


def test_too_light_never_replaces_a_main_meal(page):
    open_calc(page)
    page.evaluate("addCalcFood(searchFoods('pomme crue', 1)[0].id); renderCalc()")  # ≈ 52 kcal
    for i in (0, 2, 4):
        assert page.locator(f'[data-calc-do="{i}"]').count() == 0
    assert "poids cru" in page.inner_text("#calcItems") and "avant cuisson" not in page.inner_text("#calcItems")


def test_big_dish_never_replaces_a_snack_and_grammar(page):
    open_calc(page)
    page.evaluate("addCalcFood('cnf:7322'); calcItems[0].qty = 150; addCalcFood('cnf:4475'); calcItems[1].qty = 200; renderCalc()")
    v = page.inner_text("#calcVerdict")
    assert "de la collation" not in v or "(+" not in v.split("de la collation")[1][:6]
    assert page.locator('[data-calc-do="1"],[data-calc-do="3"]').count() == 0  # 487 kcal ≠ collation
    assert page.locator("[data-calc-do]").count() <= 4  # extra + 3 repas au plus
    assert "poids cuit" in page.inner_text("#calcItems")


def test_over_budget_is_shown_and_label_food(page):
    open_calc(page)
    page.evaluate("document.querySelectorAll('#calcSec details').forEach(d => d.open = true)")
    page.fill("#calcLabelName", "Gâteau maison")
    page.fill("#calcLabelKcal", "400")
    page.click("#calcLabelAdd")
    page.evaluate("calcItems[0].qty = 400; renderCalc()")  # 1 600 kcal
    assert page.evaluate("calcTotals().kcal") == 1600
    assert "au-dessus" in page.inner_text("#calcVerdict")
    page.fill("#calcLabelName", "x")
    page.fill("#calcLabelKcal", "2000")
    page.click("#calcLabelAdd")
    assert page.evaluate("calcItems.length") == 1  # plus de 900 kcal/100 g : refusé
