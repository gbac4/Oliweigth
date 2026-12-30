'use strict';
/* OliWeight — les jours passés ne changent plus (3.30.2)
   Les portions sont calculées avec le budget. Sans mémoire, une hausse du budget changeait aussi les calories des
   jours déjà notés. Chaque jour noté garde donc : log.budget (kcal, 0 = pas de budget calculé) et log.nbRepas.
   Tant que c'est aujourd'hui, ces valeurs suivent le budget ; le lendemain, elles ne bougent plus. */
function dayNoted(l) {
  return Object.values(l?.meals || {}).some((m) => m?.status) || (l?.extras || []).length > 0;
}
function dayBudget(date) {
  const b = date < todayISO() ? data.logs[date]?.budget : undefined;
  return b === undefined ? kcalTarget() : b || null;
}
// Appelé avant chaque affichage, après syncRamp
function syncDayBudgets() {
  const today = todayISO(),
    now = kcalTarget() || 0,
    n = defaultMealCount(),
    r = data.settings.rampe;
  let changed = false;
  // premier jour de la montée : avant cette date, le budget était l'ancien (r.de)
  if (r && !r.fixe && r.de && !r.debut) {
    r.debut = r.le;
    changed = true;
  }
  Object.entries(data.logs || {}).forEach(([date, l]) => {
    if (date > today || !dayNoted(l) || (date < today && l.budget !== undefined)) return;
    const b = date < today && r?.debut && date < r.debut ? r.de : now;
    if (l.budget === b && l.nbRepas === n) return;
    l.budget = b;
    l.nbRepas = n;
    changed = true;
  });
  if (changed) save();
}
