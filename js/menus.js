'use strict';
/* OliWeight — semaines de menus, échanges de jours, liste de courses */
/* ---------- Menus et courses ---------- */
function weekStartOf(date) {
  const d = dateObj(date);
  d.setDate(d.getDate() - ((d.getDay() || 7) - 1));
  return localDate(d);
}
function weekKey() {
  return weekStartOf(todayISO());
}
function weekEnd(start) {
  return shiftDate(start, 6);
}

function swapPlan(plan, sw) {
  const p = clone(plan),
    g = (k) => p[String(k)] || [];
  // fiche #47 : changer un plat ('repl') ou échanger un repas entre deux jours ('slot')
  if (sw.mode === 'repl') {
    const d = g(sw.day).slice();
    if (d.length) d[sw.slot] = sw.code;
    p[sw.day] = d;
    return p;
  }
  if (sw.mode === 'slot') {
    const a = g(sw.a).slice(),
      b = g(sw.b).slice(),
      t = a[sw.slot];
    a[sw.slot] = b[sw.slot];
    b[sw.slot] = t;
    p[sw.a] = a;
    p[sw.b] = b;
    return p;
  }
  if (sw.mode === 'bloc') {
    const A = BLOCS[sw.a],
      B = BLOCS[sw.b];
    if (!A || !B) return p;
    [0, 1].forEach((i) => {
      const t = p[A[i]];
      p[A[i]] = p[B[i]];
      p[B[i]] = t;
    });
  } else if (sw.mode === 'day') {
    const t = p[sw.a];
    p[sw.a] = p[sw.b];
    p[sw.b] = t;
  } else {
    const idx = sw.mode === 'souper' ? 4 : 2,
      a = g(sw.a).slice(),
      b = g(sw.b).slice();
    const t = a[idx];
    a[idx] = b[idx];
    b[idx] = t;
    p[sw.a] = a;
    p[sw.b] = b;
  }
  return p;
}
function effPlan(w) {
  return (w.swaps || []).reduce(swapPlan, clone(w.basePlan || {}));
}
function validWeek(w) {
  return (
    w &&
    isDate(w.startDate) &&
    w.plan &&
    typeof w.plan === 'object' &&
    Object.entries(w.plan).every(([k, v]) => /^[1-7]$/.test(k) && Array.isArray(v) && v.length === 5)
  );
}
function cleanMeals(m) {
  const out = {};
  Object.entries(m || {}).forEach(([k, v]) => {
    if (/^[\w-]{1,8}$/.test(k) && v && typeof (v.nom ?? v.name) === 'string')
      out[k] = {
        nom: String(v.nom ?? v.name).slice(0, 100),
        details: String(v.details || '').slice(0, 900),
        ing: Array.isArray(v.ing) ? v.ing.map(String).slice(0, 40) : [],
        ...(num(v.kcal, 0) > 0 ? {kcal: Math.round(num(v.kcal))} : {}),
      };
  });
  return out;
}
// Ajoute ou met à jour des semaines (fichier, repo ou cycle intégré). Une semaine n'est remplacée que si sa révision est plus récente ; les échanges de jours sont conservés.
function mergeWeeks(d, list) {
  let n = 0;
  const today = todayISO();
  (list || []).forEach((raw) => {
    const w = {...raw, plan: raw.plan || raw.basePlan};
    if (!validWeek(w)) return;
    const rev = num(w.rev, 1),
      meals = cleanMeals(w.meals);
    if (d.current && w.startDate === d.current.startDate) {
      if (rev > num(d.current.rev, 0)) {
        Object.assign(d.meals, meals);
        d.current.basePlan = {...d.current.basePlan, ...clone(w.plan)};
        d.current.rev = rev;
        if (w.label) {
          d.current.label = String(w.label).slice(0, 60);
          d.settings.menuLabel = d.current.label;
        }
        d.plan = effPlan(d.current);
        n++;
      }
      return;
    }
    if (weekEnd(w.startDate) < today) return;
    const ex = d.weeks.find((x) => x.startDate === w.startDate);
    if (!ex) {
      d.weeks.push({
        startDate: w.startDate,
        label: String(w.label || '').slice(0, 60),
        rev,
        meals,
        basePlan: clone(w.plan),
        swaps: [],
      });
      n++;
    } else if (rev > num(ex.rev, 0)) {
      ex.rev = rev;
      ex.meals = meals;
      ex.basePlan = clone(w.plan);
      if (w.label) ex.label = String(w.label).slice(0, 60);
      n++;
    }
  });
  d.weeks.sort((a, b) => a.startDate.localeCompare(b.startDate));
  return n;
}
// Le lundi, la semaine suivante devient la semaine en cours ; l'ancienne est archivée pour l'historique.
function applyDueWeeks() {
  let ch = false;
  const t = todayISO();
  while (data.weeks.length && data.weeks[0].startDate <= t) {
    const w = data.weeks.shift();
    if (data.current) data.history[data.current.startDate] = clone(data.plan);
    Object.assign(data.meals, w.meals || {});
    data.current = {
      startDate: w.startDate,
      label: w.label,
      rev: w.rev,
      basePlan: w.basePlan,
      swaps: w.swaps || [],
      ...(w.unavail ? {unavail: w.unavail} : {}),
    };
    data.plan = effPlan(data.current);
    if (w.label) data.settings.menuLabel = w.label;
    ch = true;
  }
  // Menus refaits une fois pour tout le monde (nouvelles recettes de la banque) : voir patch « menus-refaits-2026-12 »
  if (data.meta.regenPending && data.current) {
    delete data.meta.regenPending;
    if (typeof switchToBankMenus === 'function' && (switchToBankMenus() || regenerateFromNextWeek())) ch = true;
  }
  // fiche #36 : ne jamais tomber à court de semaines (menus créés depuis la banque), puis appliquer celle du jour
  if (typeof ensureFutureWeeks === 'function' && ensureFutureWeeks()) {
    ch = true;
    applyDueWeeks();
  }
  return ch;
}
let menuTab = 'week',
  viewWeek = 'cur';
function viewObj() {
  if (viewWeek === 'cur') return null;
  const w = data.weeks.find((x) => x.startDate === viewWeek);
  if (!w) {
    viewWeek = 'cur';
    return null;
  }
  return w;
}
function vPlan() {
  const w = viewObj();
  return w ? effPlan(w) : data.plan;
}
function vMeal(code) {
  const w = viewObj();
  return (w && w.meals[code]) || data.meals[code] || {nom: code, details: '', ing: []};
}
function vStart() {
  const w = viewObj();
  return w ? w.startDate : data.current?.startDate || weekKey();
}
function usedOn(code) {
  return Object.entries(vPlan())
    .filter(([, arr]) => arr.includes(code))
    .map(([d]) => DAYS[d]);
}
function setMenuTab(t) {
  menuTab = t;
  document.querySelectorAll('[data-menutab]').forEach((x) => x.classList.toggle('active', x.dataset.menutab === t));
  $('menuWeek').classList.toggle('hidden', t !== 'week');
  $('menuShop').classList.toggle('hidden', t !== 'shop');
  $('menuRecipes').classList.toggle('hidden', t !== 'recipes');
  $('weekChips').classList.toggle('hidden', t === 'recipes');
  $('menuTitle').textContent = {week: 'Menus', shop: 'Courses', recipes: 'Recettes'}[t] || 'Menus';
  if (t === 'recipes') {
    $('menuLabel').textContent = 'Toutes les recettes d’OliWeight';
    renderRecipes();
  } else renderMenus();
}
function renderChips() {
  const opts = [['cur', 'Cette semaine']].concat(
    data.weeks.map((w) => [w.startDate, 'Sem. du ' + fmtDate(w.startDate, {day: 'numeric', month: 'short'})]),
  );
  $('weekChips').innerHTML = opts
    .map(([k, l]) => `<button data-week="${esc(k)}" class="${viewWeek === k ? 'active' : ''}">${esc(l)}</button>`)
    .join('');
}
function renderSwapSelects() {
  const mode = $('swapMode').value,
    cur = viewWeek === 'cur',
    today = dayIndex(todayISO());
  let opts =
    mode === 'bloc'
      ? [
          ['1', 'Lundi-Mardi'],
          ['3', 'Mercredi-Jeudi'],
          ['5', 'Vendredi-Samedi'],
        ]
      : DAYS.slice(1).map((d, i) => [String(i + 1), d]);
  if (cur) opts = opts.filter(([k]) => Number(k) >= today);
  const html = opts.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('');
  const a = $('swapA').value,
    b = $('swapB').value;
  $('swapA').innerHTML = html;
  $('swapB').innerHTML = html;
  if (opts.some((o) => o[0] === a)) $('swapA').value = a;
  if (opts.some((o) => o[0] === b) && b !== $('swapA').value) $('swapB').value = b;
  else {
    const o = opts.find((o) => o[0] !== $('swapA').value);
    if (o) $('swapB').value = o[0];
  }
  $('swapDo').disabled = opts.length < 2;
  $('swapUndo').disabled = !((viewObj() || data.current)?.swaps || []).length;
}
// « Renommer » : un surnom affiché partout (store.js : setSurnom), le nom d'origine reste visible en petit
function renameHTML(m) {
  if (!m?.nom) return '';
  const s = surnomOf(m.nom);
  return `<div class="rename" data-rename="${esc(m.nom)}"><button type="button" class="link-btn rename-open" data-rename-open>${ico('pencil', 16)}Renommer ce plat</button>${s ? `<span class="small muted rename-orig">Nom d’origine : ${esc(m.nom)}</span>` : ''}</div>`;
}
function renameFormHTML(nom) {
  const s = surnomOf(nom);
  return `<div class="field"><label>Nom affiché partout dans l’app</label><input data-rename-in aria-label="Nom affiché partout dans l’app" maxlength="${SURNOM_MAX}" value="${esc(s || nom)}" autocomplete="off"></div>
    <p class="small muted">Seul le nom change : la recette, les portions et les calories restent les mêmes.${s ? ` Nom d’origine : ${esc(nom)}.` : ''}</p>
    <div class="row wrap"><button type="button" class="primary" data-rename-save>Enregistrer</button><button type="button" data-rename-cancel>Annuler</button>${s ? '<button type="button" class="link-btn" data-rename-reset>Remettre le nom d’origine</button>' : ''}</div>`;
}
function renderMenus() {
  renderChips();
  const w = viewObj(),
    plan = vPlan(),
    st = vStart();
  $('menuLabel').textContent = (w ? w.label : data.current?.label || data.settings.menuLabel) || '';
  $('weekInfo').textContent =
    `Du ${fmtDate(st, {weekday: 'long', day: 'numeric', month: 'long'})} au ${fmtDate(weekEnd(st), {weekday: 'long', day: 'numeric', month: 'long'})}.${w ? ' Ces menus remplaceront automatiquement ceux de la semaine en cours le lundi.' : ''} Tu peux changer un plat des jours à venir ou échanger des jours.`;
  $('weekFamilies').innerHTML = weekFamiliesHTML(plan, vMeal);
  if (!$('semaineBox').closest('details').open) renderSemaine();
  const today = String(dayIndex(todayISO()));
  $('menuDays').innerHTML = Array.from({length: 7}, (_, i) => {
    const day = String(i + 1),
      arr = plan[day] || [],
      date = shiftDate(st, i),
      act = activeSlots(date),
      f = arr.map((_, j) => (act.includes(j) ? menuFactor(w, date, j) : 1)),
      k = arr.map((c, j) => Math.round(kcalOf(c, vMeal(c)) * f[j])); // portions de la personne, comme Aujourd'hui
    return `<details class="day-panel" ${!w && day === today ? 'open' : ''}><summary>${mealThumb(vMeal(arr[4]))}<span class="dp-txt"><b>${DAYS[day]} ${fmtDate(shiftDate(st, i), {day: 'numeric'})}</b><span class="dp-meta">${esc(mealName(vMeal(arr[4])))} · ≈ ${fmtK(act.reduce((t, j) => t + (k[j] || 0), 0))} kcal</span></span></summary><div class="day-content">${repeatDayHTML(day)}${SLOTS.map(
      (slot, j) => {
        const code = arr[j] || '';
        const m = vMeal(code);
        const others = usedOn(code).filter((d) => d !== DAYS[day]);
        return `<div class="meal-edit"><div class="me-head">${mealThumb(m)}<div class="me-txt"><div class="me-meta">${esc(slot)} · ${act.includes(j) ? `≈ ${fmtK(k[j] || 0)} kcal` : `pas dans tes ${act.length} repas`}${others.length ? ' · aussi ' + esc(others.join(', ')) : ''}</div><div class="me-name">${esc(mealName(m))}</div></div></div>${renameHTML(m)}${photoRowHTML(m)}${replSelectHTML(vStart(), day, j, code, f[j])}${repeatMealHTML(day, j, code)}<details class="chiffres small me-text"><summary class="muted">${ico('pencil', 16)}Modifier les détails (les calories ne changent pas)</summary>${f[j] && f[j] !== 1 ? `<p class="small muted">Quantités de la recette de base. Pour toi, l’app les multiplie par ${fr(f[j], 2)}, comme dans Aujourd’hui.</p>` : ''}<div class="field"><label>Détails et portions</label><textarea data-menu-details="${day}-${j}" maxlength="900">${esc(m.details)}</textarea></div></details></div>`;
      },
    ).join('')}</div></details>`;
  }).join('');
  renderSwapSelects();
  renderShop();
}
function shoppingItems() {
  const map = new Map(),
    plan = vPlan(),
    // semaine en cours : les plats changés pour un jour comptent dans la liste
    days = viewObj() ? Object.values(plan) : Object.keys(plan).map((d) => effCodes(shiftDate(vStart(), Number(d) - 1)));
  days.forEach((arr) =>
    arr.forEach((code) => {
      (vMeal(code).ing || []).forEach((raw) => {
        const [c, name] = String(raw).includes(':') ? String(raw).split(/:(.*)/s) : ['E', String(raw)];
        const k = ingKey(name);
        if (!k) return;
        if (!map.has(k)) map.set(k, {name: ingLabel(name), cat: CATS[c] ? c : 'E', codes: new Set()});
        map.get(k).codes.add(code);
      });
    }),
  );
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}
function shopChecked() {
  const st = vStart();
  data.shopByWeek = data.shopByWeek || {};
  Object.keys(data.shopByWeek).forEach((k) => {
    if (weekEnd(k) < shiftDate(todayISO(), -14)) delete data.shopByWeek[k];
  });
  if (!data.shopByWeek[st]) data.shopByWeek[st] = {};
  return data.shopByWeek[st];
}

/* ---------- Pesée ---------- */
