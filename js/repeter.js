'use strict';
/* OliWeight — Répéter un plat ou une journée (fiche #59, séance grill-me du 2026-12-14)
   « Répéter ce plat… » / « Répéter cette journée… » dans Menus : le plat (ou les 5 repas) du jour choisi est recopié
   sur les jours cochés de la semaine affichée. Chaque copie est une opération « repl » marquée rep:<id> dans w.swaps.
   Règles validées avec Bertrand :
   - jours passés et repas déjà notés jamais touchés ; la répétition ne sort pas de la semaine affichée ;
   - « Ma semaine type » prévient sans bloquer ; journée entière répétée 2 semaines de suite → proposition de varier ;
   - même portion chaque jour pour un plat répété (boîtes identiques) : les autres repas s'ajustent ;
   - les jours répétés forment un bloc : « Pas cette semaine » l'adapte d'un seul coup ; un jour changé à la main
     sort seul du bloc ;
   - conservation (Santé Canada : restes 3 à 4 jours au réfrigérateur, sinon congélateur) : rappels de cuisson,
     de congélation et de décongélation pour les dîners et soupers ; étiquette par plat « Se congèle » ou
     « À assembler le jour même » (docs/CONSERVATION.md, relue par Bertrand). */

// Plats principaux qui ne se congèlent pas entiers (crudités, salade, œufs) : on prépare la base, on assemble le jour même.
const ASSEMBLER = new Set([
  'poulet grille, riz basmati et salade',
  'salade composee au poulet grille',
  'salade de lentilles et feta',
  'wrap au poulet et crudites',
  'bol mediterraneen',
  'oeufs brouilles aux legumes',
  'filet de porc grille, plantain vapeur et salade',
  'bol de riz au thon et legumes',
  'garba : tilapia grille, attieke et crudites',
]);
const COOKED_SLOTS = [2, 4]; // dîner, souper : cuisinés à l'avance
const FRIDGE_DAYS = 3; // portions mangées plus de 3 jours après la cuisson : au congélateur
function listFr(a) {
  return a.length > 1 ? a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1] : a.join('');
}
function conservOf(m) {
  return ASSEMBLER.has(nrm(m?.nom || '')) ? 'assembler' : 'congele';
}
/* ---------- Blocs ---------- */
// Dernière opération qui touche le repas (jour, créneau) de la semaine w
function lastOpAt(w, day, slot) {
  const d = String(day),
    ops = w?.swaps || [];
  for (let k = ops.length - 1; k >= 0; k--) {
    const op = ops[k];
    if (op.mode === 'repl' && String(op.day) === d && op.slot === slot) return op;
    if (op.mode === 'slot' && op.slot === slot && (String(op.a) === d || String(op.b) === d)) return op;
    if (op.mode === 'bloc') return op;
  }
  return null;
}
function inBlock(w, day, slot, id) {
  const op = lastOpAt(w, day, slot);
  return !!op && op.rep === id && !(w === data.current && data.logs[dayDate(w.startDate, day)]?.alt?.[slot]);
}
// Jours du bloc id pour ce créneau (un jour changé à la main en sort)
function repDays(w, id, slot) {
  return ['1', '2', '3', '4', '5', '6', '7'].filter((d) => inBlock(w, d, slot, id));
}
function repBlockAt(w, day, slot) {
  const op = lastOpAt(w, day, slot);
  if (!op?.rep || !inBlock(w, day, slot, op.rep)) return null;
  const days = repDays(w, op.rep, slot);
  return days.length >= 2 ? {id: op.rep, days, slot} : null;
}
/* ---------- Portions : même portion chaque jour pour un plat répété ---------- */
// Facteur uniforme (sans répétition) d'une journée d'une semaine quelconque
function planBaseFactor(w, date) {
  if (w === data.current) return basePortionFactor(date);
  const plan = effPlan(w)[String(dayIndex(date))] || [],
    kept = activeSlots(date).reduce((t, i) => t + (plan[i] ? kcalOf(plan[i], mealOfWeek(w, plan[i])) : 0), 0);
  return kept > 0 ? clamp(Math.floor((dayGoal(date) / kept) * 20 + 1e-9) / 20, 0.6, 1.6) : 1;
}
// Le plus petit facteur des jours du bloc (pas la moyenne) : le prévu ne dépasse jamais l'objectif d'aucun jour.
function repFactor(w, b) {
  return Math.min(...b.days.map((d) => planBaseFactor(w, dayDate(w.startDate, d))));
}
// Portion d'un repas dans l'écran Menus, pour n'importe quelle semaine : même calcul que l'écran Aujourd'hui (3.30.1)
function menuFactor(w, date, slot) {
  if (!w || w === data.current) return portionFactor(date, slot);
  const day = String(dayIndex(date)),
    plan = effPlan(w)[day] || [],
    k = (i) => (plan[i] ? kcalOf(plan[i], mealOfWeek(w, plan[i])) : 0),
    fx = {};
  activeSlots(date).forEach((i) => {
    const b = repBlockAt(w, day, i);
    if (b) fx[i] = repFactor(w, b);
  });
  if (fx[slot] != null) return fx[slot];
  const act = activeSlots(date),
    fixedK = act.filter((i) => fx[i] != null).reduce((t, i) => t + k(i) * fx[i], 0),
    free = act.filter((i) => fx[i] == null).reduce((t, i) => t + k(i), 0);
  if (!fixedK || !(free > 0)) return planBaseFactor(w, date);
  return clamp(Math.floor(((dayGoal(date) - fixedK) / free) * 20 + 1e-9) / 20, 0.6, 1.6);
}
// Repas à portion fixe ce jour-là (semaine en cours) : {créneau: facteur}
function fixedSlots(date) {
  const w = data.current;
  if (!w || weekStartOf(date) !== w.startDate) return {};
  const day = String(dayIndex(date)),
    out = {};
  activeSlots(date).forEach((i) => {
    const b = repBlockAt(w, day, i);
    if (b && !isCustomCode(effCode(date, i))) out[i] = repFactor(w, b);
  });
  return out;
}
/* ---------- Résumé, application, annulation ---------- */
function newRepId() {
  return 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
}
function familyIssues(plan, mealOf) {
  const rules = semaineRules(),
    c = weekFamilyCounts(plan, mealOf);
  return FAMILIES.flatMap(([k, l]) => {
    const n = c[k] || 0,
      r = rules[k],
      max = r.max === 'mois' ? 1 : r.max;
    const out = [];
    if (typeof max === 'number' && n > max) out.push(`${l} ${n} (maximum ${max})`);
    if (r.min && n < r.min) out.push(`${l} ${n} (minimum ${r.min})`);
    return out;
  });
}
// Copie le(s) repas du jour src sur les jours cochés. Retourne le résumé ; ne modifie w que si apply.
function repeatInto(w, src, slots, days, kind, apply) {
  const target = apply ? w : clone(w),
    keepPlan = data.plan,
    id = newRepId(),
    before = effPlan(target),
    mealOf = (c) => mealOfWeek(target, c),
    issuesBefore = new Set(familyIssues(before, mealOf)),
    done = [];
  slots.forEach((s) => {
    const code = before[String(src)]?.[s];
    if (!code) return;
    const all = [String(src), ...days.map(String)].filter((d, k, a) => a.indexOf(d) === k);
    const ok = all.filter((d) => !weekLocked(target, d, s));
    if (ok.filter((d) => d !== String(src)).length === 0) return;
    target.swaps = target.swaps || [];
    ok.forEach((d) => target.swaps.push({mode: 'repl', day: d, slot: s, code, rep: id}));
    done.push({slot: s, code, days: ok});
  });
  if (done.length) {
    target.reps = {...(target.reps || {}), [id]: {kind, src: String(src), slots: done.map((x) => x.slot)}};
    adaptWeek(target); // « Pas cette semaine » s'applique aussi aux plats répétés
  }
  if (!apply) data.plan = keepPlan;
  const after = effPlan(target),
    issues = familyIssues(after, mealOf).filter((x) => !issuesBefore.has(x)),
    again = kind === 'jour' && data.meta?.dayRepWeek === shiftDate(w.startDate, -7);
  return {id, done, issues, again, target};
}
function repSummary(res, kind) {
  const names = (ds) => listFr(ds.map((d) => DAYS[d].toLowerCase()));
  const lines = [];
  if (kind === 'jour') lines.push(`Journée recopiée : ${names(res.done[0].days)}.`);
  else
    res.done.forEach((x) =>
      lines.push(
        `${mealName(mealOfWeek(res.target, x.code))} (${SLOT_LABEL[x.slot]}) : ${names(x.days)}, ${x.days.length} jours.`,
      ),
    );
  res.done
    .filter((x) => COOKED_SLOTS.includes(x.slot) && x.days.length > FRIDGE_DAYS)
    .forEach((x) => {
      const m = mealOfWeek(res.target, x.code),
        late = x.days.slice(FRIDGE_DAYS);
      lines.push(
        conservOf(m) === 'congele'
          ? `🧊 ${mealName(m)} : les portions de ${names(late)} iront au congélateur, partie cuite seulement (au-delà de ${FRIDGE_DAYS} jours au frigo). L'app te le rappellera.`
          : `🥗 ${mealName(m)} : prépare la base cuite d'avance et ajoute la salade ou les crudités le jour même. L'app te le rappellera.`,
      );
    });
  if (res.issues.length) lines.push(`⚠️ « Ma semaine type » : ${res.issues.join(', ')}.`);
  if (res.again)
    lines.push(
      '💡 Tu as déjà répété une journée entière la semaine dernière. Varier les plats d’une semaine à l’autre apporte plus de vitamines et de minéraux.',
    );
  lines.push('Les portions de ce plat seront les mêmes chaque jour ; les autres repas s’ajustent.');
  return lines.join('\n');
}
function repeatWeek() {
  return viewObj() || data.current;
}
function doRepeat(src, slots, days, kind) {
  const w = repeatWeek();
  if (!w || !days.length) return toast('Coche au moins un jour.');
  const probe = repeatInto(w, src, slots, days, kind, false);
  if (!probe.done.length) return toast('Rien à répéter : ces jours sont déjà passés ou notés.');
  if (!confirm(repSummary(probe, kind) + '\n\nRépéter ?')) return;
  repeatInto(w, src, slots, days, kind, true);
  if (kind === 'jour') data.meta.dayRepWeek = w.startDate;
  if (w === data.current) data.plan = effPlan(data.current);
  save();
  renderMenus();
  renderToday();
  toast(kind === 'jour' ? 'Journée répétée.' : 'Plat répété.');
}
function undoRepeat(id) {
  const w = repeatWeek();
  if (!w) return;
  if (!confirm('Annuler la répétition ? Les plats d’origine reviennent sur les jours à venir.')) return;
  w.swaps = (w.swaps || []).filter((op) => op.rep !== id || weekLocked(w, op.day, op.slot));
  if (w.reps) delete w.reps[id];
  adaptWeek(w);
  if (w === data.current) data.plan = effPlan(data.current);
  save();
  renderMenus();
  renderToday();
  toast('Répétition annulée.');
}
/* ---------- Écran Menus ---------- */
function repDayPicker(src, kindAttr, slot) {
  const w = repeatWeek(),
    lockedDay = (d) => (slot === null ? [0, 1, 2, 3, 4].every((s) => weekLocked(w, d, s)) : weekLocked(w, d, slot));
  const boxes = ['1', '2', '3', '4', '5', '6', '7']
    .map((d) => {
      const dis = d === String(src) || lockedDay(d),
        on = !dis && Number(d) > Number(src);
      return `<label class="rep-day ${dis ? 'muted' : ''}"><input type="checkbox" value="${d}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}>${DAYS[d].slice(0, 3)}</label>`;
    })
    .join('');
  return `<div class="rep-days" role="group" aria-label="Jours">${boxes}</div><button type="button" data-rep-go="${kindAttr}" data-rep-src="${esc(src)}" data-rep-slot="${slot === null ? '' : slot}">Répéter</button>`;
}
function repeatMealHTML(day, slot, code) {
  const w = repeatWeek();
  if (!w || !code) return '';
  const b = repBlockAt(w, day, slot);
  const info = b
    ? `<div class="small rep-info">${ico('repeat', 16)} Répété : ${b.days.map((d) => DAYS[d].slice(0, 3).toLowerCase()).join(', ')} <button type="button" class="small-btn" data-rep-undo="${esc(b.id)}">Annuler la répétition</button></div>`
    : '';
  if (weekLocked(w, day, slot)) return info;
  return `${info}<details class="small rep-box"><summary class="muted">${ico('repeat', 16)}Répéter ce plat…</summary>${repDayPicker(day, 'plat', slot)}</details>`;
}
function repeatDayHTML(day) {
  const w = repeatWeek();
  if (!w || [0, 1, 2, 3, 4].every((s) => weekLocked(w, day, s))) return '';
  return `<details class="small rep-box"><summary class="muted">${ico('repeat', 16)}Répéter cette journée…</summary>${repDayPicker(day, 'jour', null)}</details>`;
}
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-rep-go]');
  if (go) {
    const box = go.closest('details'),
      days = [...box.querySelectorAll('.rep-days input:checked')].map((x) => x.value),
      kind = go.dataset.repGo,
      slots = kind === 'jour' ? [0, 1, 2, 3, 4] : [Number(go.dataset.repSlot)];
    doRepeat(go.dataset.repSrc, slots, days, kind);
    return;
  }
  const un = e.target.closest('[data-rep-undo]');
  if (un) undoRepeat(un.dataset.repUndo);
});
/* ---------- Rappels dans Aujourd'hui : cuisson, congélation, décongélation ---------- */
function repReminders(today = todayISO()) {
  const out = [],
    seen = data.meta?.repSeen || {},
    weeks = [data.current, ...(data.weeks || [])].filter(Boolean);
  weeks.forEach((w) => {
    Object.keys(w.reps || {}).forEach((id) =>
      COOKED_SLOTS.forEach((slot) => {
        const days = repDays(w, id, slot);
        if (days.length < 2) return;
        const dates = days.map((d) => dayDate(w.startDate, d)),
          code = effPlan(w)[days[0]]?.[slot],
          m = mealOfWeek(w, code),
          first = dates[0],
          cookKey = `${id}-${slot}-cook`;
        // la veille du premier jour et le premier jour : quoi cuisiner, en quelle quantité, quoi congeler
        if ((today === shiftDate(first, -1) || today === first) && !seen[cookKey]) {
          const f = repFactor(w, {days}),
            total = scaleText(m.details || '', f * days.length),
            late = dates.slice(FRIDGE_DAYS),
            keep =
              late.length === 0
                ? ''
                : conservOf(m) === 'congele'
                  ? `<br>🧊 Congèle dès qu’elles ont refroidi les portions de ${listFr(late.map((d) => fmtDate(d, {weekday: 'long'})))} (la partie cuite ; crudités et pain le jour même).`
                  : `<br>🥗 Garde au frigo la base des ${FRIDGE_DAYS} premiers jours, congèle le reste. Ajoute la salade ou les crudités le jour même.`;
          out.push(
            `<div class="alert info banner">${ico('bowl')}<div class="banner-body"><b>${esc(mealName(m))}</b> : ${days.length} jours (${dates.map((d) => fmtDate(d, {weekday: 'short'})).join(', ')}). Pour ${days.length} jours, prépare : ${esc(total)} Partage en ${days.length} portions égales.${keep}<div class="row" style="margin-top:8px"><button type="button" data-rep-ok="${esc(cookKey)}">C’est noté</button></div></div></div>`,
          );
        }
        // la veille d'une portion congelée : la sortir
        dates.slice(FRIDGE_DAYS).forEach((d) => {
          const k = `${id}-${slot}-${d}-thaw`;
          if (today === shiftDate(d, -1) && !seen[k])
            out.push(
              `<div class="alert info banner">${ico('info')}<div class="banner-body">Sors du congélateur la portion de demain (${esc(mealName(m))}) et mets-la au frigo.<div class="row" style="margin-top:8px"><button type="button" data-rep-ok="${esc(k)}">C’est fait</button></div></div></div>`,
            );
        });
      }),
    );
  });
  return out;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-rep-ok]');
  if (!b) return;
  data.meta.repSeen = {...(data.meta.repSeen || {}), [b.dataset.repOk]: todayISO()};
  // ménage : on oublie les rappels de plus de 30 jours
  const old = shiftDate(todayISO(), -30);
  Object.keys(data.meta.repSeen).forEach((k) => {
    if (data.meta.repSeen[k] < old) delete data.meta.repSeen[k];
  });
  save();
  renderToday();
});
