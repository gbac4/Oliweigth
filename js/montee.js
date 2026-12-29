'use strict';
/* OliWeight — passage à la formule de 2023, par étapes (3.30.0)
   Demande de Bertrand (29 déc. 2026) : l'appliquer tout de suite, contre les pertes trop rapides, mais sans grosses
   portions d'un coup ni reprise de poids. Pour un profil déjà en place :
   - le budget monte de 150 kcal par semaine jusqu'à la nouvelle formule ;
   - la montée s'arrête si le poids dépasse de plus de 1 kg celui du départ, et reprend quand il redescend ;
   - le budget ne monte pas si les pesées montrent qu'il est déjà juste : il avait été baissé, la perte est plus
     lente que prévu, ou le poids est stable avec l'objectif « stabiliser ». Il ne baisse jamais à cette occasion.
   Les nouvelles inscriptions utilisent la formule directement. data.settings.rampe :
   cut = kcal pas encore ajoutées, le = date de la dernière étape, ref = poids de départ, fixe = budget gardé. */
const RAMP_STEP = 150;
const RAMP_GAIN = 1; // kg au-dessus du poids de départ : on arrête de monter
const OLD_ACTIVITY = {sedentaire: 1.2, legere: 1.375, moderee: 1.55, elevee: 1.725};
// Budget d'avant la 3.30.0 (Mifflin-St Jeor × activité) : sert une seule fois, pour partir du budget connu
function oldBudget() {
  const p = prof(),
    w = currentWeight(),
    bmr = 10 * w + 6.25 * num(p.taille) - 5 * num(p.age) + (p.sexe === 'H' ? 5 : -161),
    lact = !isBreastfeeding()
      ? 0
      : data.meta.laitVieux // téléphone resté avant la 3.25.0 : ancien supplément de lait
        ? (babyAge(p) === '7+' ? 400 : 330) * (p.allaitementType === 'partiel' ? 0.5 : 1)
        : milkKcal(p),
    maint = bmr * (OLD_ACTIVITY[p.activite] || 1.2) + lact,
    paused = isPaused(),
    deficit = paused ? 0 : Math.min((weeklyLoss() * KCAL_PER_KG) / 7, maint * 0.25, isBreastfeeding() ? 500 : 1000),
    adj = paused
      ? 0
      : clamp(num(data.settings.kcalAdjust), goal() === 'perdre' && atHealthyMin() ? 0 : -ADJ_MAX, ADJ_MAX);
  return Math.max(kcalMin(), Math.round((maint - deficit + adj) / 10) * 10);
}
// Les pesées disent-elles que le budget actuel suffit déjà ?
function budgetAlreadyRight() {
  if (num(data.settings.kcalAdjust) < 0) return true;
  const t = weightTrend();
  if (!t || isPaused()) return false;
  return goal() === 'stabiliser' ? t.loss <= 0.25 : t.loss < weeklyLoss() - 0.2;
}
function rampCut() {
  return num(data.settings.rampe?.cut);
}
function nextCut(cut) {
  const c = cut - RAMP_STEP;
  return c < 50 ? 0 : c; // pas de dernière étape minuscule
}
// Appelé avant chaque affichage. Une seule étape à la fois, même après une longue absence.
function syncRamp() {
  const s = data.settings,
    m = data.meta;
  if (m.formule === 'a-faire') {
    delete m.formule;
    if (energyBreakdown()) {
      const old = oldBudget(),
        fixe = budgetAlreadyRight();
      s.kcalAdjust = 0; // déjà compris dans l'ancien budget
      delete s.rampe;
      const e = energyBreakdown(),
        gap = e.target - old;
      if (gap < 0 || (fixe && gap > 0)) s.rampe = {cut: gap, le: todayISO(), ref: currentWeight(), fixe: true};
      else if (gap >= 50) s.rampe = {cut: nextCut(gap), le: todayISO(), ref: currentWeight(), de: old, vu: null};
    }
    delete m.laitVieux;
    delete m.laitNotice; // remplacé par le message ci-dessous
    save();
    return;
  }
  const r = s.rampe;
  if (!r || r.fixe || !(num(r.cut) > 0) || daysBetween(r.le, todayISO()) < 7) return;
  const gained = currentWeight() > num(r.ref) + RAMP_GAIN;
  if (gained) {
    if (r.arret) return;
    r.arret = true;
    r.vu = null;
  } else {
    r.cut = nextCut(num(r.cut));
    r.le = todayISO();
    r.vu = null;
    delete r.arret;
  }
  save();
}
// Montée en cours, ou finie depuis moins de 3 semaines : on ne conclut pas trop vite que « la perte est trop lente »
function rampRecent(today = todayISO()) {
  const r = data.settings.rampe;
  return !!r && !r.fixe && !r.arret && daysBetween(r.le, today) < 21;
}
function rampBanner() {
  const r = data.settings.rampe,
    e = energyBreakdown();
  if (!e || !r || r.fixe || r.vu === r.cut || careKey() === 'tca') return '';
  const actions = `<div class="row wrap"><button class="grow" data-goto="settings" data-sub="sources">Voir nos sources</button><button class="primary" data-ramp-ok>Compris</button></div>`;
  if (r.arret)
    return banner(
      '',
      'info',
      `Ton budget reste à <b>${fmtK(e.target)} kcal par jour</b> pour l’instant, car ton poids a un peu monté. C’est peut-être juste de l’eau : l’app reprendra quand il redescendra.`,
      actions,
    );
  const end = Math.max(kcalMin(), Math.round((e.target + num(r.cut)) / 10) * 10);
  return banner(
    'info',
    'info',
    num(r.cut) > 0
      ? `Ton budget monte par petites étapes : <b>${fmtK(e.target)} kcal par jour</b> cette semaine${r.de ? ` (avant : ${fmtK(r.de)})` : ''}, puis environ ${fmtK(end)}. L’app compte mieux l’énergie que ton corps dépense, pour éviter la faim et une perte trop rapide. Pense à ta pesée chaque semaine.`
      : `Dernière étape : ton budget est maintenant de <b>${fmtK(e.target)} kcal par jour</b>. Tes pesées servent ensuite à l’ajuster.`,
    actions,
  );
}
document.addEventListener('click', (ev) => {
  if (!ev.target.closest('[data-ramp-ok]')) return;
  const r = data.settings.rampe;
  if (r) r.vu = r.cut;
  save();
  renderAll();
});
