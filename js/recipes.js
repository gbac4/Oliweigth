'use strict';
/* OliWeight — banque de recettes, filtres et menus proposés selon le profil (fiche #3)
   La banque réunit toutes les recettes connues (menus de départ + cycle). Les métadonnées
   (moment, cuisine, temps, budget, étiquettes) sont déduites du nom et des ingrédients. */
const CUISINES = {cm: 'Camerounaise', ca: 'Canadienne', mo: 'Du monde', base: 'Classique'};
const CUISINE_OF = {
  cm: 'D1 D4 D7 S-A S-C S-D S2C D2D S3B D3C S4A S5B D4C D5C DCR',
  ca: 'P4 S2A S2D S5D S3A S3C D2B D3D S5A S4D D5B',
  mo: 'D3 D4A D5 D6 D5A S2B S5C S4B S4C D2C D3A D3B D4B',
};
const BUDGETS = {serre: 'Économique', moyen: 'Moyen', confortable: 'Plus cher'};
const TEMPS = {court: 'Rapide', moyen: 'Moyen', long: 'Long'};
const MOMENTS = {P: 'Petit-déjeuner', C: 'Collation', R: 'Repas (dîner ou souper)'};
const TAGS = {
  gluten: [/pain|pates|spaghetti|nouilles|couscous de ble|orge|tortilla|flourish|pita|crouton|craquelin/, 'Gluten'],
  arachide: [/arachide/, 'Arachide'],
  poisson: [/sardine|maquereau|tilapia|saumon|truite|thon|poisson/, 'Poisson'],
  crustaces: [/crevette|ecrevisse/, 'Crustacés'],
  lait: [/\blait\b(?! de (?:coco|soya|soja|amande))|yaourt|yogourt|skyr|fromage|feta|whey/, 'Produits laitiers'],
  oeuf: [/\boeufs?\b|omelette/, 'Œuf'],
  porc: [/jambon|porc/, 'Porc'],
  noix: [/amande|noix(?! de coco)|noisette/, 'Noix'],
  sel: [/crevettes sechees|bouillon|jambon|feta/, 'Riche en sel'],
  sucre: [/miel|sirop|sucre|jus de fruit|chocolat/, 'Sucres ajoutés'],
  fer: [/epinard|lentille|haricot|boeuf|pois chiche|sardine|okok/, 'Riche en fer'],
};
// mots d'une allergie ou d'un refus → étiquette
const ALLERGY_WORDS = [
  [/arachide|cacahuete/, 'arachide'],
  [/lait|lactose|laitier/, 'lait'],
  [/gluten|ble/, 'gluten'],
  [/poisson/, 'poisson'],
  [/crevette|ecrevisse|fruits de mer|crustace/, 'crustaces'],
  [/\boeufs?\b|omelette/, 'oeuf'],
  [/noix|amande|noisette/, 'noix'],
  [/porc|jambon/, 'porc'],
];
function nrm(x) {
  return String(x || '')
    .toLowerCase() // avant œ → oe : « Œufs » (majuscule) doit devenir « oeufs » (fiche #30)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/g, 'oe');
}
function momentOf(code) {
  return code[0] === 'P' ? 'P' : code[0] === 'C' ? 'C' : 'R';
}
function recipeMeta(code, m) {
  const name = nrm(m.nom),
    ing = (m.ing || []).map((x) => nrm(String(x).replace(/^[A-Z]:/, ''))).join(' | '),
    all = name + ' | ' + ing,
    mom = momentOf(code);
  let cuisine = 'base';
  for (const [c, list] of Object.entries(CUISINE_OF)) if (list.split(' ').includes(code)) cuisine = c;
  const temps =
    mom !== 'R'
      ? 'court'
      : /soupe|ragout|chili|pate chinois|mijote|okok|gombo|dg|sauce/.test(name)
        ? 'long'
        : /salade|wrap|bol|oeufs|omelette|saute|grille|crevettes/.test(name)
          ? 'court'
          : 'moyen';
  const budget = /saumon|truite|crevette/.test(all)
    ? 'confortable'
    : /haricot|lentille|pois|sardine|oeuf|thon|gruau|avoine/.test(all)
      ? 'serre'
      : 'moyen';
  const tags = Object.keys(TAGS).filter((t) => TAGS[t][0].test(all));
  return {code, moment: mom, cuisine, temps, budget, tags, kcal: kcalOf(code, m), text: all};
}
// Une entrée par nom de plat ; la dernière version (portions révisées du cycle) l'emporte.
let RECIPE_CACHE = null,
  RECIPE_KEY = '';
// Portions de fruit équivalentes (≈ 80 kcal) : affichées sous chaque plat qui contient « 1 fruit ».
// Une liste plutôt qu'un fruit imposé : saison, prix et goûts varient ; le total compté reste juste.
const FRUIT_PORTIONS =
  '1 fruit ≈ 80 kcal, au choix : 1 pomme ou 1 poire moyenne · 1 petite banane · 1 grosse orange · 2 clémentines · 2 petits kiwis · 1 tasse de bleuets, d’ananas ou de papaye · 1 ½ tasse de fraises · ¾ de tasse de raisins ou de mangue. Varie d’un jour à l’autre.';
function fruitHintHTML(m) {
  return (m?.ing || []).includes('L:Fruits')
    ? `<div class="small muted fruit-hint" style="margin-top:4px">🍎 ${esc(FRUIT_PORTIONS)}</div>`
    : '';
}
function recipeBank() {
  const key = typeof data !== 'undefined' && data ? JSON.stringify(data.customRecipes || {}) : '';
  if (RECIPE_CACHE && RECIPE_KEY === key) return RECIPE_CACHE;
  RECIPE_KEY = key;
  const byName = new Map();
  const add = (code, m) => {
    if (!m || !m.nom) return;
    byName.set(nrm(m.nom), {...m, ...recipeMeta(code, m)});
  };
  Object.entries(DEFAULT_MEALS).forEach(([k, m]) => add(k, m));
  DEFAULT_CYCLE.weeks.forEach((w) => Object.entries(w.meals || {}).forEach(([k, m]) => add(k, m)));
  // recettes créées par la personne (fiche #19)
  if (typeof data !== 'undefined' && data && data.customRecipes)
    Object.entries(data.customRecipes).forEach(([k, r]) => add(k, customAsMeal(k, r)));
  RECIPE_CACHE = [...byName.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  return RECIPE_CACHE;
}
/* ---------- Compatibilité avec le profil ---------- */
function profileExclusions(p) {
  const tags = new Set(),
    words = [];
  if (!p) return {tags, words};
  healthExcludedTags(p).forEach((t) => tags.add(t));
  const scan = (txt, isRefus) =>
    nrm(txt)
      .split(/[,;/]| et /)
      .map((w) => w.trim())
      .filter((w) => w.length >= 3)
      .forEach((w) => {
        let hit = false;
        ALLERGY_WORDS.forEach(([re, t]) => {
          if (re.test(w)) {
            tags.add(t);
            hit = true;
          }
        });
        if (isRefus || !hit) words.push(w.replace(/s$/, ''));
      });
  scan(p.allergies, false);
  scan(p.refuses, true);
  return {tags, words};
}
function isCompatible(r, ex) {
  if (r.tags.some((t) => ex.tags.has(t))) return false;
  return !ex.words.some((w) => r.text.includes(w));
}
function compatibleRecipes(p) {
  const ex = profileExclusions(p);
  return recipeBank().filter((r) => isCompatible(r, ex));
}
/* ---------- Menus proposés depuis la banque ---------- */
function scoreRecipe(r, p) {
  let s = 0;
  const likes = nrm(p?.aimes)
    .split(/[,;\n]/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3);
  if (likes.some((w) => r.text.includes(w))) s += 3;
  if (p?.budget === 'serre') s += r.budget === 'serre' ? 2 : r.budget === 'confortable' ? -2 : 0;
  if ((p?.sante || []).includes('anemie') && r.tags.includes('fer')) s += 2;
  if (p?.temps === 'court') s += r.temps === 'court' ? 2 : r.temps === 'long' ? -2 : 0;
  return s;
}
function rotate(list, n, offset) {
  const out = [];
  for (let i = 0; i < n && list.length; i++) out.push(list[(offset + i) % list.length]);
  return out;
}
/* Fiche #36 : rotation « le moins récemment servi ».
   lastUsed : code → date (AAAA-MM-JJ) du dernier service connu (semaines passées, en cours et prévues).
   Un plat servi dans la fenêtre d'historique passe après tous les autres ; à égalité, le plus anciennement servi,
   puis le mieux noté pour le profil. Pas deux plats principaux de suite avec la même protéine. */
const PROTEIN_OF = [
  [/poulet|dindon/, 'volaille'],
  [/boeuf|porc|jambon|viande/, 'viande'],
  [/sardine|maquereau|tilapia|saumon|truite|thon|poisson|crevette|ecrevisse|hareng/, 'mer'],
  [/\boeufs?\b|omelette/, 'oeuf'],
  [/haricot|lentille|pois chiche|pois|tofu/, 'legumineuse'],
];
function proteinOf(r) {
  const t = r.text || '';
  return (PROTEIN_OF.find(([re]) => re.test(t)) || [null, 'autre'])[1];
}
function rotationWeeks() {
  const n = num(data?.settings?.rotationWeeks);
  return n >= 1 && n <= 8 ? n : 3;
}
function makePicker(list, lastUsed, p, refDate) {
  const used = {...lastUsed},
    windowStart = shiftDate(refDate, -7 * rotationWeeks()),
    score = new Map(list.map((r) => [r.code, scoreRecipe(r, p)]));
  // pre(r) : quotas de « Ma semaine type » [maximum, minimum], après « déjà dans la semaine » et avant l'historique :
  // une demande explicite de la personne passe avant la variété calculée par l'app
  return function pick(date, avoid = new Set(), avoidProtein = null, pre = null) {
    const key = (r) => {
      const d = used[r.code] || '0000-00-00',
        q = pre ? pre(r) : [0, 0];
      return [
        avoid.has(r.code) ? 1 : 0,
        q[0],
        q[1],
        d >= windowStart ? 1 : 0,
        avoidProtein && proteinOf(r) === avoidProtein ? 1 : 0,
        d,
        -score.get(r.code),
      ];
    };
    const best = [...list].sort((a, b) => {
      const ka = key(a),
        kb = key(b);
      for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] < kb[i] ? -1 : 1;
      return 0;
    })[0];
    if (best) used[best.code] = date;
    return best;
  };
}
// Dates de dernier service connues (historique, semaine en cours, semaines prévues)
function lastUsedMap() {
  const out = {},
    put = (start, plan) =>
      Object.entries(plan || {}).forEach(([d, codes]) =>
        (codes || []).forEach((c) => {
          const date = shiftDate(start, num(d) - 1);
          if (!out[c] || out[c] < date) out[c] = date;
        }),
      );
  Object.entries(data.history || {}).forEach(([start, plan]) => put(start, plan));
  if (data.current) put(data.current.startDate, data.current.basePlan || data.plan);
  (data.weeks || []).forEach((w) => put(w.startDate, w.basePlan || w.plan));
  return out;
}
function generateCycle(p, startMonday, nWeeks = 5, lastUsed = {}) {
  const pool = compatibleRecipes(p),
    by = (m) =>
      pool
        .filter((r) => r.moment === m)
        .map((r, i) => ({r, s: scoreRecipe(r, p) - i * 0.001}))
        .sort((a, b) => b.s - a.s)
        .map((x) => x.r),
    P = by('P'),
    C = by('C'),
    R = by('R');
  const fallback = (l, m) => (l.length ? l : recipeBank().filter((r) => r.moment === m));
  const Pl = fallback(P, 'P'),
    Cl = fallback(C, 'C'),
    Rl = fallback(R, 'R');
  const twoDays = p?.deuxJours !== false,
    pickP = makePicker(Pl, lastUsed, p, startMonday),
    pickC = makePicker(Cl, lastUsed, p, startMonday),
    pickR = makePicker(Rl, lastUsed, p, startMonday);
  const weeks = [],
    rules = semaineRules(),
    famLast = familyLastDates(lastUsed, Rl);
  let lastProtein = null;
  for (let w = 0; w < nWeeks; w++) {
    const ws = shiftDate(startMonday, w * 7),
      nMain = twoDays ? 4 : 7,
      day = (i) => (twoDays ? [0, 0, 1, 1, 2, 2, 3][i] : i),
      lunch = [],
      dinner = [],
      inWeek = new Set(),
      quota = makeWeekQuota(rules, famLast),
      weight = (k) => (twoDays ? [2, 2, 2, 1][k] : 1);
    let wRem = MAIN_MEALS;
    // plats principaux : distincts dans la semaine, quotas de « Ma semaine type », alternance des protéines
    for (let k = 0; k < nMain; k++) {
      const date = shiftDate(ws, twoDays ? [0, 2, 4, 6][k] : k),
        wk = weight(k);
      for (const out of [lunch, dinner]) {
        const r = pickR(date, inWeek, lastProtein, (x) => quota.key(x, wk, wRem, date));
        inWeek.add(r.code);
        quota.add(r, wk, date);
        wRem -= wk;
        lastProtein = proteinOf(r);
        out.push(r);
      }
    }
    const plan = {};
    for (let i = 0; i < 7; i++) {
      const date = shiftDate(ws, i),
        p0 = pickP(date),
        c1 = pickC(date),
        c2 = pickC(date, new Set([c1.code]));
      plan[String(i + 1)] = [p0.code, c1.code, lunch[day(i)].code, c2.code, dinner[day(i)].code];
    }
    weeks.push({startDate: ws, label: `Menus semaine ${w + 1} (proposés)`, rev: 1, plan});
  }
  return weeks;
}
// Fiche #23 : refaire les menus à partir du lundi suivant (semaine en cours et courses inchangées).
// Seulement pour des menus créés depuis la banque : un cycle publié (menus/cycle.json) n'est pas écrasé.
function canRegenerateMenus() {
  return data.meta?.menusFrom === 'banque';
}
function regenerateFromNextWeek() {
  if (!canRegenerateMenus()) return false;
  const start = shiftDate(weekStartOf(todayISO()), 7),
    weeks = generateCycle(data.profile, start, 5, lastUsedMapBefore(start));
  recipeBank().forEach((r) => {
    if (!data.meals[r.code]) data.meals[r.code] = {nom: r.nom, details: r.details, ing: r.ing || [], kcal: r.kcal};
  });
  data.weeks = weeks.map((w, i) => ({
    ...w,
    label: `Menus semaine ${i + 2} (refaits)`,
    meals: {},
    basePlan: w.plan,
    swaps: [],
  }));
  data.meta.menusReviewedAt = new Date().toISOString();
  save();
  return true;
}
// Historique jusqu'à une date (exclut les semaines prévues à partir de cette date, qui vont être refaites)
function lastUsedMapBefore(start) {
  const keep = data.weeks;
  data.weeks = (data.weeks || []).filter((w) => w.startDate < start);
  const m = lastUsedMap();
  data.weeks = keep;
  return m;
}
/* Fiche #36 : semaines créées automatiquement, toujours WEEKS_AHEAD semaines prêtes à l'avance.
   Seulement pour les menus créés depuis la banque : un cycle publié n'est jamais touché. */
const WEEKS_AHEAD = 3;
function ensureFutureWeeks() {
  if (!canRegenerateMenus() || !data.current) return false;
  let ch = false;
  const t = todayISO();
  for (let guard = 0; guard < 10; guard++) {
    const future = (data.weeks || []).filter((w) => w.startDate > t).length;
    if (future >= WEEKS_AHEAD) break;
    const last = data.weeks.length ? data.weeks[data.weeks.length - 1].startDate : data.current.startDate,
      // après une longue absence, on ne recrée pas les semaines passées : on repart de la semaine en cours
      start = [shiftDate(last, 7), weekStartOf(t)].sort()[1],
      [w] = generateCycle(data.profile, start, 1, lastUsedMap());
    data.meta.weekNo = num(data.meta.weekNo, 5) + 1;
    data.weeks.push({
      ...w,
      label: `Menus semaine ${data.meta.weekNo} (proposés)`,
      meals: {},
      basePlan: w.plan,
      swaps: [],
    });
    ch = true;
  }
  if (ch)
    recipeBank().forEach((r) => {
      if (!data.meals[r.code]) data.meals[r.code] = {nom: r.nom, details: r.details, ing: r.ing || [], kcal: r.kcal};
    });
  return ch;
}
function regenButtonHTML() {
  if (canRegenerateMenus())
    return `<button type="button" data-regen style="margin-top:8px;width:100%">🔄 Refaire mes menus à partir de lundi prochain</button>`;
  // Cycle publié (ex. menus importés) : on propose de passer aux menus créés par l'app, sans toucher la semaine en cours.
  return data.current
    ? `<button type="button" data-tobank style="margin-top:8px;width:100%">🔄 Passer aux menus créés par l’app (à partir de lundi prochain)</button>`
    : '';
}
// Passe un cycle publié aux menus de la banque : semaine en cours, historique et notes inchangés.
function switchToBankMenus() {
  if (canRegenerateMenus() || !data.current) return false;
  const prev = data.meta.menusFrom;
  data.meta.menusFrom = 'banque';
  if (regenerateFromNextWeek()) return true;
  data.meta.menusFrom = prev;
  return false;
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-tobank]')) {
    if (
      !confirm(
        'Passer aux menus créés par l’app à partir de lundi prochain ?\nLa semaine en cours ne change pas. Les semaines suivantes prévues sont remplacées par des menus tirés de la banque de recettes, selon ton profil et « Ma semaine type ».',
      )
    )
      return;
    if (switchToBankMenus()) {
      renderAll();
      toast('Menus de l’app prêts à partir de lundi prochain.');
    }
    return;
  }
  if (!e.target.closest('[data-regen]')) return;
  if (!confirm('Refaire les menus à partir de lundi prochain ? La semaine en cours ne change pas.')) return;
  if (regenerateFromNextWeek()) {
    renderAll();
    toast('Nouveaux menus prêts à partir de lundi prochain.');
  }
});
function proposeMenusFromBank() {
  const p = data.profile,
    start = weekStartOf(todayISO()),
    weeks = generateCycle(p, start);
  data.meals = {};
  recipeBank().forEach((r) => {
    data.meals[r.code] = {nom: r.nom, details: r.details, ing: r.ing || [], kcal: r.kcal};
  });
  data.current = {startDate: start, label: weeks[0].label, rev: 1, basePlan: weeks[0].plan, swaps: []};
  data.plan = effPlan(data.current);
  data.settings.menuLabel = weeks[0].label;
  data.weeks = weeks.slice(1).map((w) => ({...w, meals: {}, basePlan: w.plan, swaps: []}));
  data.history = {};
  data.meta.menusFrom = 'banque';
  data.meta.menusReviewedAt = new Date().toISOString();
  save();
}
/* ---------- Écran « Recettes » ---------- */
let recipeFilter = {moment: '', cuisine: '', budget: '', temps: '', q: '', compat: true};
function filteredRecipes() {
  const f = recipeFilter,
    ex = profileExclusions(data.profile),
    q = nrm(f.q).trim();
  return recipeBank().filter(
    (r) =>
      (!f.moment || r.moment === f.moment) &&
      (!f.cuisine || r.cuisine === f.cuisine) &&
      (!f.budget || r.budget === f.budget) &&
      (!f.temps || r.temps === f.temps) &&
      (!q || r.text.includes(q)) &&
      (!f.compat || isCompatible(r, ex)),
  );
}
function selectHTML(id, label, opts, val) {
  return `<div class="field grow"><label for="${id}">${label}</label><select id="${id}" data-rf="${id.slice(3)}"><option value="">Tous</option>${Object.entries(
    opts,
  )
    .map(([k, l]) => `<option value="${k}" ${val === k ? 'selected' : ''}>${esc(l)}</option>`)
    .join('')}</select></div>`;
}
function renderRecipes() {
  if (!$('menuRecipes')) return;
  const f = recipeFilter;
  if (!$('rf-moment'))
    $('recipeFilters').innerHTML =
      `<div class="field"><label for="rf-q">Chercher</label><input id="rf-q" data-rf="q" type="search" placeholder="Ex. poulet, plantain, soupe"></div>
    <div class="row wrap">${selectHTML('rf-moment', 'Moment', MOMENTS, f.moment)}${selectHTML('rf-cuisine', 'Cuisine', CUISINES, f.cuisine)}</div>
    <div class="row wrap">${selectHTML('rf-budget', 'Budget', BUDGETS, f.budget)}${selectHTML('rf-temps', 'Préparation', TEMPS, f.temps)}</div>
    <label class="small"><input type="checkbox" id="rf-compat" data-rf="compat" ${f.compat ? 'checked' : ''}> Seulement les recettes compatibles avec mon profil</label>`;
  if (!$('creator'))
    $('recipeFilters')
      .closest('.card')
      .insertAdjacentHTML(
        'afterend',
        '<div class="row wrap"><button class="primary grow" id="crNew">+ Créer ma recette</button></div><div id="creator"></div>',
      );
  const list = filteredRecipes();
  $('recipeCount').textContent = `${list.length} recette${list.length > 1 ? 's' : ''}`;
  $('recipeList').innerHTML =
    list
      .map(
        (
          r,
        ) => `<details class="day-panel"><summary>${esc(r.nom)} <span class="muted small">· ≈ ${fmtK(r.kcal)} kcal</span></summary><div class="day-content">
        <div class="row wrap" style="gap:6px;margin-bottom:6px"><span class="pill">${esc(MOMENTS[r.moment])}</span><span class="pill">${esc(CUISINES[r.cuisine])}</span><span class="pill">${esc(BUDGETS[r.budget])}</span><span class="pill">${esc(TEMPS[r.temps])}</span></div>
        ${r.tags.length ? `<div class="small muted">Contient / repère : ${esc(r.tags.map((t) => TAGS[t][1]).join(', '))}</div>` : ''}
        ${photoBlock(r)}<div class="meal-detail">${esc(r.details || '')}</div>${fruitHintHTML(r)}${r.custom ? portionCalcHTML(r.code) : ''}</div></details>`,
      )
      .join('') || '<div class="empty">Aucune recette ne correspond à ces filtres.</div>';
}
document.addEventListener('input', (e) => {
  const k = e.target.dataset?.rf;
  if (!k) return;
  recipeFilter[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  renderRecipes();
});
/* ---------- Plats équivalents (fiche #4) ----------
   Même moment de la journée, calories à ±15 % du repas prévu, compatibles avec le profil. */
const SLOT_MOMENT = ['P', 'C', 'R', 'C', 'R'];
// options ajoutées à la demande, proposées même hors de la fourchette de calories
const PINNED = {0: ['P6'], 1: ['C5'], 2: ['DCR'], 3: ['C5'], 4: ['DCR']};
function equivalents(code, slot, max = 8) {
  const planned = data.meals[code],
    k0 = kcalOf(code),
    name0 = nrm(planned?.nom),
    ex = profileExclusions(data.profile);
  return recipeBank()
    .filter(
      (r) =>
        r.moment === SLOT_MOMENT[slot] &&
        nrm(r.nom) !== name0 &&
        isCompatible(r, ex) &&
        (!k0 || Math.abs(r.kcal - k0) <= k0 * 0.15),
    )
    .sort((a, b) => Math.abs(a.kcal - k0) - Math.abs(b.kcal - k0))
    .slice(0, max);
}
function pinnedOptions(slot) {
  const ex = profileExclusions(data.profile);
  return (PINNED[slot] || []).filter((c) => {
    const r = recipeBank().find((x) => x.code === c);
    return r && isCompatible(r, ex);
  });
}
// Garantit qu'une recette de la banque est disponible dans les repas de la personne.
function ensureMeal(code) {
  if (data.meals[code]) return;
  const r = recipeBank().find((x) => x.code === code);
  if (r) data.meals[code] = {nom: r.nom, details: r.details, ing: r.ing || [], kcal: r.kcal};
}
