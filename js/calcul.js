'use strict';
/* OliWeight — « 🧮 Puis-je manger ça ? » (fiche #49, étape 2a de la calculatrice).
   Un seul moteur (base d'aliments, js/aliments.js) : on compose ce qu'on veut manger, l'app calcule les calories,
   compare au budget restant du jour et propose le repas restant le plus proche. Jamais de repas principal sauté :
   un plat trop léger pour remplacer un dîner ou un souper n'est pas proposé à sa place.
   Le panier vit en mémoire (rien n'est enregistré tant qu'on n'a pas choisi une action). */
let calcItems = [];
const CALC_MAIN_MIN = 0.5; // pour remplacer un dîner ou un souper, au moins la moitié de ses calories prévues
const MAIN_SLOTS = [0, 2, 4]; // petit-déjeuner, dîner, souper
const SNACK_MAX_OVER = 150; // une collation n'est remplacée que par quelque chose de taille proche (au plus +150 kcal)
const CALC_MAX_SWAPS = 3;

function calcItemKcal(it) {
  const g = it.qty * it.unitG;
  if (it.id) return foodNutrients(it.id, g)?.kcal || 0;
  return Math.round((it.k100 * g) / 100);
}
function calcItemProt(it) {
  return it.id ? foodNutrients(it.id, it.qty * it.unitG)?.prot || 0 : 0;
}
function calcTotals() {
  return calcItems.reduce((t, it) => ({kcal: t.kcal + calcItemKcal(it), prot: t.prot + calcItemProt(it)}), {
    kcal: 0,
    prot: 0,
  });
}
// Repas restants du jour : actifs et pas encore notés
function remainingSlots(date) {
  const l = data.logs[date];
  return activeSlots(date).filter((i) => !l?.meals?.[i]?.status);
}
function plannedRemainingKcal(date) {
  const l = data.logs[date];
  return remainingSlots(date).reduce((t, i) => t + slotKcal(date, i) + swapDelta(l?.meals?.[i]), 0);
}
/* Verdict : en extra (ce qui reste après les repas prévus) et à la place de chaque repas restant. */
function calcVerdict(date, kcal) {
  const free = Math.round(dayGoal(date) - eatenKcal(date).k - plannedRemainingKcal(date)),
    swaps = remainingSlots(date)
      .map((i) => {
        const planned = Math.round(slotKcal(date, i));
        const main = MAIN_SLOTS.includes(i);
        return {
          i,
          planned,
          diff: kcal - planned,
          ok: main ? kcal >= planned * CALC_MAIN_MIN : kcal - planned <= SNACK_MAX_OVER,
        };
      })
      .filter((s) => s.ok)
      .sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff))
      .slice(0, CALC_MAX_SWAPS);
  return {free, extraOver: kcal - Math.max(0, free), best: swaps[0] || null, swaps};
}
function slotName(i) {
  return SLOTS[i].split(' · ')[0];
}
// « du souper », « de la collation »
function slotOf(i) {
  const n = slotName(i).toLowerCase();
  return n.startsWith('collation') ? 'de la ' + n : 'du ' + n;
}
function calcVerdictHTML(date) {
  const {kcal, prot} = calcTotals();
  if (!calcItems.length) return '';
  const v = calcVerdict(date, kcal),
    sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmtK(Math.abs(n));
  const extra =
    v.extraOver <= REBAL_TOL
      ? `<div class="alert info">✅ En extra, ça rentre dans ta journée${v.free > 0 ? ` (il restait ≈ ${fmtK(v.free)} kcal)` : ''}.</div>`
      : `<div class="alert">En extra : ${sign(v.extraOver)} kcal au-dessus de ta journée prévue.</div>`;
  const best = v.best
    ? `<p class="small">Meilleur moment : <b>à la place ${esc(slotOf(v.best.i))}</b> (prévu ≈ ${fmtK(v.best.planned)} kcal, écart ${sign(v.best.diff)} kcal).</p>`
    : '<p class="small muted">Pas de repas restant de taille comparable : à garder en extra.</p>';
  const actions = [`<button class="primary" data-calc-do="extra">Ajouter en extra</button>`]
    .concat(
      v.swaps.map((s) => `<button data-calc-do="${s.i}">À la place ${esc(slotOf(s.i))} (${sign(s.diff)})</button>`),
    )
    .join('');
  return `<div class="calc-total"><b>≈ ${fmtK(kcal)} kcal</b>${prot ? ` · ${String(Math.round(prot)).replace('.', ',')} g de protéines` : ''}</div>${extra}${best}<div class="row wrap calc-actions">${actions}</div>`;
}
function calcItemHTML(it, j) {
  const opts = [{label: 'grammes', g: 1}, ...(it.id ? foodMeasures(it.id) : [])]
    .map(
      (m) =>
        `<option value="${m.g}" ${m.g === it.unitG && m.label === it.unitLabel ? 'selected' : ''} data-label="${esc(m.label)}">${esc(m.label)}${m.g !== 1 ? ` · ${fmtK(m.g)} g` : ''}</option>`,
    )
    .join('');
  return `<div class="calc-item"><div class="row between"><b class="small">${esc(it.name)}</b><button data-calc-del="${j}" aria-label="Retirer ${esc(it.name)}">✕</button></div>
<div class="row"><input type="number" min="0" max="5000" step="any" inputmode="decimal" value="${it.qty}" data-calc-qty="${j}" aria-label="Quantité" style="max-width:90px"><select data-calc-unit="${j}" aria-label="Unité">${opts}</select><span class="small muted">≈ ${fmtK(calcItemKcal(it))} kcal</span></div>
<div class="small muted">${esc(it.source)} · ${esc(cookHint(it.name, it.group))}</div></div>`;
}
// Le poids change à la cuisson (viande ≈ −25 %, riz cuit ≈ 3 fois le sec) : on dit lequel est attendu
function cookHint(name, group = '') {
  const n = nrm(name);
  if (/\bcrue?s?\b/.test(n))
    return /fruit|legume|vegetable/.test(nrm(group)) ? 'poids cru' : 'poids cru, avant cuisson';
  if (/\bsec\b|\bseche?s?\b/.test(n)) return 'poids sec, avant cuisson';
  if (/cuit|bouilli|grill|roti|frit|vapeur|braise|poele/.test(n)) return 'poids cuit, dans l’assiette';
  return 'vérifie : cru ou cuit ?';
}
function renderCalc() {
  const box = $('calcItems');
  if (!box) return;
  box.innerHTML = calcItems.map(calcItemHTML).join('');
  $('calcVerdict').innerHTML = calcVerdictHTML(selectedDate);
}
function renderCalcResults() {
  const q = $('calcSearch').value;
  if (!FOOD_DB) {
    $('calcResults').innerHTML = '<div class="small muted">Chargement de la base d’aliments…</div>';
    loadFoods()
      .then(renderCalcResults)
      .catch(() => {
        $('calcResults').innerHTML =
          '<div class="alert">Base d’aliments indisponible (hors ligne ?). Utilise « Aliment absent » ci-dessous.</div>';
      });
    return;
  }
  const res = searchFoods(q, 8);
  $('calcResults').innerHTML =
    nrm(q).trim().length < 2
      ? ''
      : res.length
        ? res
            .map(
              (f) =>
                `<button type="button" class="calc-hit" data-calc-add="${esc(f.id)}"><span>${esc(f.n)}</span><span class="muted small">${fmtK(f.k)} kcal/100 g</span></button>`,
            )
            .join('')
        : '<div class="small muted">Aucun aliment trouvé. Essaie un autre mot, ou « Aliment absent » ci-dessous.</div>';
}
function addCalcFood(id) {
  const f = FOOD_DB.byId.get(id);
  if (!f) return;
  calcItems.push({id, name: f.n, group: f.g, qty: 100, unitG: 1, unitLabel: 'grammes', source: foodSourceLabel(f)});
  $('calcSearch').value = '';
  $('calcResults').innerHTML = '';
  renderCalc();
}
function calcSummaryName() {
  return calcItems
    .map((it) => `${it.name.split(',')[0]} ${it.unitG === 1 ? fmtK(it.qty) + ' g' : it.qty + ' × ' + it.unitLabel}`)
    .join(' + ')
    .slice(0, 160);
}
function calcCommit(target) {
  const {kcal} = calcTotals(),
    l = logFor(selectedDate),
    name = calcSummaryName();
  if (target === 'extra') {
    l.extras = [...(l.extras || []), {name: name.slice(0, 60), kcal, calc: calcItems.map((it) => ({...it}))}];
    toast(`Ajouté en extra : +${fmtK(kcal)} kcal.`);
  } else {
    const i = Number(target);
    l.meals = l.meals || {};
    l.meals[i] = {...(l.meals[i] || {}), status: 'replaced', replacement: name, kcal};
    toast(`${slotName(i)} remplacé : ≈ ${fmtK(kcal)} kcal.`);
  }
  calcItems = [];
  save();
  renderToday();
  renderCalc();
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'calcSearch') renderCalcResults();
  const q = e.target.closest('[data-calc-qty]');
  if (q) {
    calcItems[q.dataset.calcQty].qty = Math.max(0, num(q.value, 0));
    $('calcVerdict').innerHTML = calcVerdictHTML(selectedDate);
    q.parentElement.querySelector('.muted').textContent = `≈ ${fmtK(calcItemKcal(calcItems[q.dataset.calcQty]))} kcal`;
  }
});
document.addEventListener('change', (e) => {
  const u = e.target.closest('[data-calc-unit]');
  if (!u) return;
  const it = calcItems[u.dataset.calcUnit],
    opt = u.selectedOptions[0];
  it.unitG = num(u.value, 1);
  it.unitLabel = opt.dataset.label;
  it.qty = it.unitG === 1 ? 100 : 1;
  renderCalc();
});
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-calc-add]');
  if (a) return addCalcFood(a.dataset.calcAdd);
  const d = e.target.closest('[data-calc-del]');
  if (d) {
    calcItems.splice(Number(d.dataset.calcDel), 1);
    return renderCalc();
  }
  const c = e.target.closest('[data-calc-do]');
  if (c) return calcCommit(c.dataset.calcDo);
  if (e.target.id === 'calcLabelAdd') {
    const n = $('calcLabelName').value.trim(),
      k = num($('calcLabelKcal').value, 0);
    if (!n || !(k > 0) || k > 900) {
      toast('Écris le nom et les kcal pour 100 g de l’étiquette (900 au plus).');
      return;
    }
    calcItems.push({
      id: null,
      k100: k,
      name: n.slice(0, 60),
      qty: 100,
      unitG: 1,
      unitLabel: 'grammes',
      source: 'Étiquette',
    });
    $('calcLabelName').value = '';
    $('calcLabelKcal').value = '';
    renderCalc();
  }
});
