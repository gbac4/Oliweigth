"""Fiche #59 : répéter un plat ou une journée (séance grill-me du 2026-12-14).
Date simulée : jeudi 12 novembre 2026 (lundi à mercredi passés). Semaine suivante : lundi 16 novembre."""
from conftest import state
from test_regen import new_user
from test_courses import eff_plan, mark


def repeat(page, week, src, slots, days, kind="plat", accept=True):
    msgs = []

    def on(d):
        msgs.append(d.message)
        d.accept() if accept else d.dismiss()

    page.once("dialog", on)
    page.evaluate(
        "([w, src, slots, days, kind]) => { viewWeek = w; doRepeat(src, slots, days, kind); }",
        [week, src, slots, days, kind],
    )
    return msgs[0] if msgs else ""


def nxt(page):
    return page.evaluate("data.weeks[0].startDate")


def test_repeat_dinner_monday_to_friday_and_undo(page):
    new_user(page, "oui")
    wk = nxt(page)
    before = eff_plan(page, wk)
    msg = repeat(page, wk, "1", [2], ["2", "3", "4", "5"])
    after = eff_plan(page, wk)
    code = before["1"][2]
    assert [after[d][2] for d in "12345"] == [code] * 5
    assert after["6"][2] == before["6"][2] and after["1"][4] == before["1"][4]
    assert "5 jours" in msg
    rid = page.evaluate("w => Object.keys(data.weeks.find(x => x.startDate === w).reps)[0]", wk)
    page.once("dialog", lambda d: d.accept())
    page.evaluate("([w, id]) => { viewWeek = w; undoRepeat(id); }", [wk, rid])
    assert eff_plan(page, wk) == before


def test_refused_preview_changes_nothing(page):
    new_user(page, "oui")
    wk = nxt(page)
    before = eff_plan(page, wk)
    repeat(page, wk, "1", [2], ["2", "3"], accept=False)
    assert eff_plan(page, wk) == before


def test_current_week_past_and_logged_days_untouched(page):
    new_user(page, "oui")
    page.evaluate("data.logs['2026-11-13'] = {meals: {2: {status: 'done'}}}; save()")
    before = eff_plan(page)
    repeat(page, "cur", "4", [2], ["1", "2", "5", "6", "7"])
    after = eff_plan(page)
    for d in "123":
        assert after[d] == before[d]  # passés
    assert after["5"][2] == before["5"][2]  # vendredi dîner déjà noté
    assert after["6"][2] == after["7"][2] == before["4"][2]


def test_same_portion_every_day_and_never_above_goal(page):
    new_user(page, "oui")
    repeat(page, "cur", "4", [4], ["5", "6", "7"])
    r = page.evaluate(
        """() => ['2026-11-12','2026-11-13','2026-11-14','2026-11-15'].map(d =>
           [mealScale(d, 4), dayKcal(d), dayGoal(d), effCode(d, 4)])"""
    )
    scales = {round(x[0], 4) for x in r}
    assert len(scales) == 1, r  # même portion du souper répété, chaque jour
    assert len({x[3] for x in r}) == 1
    for _, planned, goal, _ in r:
        assert planned <= goal + 5


def test_whole_day_seven_times_warns_ma_semaine_type(page):
    new_user(page, "oui")
    wk = nxt(page)
    msg = repeat(page, wk, "1", [0, 1, 2, 3, 4], ["2", "3", "4", "5", "6", "7"], kind="jour")
    p = eff_plan(page, wk)
    assert all(p[d] == p["1"] for d in "234567")
    assert "Ma semaine type" in msg
    assert state(page)["meta"]["dayRepWeek"] == wk


def test_whole_day_two_weeks_in_a_row_suggests_variety(page):
    new_user(page, "oui")
    page.evaluate("data.meta.dayRepWeek = '2026-11-09'; save()")
    msg = repeat(page, nxt(page), "1", [0, 1, 2, 3, 4], ["2", "3"], kind="jour")
    assert "semaine dernière" in msg


def test_block_adapted_together_by_pas_cette_semaine(page):
    new_user(page, "oui")
    wk = nxt(page)
    # un plat au poulet répété du lundi au vendredi
    code = page.evaluate(
        """w => { const p = effPlan(data.weeks.find(x => x.startDate === w));
          for (const d of ['1','2','3','4','5','6','7']) for (const s of [2,4])
            if (blockedBy(data.meals[p[d][s]] || DEFAULT_MEALS[p[d][s]], new Set(['poulet'])).length) return [d, s];
          return null; }""",
        wk,
    )
    assert code, "la semaine de test doit contenir du poulet"
    d0, s = code
    days = [d for d in "1234567" if d != d0][:4]
    repeat(page, wk, d0, [s], days)
    mark(page, wk, "poulet", "Poulet")
    p = eff_plan(page, wk)
    repl = {p[d][s] for d in [d0] + days}
    assert len(repl) == 1  # le bloc reste un bloc
    assert not page.evaluate(
        "c => blockedBy(data.meals[c] || DEFAULT_MEALS[c], new Set(['poulet'])).length", repl.pop()
    )


def test_manual_change_takes_one_day_out_of_the_block(page):
    new_user(page, "oui")
    wk = nxt(page)
    repeat(page, wk, "1", [2], ["2", "3", "4", "5"])
    rid = page.evaluate("w => Object.keys(data.weeks.find(x => x.startDate === w).reps)[0]", wk)
    page.evaluate(
        "([w]) => { const x = data.weeks.find(y => y.startDate === w); applyPlanOp(x, {mode: 'repl', day: '3', slot: 2, code: 'D3A'}); }",
        [wk],
    )
    days = page.evaluate("([w, id]) => repDays(data.weeks.find(x => x.startDate === w), id, 2)", [wk, rid])
    assert days == ["1", "2", "4", "5"]


def test_cooking_freezing_and_thawing_reminders(page):
    new_user(page, "oui")
    wk = nxt(page)  # lundi 16
    # un souper « se congèle » répété du lundi au vendredi
    code = page.evaluate(
        """w => { const p = effPlan(data.weeks.find(x => x.startDate === w));
          return p['1'][4]; }""",
        wk,
    )
    page.evaluate(
        "([w, c]) => { const x = data.weeks.find(y => y.startDate === w); x.meals = {...(x.meals||{}), [c]: {...(data.meals[c] || DEFAULT_MEALS[c]), nom: 'Ragoût de poulet et légumes'}}; }",
        [wk, code],
    )
    repeat(page, wk, "1", [4], ["2", "3", "4", "5"])
    # dimanche 15 : cuisson pour 5 jours + congeler jeudi et vendredi
    r = page.evaluate("repReminders('2026-11-15').join(' ')")
    assert "Pour 5 jours" in r and "Congèle" in r and "jeudi" in r and "vendredi" in r
    # mercredi 18 : sortir la portion de jeudi
    assert "Sors du congélateur" in page.evaluate("repReminders('2026-11-18').join(' ')")
    assert page.evaluate("repReminders('2026-11-17').join(' ')") == ""


def test_salad_block_says_assemble_same_day(page):
    new_user(page, "oui")
    wk = nxt(page)
    page.evaluate(
        "w => { const x = data.weeks.find(y => y.startDate === w); ensureMeal('B2'); applyPlanOp(x, {mode: 'repl', day: '1', slot: 2, code: 'B2'}); }",
        wk,
    )
    repeat(page, wk, "1", [2], ["2", "3", "4", "5"])
    r = page.evaluate("repReminders('2026-11-15').join(' ')")
    assert "salade ou les crudités le jour même" in r


def test_breakfast_block_has_no_reminder(page):
    new_user(page, "oui")
    wk = nxt(page)
    repeat(page, wk, "1", [0], ["2", "3", "4", "5", "6", "7"])
    assert page.evaluate("repReminders('2026-11-15').length") == 0


def test_menu_buttons_end_to_end(page):
    new_user(page, "oui")
    wk = nxt(page)
    page.evaluate("w => { goto('menus'); viewWeek = w; setMenuTab('week'); renderMenus(); }", wk)
    page.wait_for_timeout(150)
    page.locator("#menuDays details.day-panel").first.locator("summary").first.click()
    box = page.locator("#menuDays details.day-panel").first.locator(".meal-edit").nth(2).locator("details.rep-box")
    box.locator("summary").click()
    page.once("dialog", lambda d: d.accept())
    box.locator("[data-rep-go]").click()
    page.wait_for_timeout(200)
    p = eff_plan(page, wk)
    assert all(p[d][2] == p["1"][2] for d in "1234567")
    assert page.locator("[data-rep-undo]").count() >= 1


def test_conservation_labels_cover_main_dishes(page):
    r = page.evaluate(
        "() => recipeBank().filter(r => r.moment === 'R').map(r => conservOf(r))"
    )
    assert set(r) <= {"congele", "assembler"} and r.count("assembler") == 9  # + garba (lot 2)
