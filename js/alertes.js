'use strict';
/* OliWeight — alerte de perte trop rapide en allaitement (fiche #50).
   La suggestion habituelle (kcalSuggestion) ignore les 14 premiers jours et attend 21 jours de pesées :
   en allaitement, une perte trop rapide n'était signalée qu'après environ 5 semaines (cas réel d'une testeuse).
   Ici : dès 14 jours de suivi, tendance sur les 14 derniers jours (3 pesées au moins, sur 7 jours au moins) ;
   au-delà de 1 kg par semaine (le double du maximum de 0,5 kg), alerte avec une proposition de +150 kcal par jour,
   que la personne accepte ou repousse (rappel 7 jours plus tard). Jamais de baisse : cette alerte ne fait qu'ajouter. */
const FAST_BF_LOSS = 1.0; // kg par semaine
const FAST_BF_ADD = 150; // kcal par jour proposées
function shortTrend(today = todayISO(), days = 14) {
  const from = shiftDate(today, -days),
    pts = (data.weights || [])
      .filter((x) => x.date >= from && x.date <= today && num(x.kg) >= 30)
      .map((x) => [(new Date(x.date) - new Date(from)) / 864e5, num(x.kg)]);
  if (pts.length < 3) return null;
  const span = Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]));
  if (span < 7) return null;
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
  const t = shortTrend(today);
  if (!t || t.loss <= FAST_BF_LOSS) return null;
  return {loss: t.loss, canAdd: num(data.settings.kcalAdjust) + FAST_BF_ADD <= ADJ_MAX};
}
function fastLossBanner() {
  const a = fastLossAlert();
  if (!a) return '';
  const action = a.canAdd
    ? `Je te propose de <b>manger plus : +${FAST_BF_ADD} kcal par jour</b> dès aujourd’hui.<div class="row wrap" style="margin-top:8px"><button class="primary grow" data-fast="add">Oui, +${FAST_BF_ADD} kcal</button><button data-fast="later">Plus tard</button></div>`
    : `Ton budget est déjà au maximum d’ajustement. <b>Parles-en à ton médecin ou à une consultante en lactation.</b><div class="row wrap" style="margin-top:8px"><button data-fast="later">Compris</button></div>`;
  return `<div class="alert danger"><b>🤱 Tu perds trop vite pour l’allaitement</b><p class="small" style="margin:6px 0">Sur les 2 dernières semaines : environ <b>${fr(a.loss, 1)} kg par semaine</b>, alors que le maximum conseillé pendant l’allaitement est de 0,5 kg. Les premiers kilos sont souvent de l’eau, mais une perte aussi rapide peut faire baisser la production de lait. Si tu remarques moins de lait, parles-en à ton médecin ou à une consultante en lactation.</p>${action}</div>`;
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
