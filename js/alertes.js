'use strict';
/* OliWeight — alerte de perte trop rapide en allaitement (fiche #50).
   La suggestion habituelle (kcalSuggestion) ignore les 14 premiers jours et attend 21 jours de pesées :
   en allaitement, une perte trop rapide n'était signalée qu'après environ 5 semaines (cas réel d'une testeuse).
   Ici : dès 14 jours de suivi, tendance sur les 14 derniers jours (3 pesées au moins, sur 7 jours au moins) ;
   au-delà de 1 kg par semaine (le double du maximum de 0,5 kg), alerte avec une proposition de +150 kcal par jour,
   que la personne accepte ou repousse (rappel 7 jours plus tard). Jamais de baisse : cette alerte ne fait qu'ajouter.
   Second niveau (3.24.0) : au-delà de 0,5 kg par semaine, soit environ 2 kg par mois, la limite de l'Institute of
   Medicine (Nutrition During Lactation, 1991, chap. 5) ; jusqu'à 1 kg par semaine, message plus doux dès 21 jours. Pour ne pas inquiéter à
   cause de l'eau du début, la 1re semaine est ignorée et la tendance couvre 14 jours au moins ; après un ajustement
   du budget, 3 semaines de silence, le temps de voir l'effet. */
const FAST_BF_LOSS = 1.0; // kg par semaine
const SOFT_BF_LOSS = 0.5; // second niveau : environ 2 kg par mois (Institute of Medicine, 1991)
const FAST_BF_ADD = 150; // kcal par jour proposées
function shortTrend(today = todayISO(), days = 14, minSpan = 7, since = '') {
  const from = [shiftDate(today, -days), since].sort().pop(),
    pts = (data.weights || [])
      .filter((x) => x.date >= from && x.date <= today && num(x.kg) >= 30)
      .map((x) => [(new Date(x.date) - new Date(from)) / 864e5, num(x.kg)]);
  if (pts.length < 3) return null;
  const span = Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]));
  if (span < minSpan) return null;
  const n = pts.length,
    mx = pts.reduce((t, p) => t + p[0], 0) / n,
    my = pts.reduce((t, p) => t + p[1], 0) / n,
    sxy = pts.reduce((t, p) => t + (p[0] - mx) * (p[1] - my), 0),
    sxx = pts.reduce((t, p) => t + (p[0] - mx) ** 2, 0);
  return {loss: Math.round(-(sxy / sxx) * 7 * 10) / 10, n, span};
}
function fastLossAlert(today = todayISO()) {
  if (!isBreastfeeding() || isPaused() || goal() !== 'perdre') return null;
  const st = data.settings.startDate;
  if (!st || daysBetween(st, today) < 14) return null;
  const snooze = data.settings.fastAlertSnooze;
  if (snooze && snooze > shiftDate(today, -7)) return null;
  const canAdd = num(data.settings.kcalAdjust) + FAST_BF_ADD <= ADJ_MAX,
    t = shortTrend(today);
  if (t && t.loss > FAST_BF_LOSS) return {level: 'fort', loss: t.loss, canAdd, weeks: 2};
  const adjAt = data.settings.kcalAdjustAt;
  if (adjAt && adjAt > shiftDate(today, -21)) return null;
  const t3 = shortTrend(today, 21, 14, shiftDate(st, 7));
  if (t3 && t3.loss > SOFT_BF_LOSS) return {level: 'doux', loss: t3.loss, canAdd, weeks: 3};
  return null;
}
function fastLossBanner() {
  const a = fastLossAlert();
  if (!a) return '';
  const action = a.canAdd
    ? `Je te propose de <b>manger plus : +${FAST_BF_ADD} kcal par jour</b> dès aujourd’hui.<div class="row wrap" style="margin-top:8px"><button class="primary grow" data-fast="add">Oui, +${FAST_BF_ADD} kcal</button><button data-fast="later">Plus tard</button></div>`
    : `Ton budget est déjà au maximum d’ajustement. <b>Parles-en à ton médecin ou à une consultante en lactation.</b><div class="row wrap" style="margin-top:8px"><button data-fast="later">Compris</button></div>`;
  if (a.level === 'doux')
    return `<div class="alert"><b>🤱 Tu perds un peu vite pour l’allaitement</b><p class="small" style="margin:6px 0">Sur les ${a.weeks} dernières semaines : environ <b>${kgT(a.loss, 1)} par semaine</b>. Pendant l’allaitement, le maximum conseillé est d’environ ${kgT(0.5)} par semaine, soit ${kgT(2, 0)} par mois. Mange tout ton budget, même sans grande faim. Si tu remarques moins de lait ou une grosse fatigue, parles-en à ton médecin ou à une consultante en lactation.</p>${action}</div>`;
  return `<div class="alert danger"><b>🤱 Tu perds trop vite pour l’allaitement</b><p class="small" style="margin:6px 0">Sur les 2 dernières semaines : environ <b>${kgT(a.loss, 1)} par semaine</b>, alors que le maximum conseillé pendant l’allaitement est de ${kgT(0.5)}. Les premiers kilos sont souvent de l’eau, mais une perte aussi rapide peut faire baisser la production de lait. Si tu remarques moins de lait, parles-en à ton médecin ou à une consultante en lactation.</p>${action}</div>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-fast]');
  if (!b) return;
  const today = todayISO();
  if (b.dataset.fast === 'add') {
    data.settings.kcalAdjust = clamp(num(data.settings.kcalAdjust) + FAST_BF_ADD, -ADJ_MAX, ADJ_MAX);
    data.settings.kcalAdjustAt = today;
    toast(`Budget augmenté de ${FAST_BF_ADD} kcal par jour.`);
  }
  data.settings.fastAlertSnooze = today;
  save();
  renderAll();
});
