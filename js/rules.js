'use strict';
/* OliWeight — règles automatiques selon la situation (fiche #5)
   Précautions générales seulement : toute liste d'aliments liée à une maladie doit être
   confirmée par le médecin ou une diététiste (message affiché dans l'app). */
function prof() {
  return data.profile || {};
}
// Allaitement seulement s'il est déclaré (fiche #21 : on ne le suppose plus sans réponse).
function isBreastfeeding() {
  return prof().allaitement === true && prof().sexe !== 'H';
}
function isPaused() {
  return !!(prof().pause || prof().grossesse || recentBirth());
}
function pauseReason() {
  if (prof().grossesse) return 'grossesse : pas de perte de poids visée';
  if (recentBirth()) return 'repos après l’accouchement : ton corps récupère, aucune perte visée. Mange à ta faim';
  if (prof().pause) return 'pause (maladie ou autre) : alimentation normale, pas de déficit';
  return '';
}
// Plancher de calories : 1 800 pendant l'allaitement, 1 500 sinon.
function kcalMin() {
  return isBreastfeeding() ? KCAL_MIN : 1500;
}
// Perte maximale par semaine : 0,5 kg en allaitement ; sinon 1 % du poids, plafonné à 1 kg ; 0 en pause.
function maxLoss() {
  if (isPaused()) return 0;
  if (isBreastfeeding()) return 0.5;
  const w = num(data.settings.startWeight);
  return Math.round(Math.min(1, w > 0 ? w * 0.01 : 0.5) * 10) / 10;
}
// Fiche #34 : objectif choisi à l'inscription (perdre par défaut, pour les profils existants)
function goal() {
  if (careKey()) return 'stabiliser'; // santé : pas de perte visée (js/sante.js)
  const g = prof().objectif;
  return g === 'stabiliser' ? g : 'perdre';
}
/* Poids minimum sain pour la taille : IMC de 18,5 (OMS, Santé Canada), arrondi au 0,1 kg supérieur.
   null si la taille manque. Sous ce poids, l'app ne vise plus aucune perte. */
const HEALTHY_BMI = 18.5;
function healthyMinFor(cm) {
  const h = num(cm);
  return h >= 120 && h <= 230 ? Math.ceil(HEALTHY_BMI * (h / 100) ** 2 * 10 - 1e-6) / 10 : null;
}
function healthyMin() {
  return healthyMinFor(prof().taille);
}
function atHealthyMin() {
  const m = healthyMin(),
    w = currentWeight();
  return m !== null && w > 0 && w <= m;
}
function weeklyLoss() {
  if (goal() !== 'perdre' || atHealthyMin()) return 0;
  return Math.min(maxLoss(), Math.max(0, num(data.settings.targetLoss, 0.5)));
}
// Étiquettes exclues selon la santé (en plus des allergies et refus du profil).
const HEALTH_EXCLUDE = {coeliaque: ['gluten'], hypertension: ['sel'], rein: ['sel'], diabete: ['sucre']};
function healthExcludedTags(p) {
  const t = new Set();
  (p?.sante || []).forEach((s) => (HEALTH_EXCLUDE[s] || []).forEach((x) => t.add(x)));
  return t;
}
function menusToReview() {
  const m = data.meta || {};
  return !!m.profileChangedAt && (!m.menusReviewedAt || m.profileChangedAt > m.menusReviewedAt);
}
// Objectif de poids à corriger (profils créés avant la 3.24.0, taille changée, poids minimum atteint)
function healthyWeightBanner() {
  if (goal() !== 'perdre' || isPaused()) return '';
  const m = healthyMin(),
    tw = num(data.settings.targetWeight),
    box = (txt, btn) =>
      `<div class="alert banner">${ico('info')}<div class="banner-body">${txt}<div class="row wrap" style="margin-top:8px">${btn}</div></div></div>`;
  if (m === null)
    return tw >= 30 && prof().done
      ? box(
          'Indique ta <b>taille</b> dans ton profil : l’app vérifie que ton poids visé est bon pour ta santé.',
          '<button class="primary grow" data-goto="settings" data-sub="profil">Ouvrir mon profil</button>',
        )
      : '';
  if (atHealthyMin())
    return box(
      `Tu es au poids minimum sain pour ta taille (${kgT(safeKg(m))}). L’app ne vise plus de perte : tu manges selon tes besoins. Si tu veux encore perdre du poids, parles-en d’abord à ton médecin.`,
      '<button class="primary grow" data-goal-stab>Stabiliser mon poids</button>',
    );
  if (tw >= 30 && tw < m)
    return box(
      `Ton poids visé (${kgT(tw)}) est trop bas pour ta taille. Le minimum sain est <b>${kgT(safeKg(m))}</b> : l’app s’arrête à ce poids. Pour en savoir plus, parles-en à ton médecin.`,
      `<button class="primary grow" data-safe-target>Viser ${kgT(safeKg(m))}</button>`,
    );
  return '';
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-safe-target]')) return;
  const m = healthyMin();
  if (m === null) return;
  data.settings.targetWeight = safeKg(m);
  save();
  renderAll();
  toast(`Nouveau poids visé : ${kgT(safeKg(m))}.`);
});
function ruleBanners() {
  const b = [];
  if (sansChiffres()) {
    if (typeof repReminders === 'function') b.push(...repReminders());
    const sh = typeof shopBanner === 'function' ? shopBanner() : '';
    return sh ? [...b, sh] : b;
  }
  // fiche #50 : sécurité d'abord, la perte trop rapide en allaitement passe en tête
  const fl = typeof fastLossBanner === 'function' ? fastLossBanner() : '';
  if (fl) b.push(fl);
  const mb = typeof milkNoticeBanner === 'function' ? milkNoticeBanner() : '';
  if (mb) b.push(mb);
  const hw = healthyWeightBanner();
  if (hw) b.push(hw);
  if (isPaused())
    b.push(
      `<div class="alert info banner">${ico('pause')}<div class="banner-body">Mode ${esc(pauseReason())}. Le compteur de calories sert seulement de repère. ${recentBirth() && !prof().pause ? 'Si quelque chose t’inquiète, parles-en à ton médecin ou à ta sage-femme.' : 'En cas de maladie, suis les conseils de ton médecin.'}</div></div>`,
    );
  if (typeof stabBanner === 'function') {
    const sb = stabBanner();
    if (sb) b.push(sb);
  }
  const rl = typeof realisticLoss === 'function' ? realisticLoss() : null;
  if (rl !== null && !isPaused())
    b.push(
      rl > 0
        ? `<div class="alert banner">${ico('info')}<div class="banner-body">Ton objectif de perte est trop rapide pour ton profil. En mangeant au minimum sûr (${fmtK(kcalMin())} kcal), le rythme réaliste est d’environ <b>${kgT(rl, 2)} par semaine</b>. Tu peux baisser l’objectif dans Réglages : ce n’est pas un échec, c’est ton rythme.</div></div>`
        : `<div class="alert banner">${ico('info')}<div class="banner-body">Ton corps dépense environ ${fmtK(energyBreakdown().maint)} kcal par jour, moins que le minimum sûr (${fmtK(kcalMin())}). On ne descend pas plus bas : la perte viendra surtout de l’activité (marche quotidienne). Parles-en à ton médecin ou à une diététiste si tu veux aller plus loin.</div></div>`,
    );
  if (typeof repReminders === 'function') b.push(...repReminders());
  if (typeof shopBanner === 'function') {
    const sh = shopBanner();
    if (sh) b.push(sh);
  }
  if (menusToReview())
    b.push(
      canRegenerateMenus()
        ? `<div class="alert banner">${ico('info')}<div class="banner-body">Profil modifié : tes menus peuvent être refaits selon tes nouvelles réponses.${regenButtonHTML()}</div></div>`
        : '<div class="alert banner">' +
            ico('info') +
            '<div class="banner-body">Profil modifié : les menus des prochaines semaines vont être révisés. En attendant, utilise « Changer pour un plat équivalent » si un plat ne te convient plus.</div></div>',
    );
  return b;
}
function applyRulesToUI() {
  const card = $('feedsCard');
  if (card) card.classList.toggle('hidden', !isBreastfeeding());
  const fb = $('footBf');
  if (fb) fb.classList.toggle('hidden', !isBreastfeeding());
  const lab = document.querySelector('label[for="targetLoss"]');
  if (lab)
    lab.textContent =
      goal() === 'perdre'
        ? `Perte visée (${uw()}/semaine, maximum ${kgN(maxLoss())})`
        : 'Perte visée : sans objet (objectif « stabiliser »)';
  const tl = $('targetLoss');
  if (tl) {
    tl.max = String(maxLoss());
    tl.disabled = goal() !== 'perdre';
  }
  const km = $('kcalMax');
  if (km) km.min = String(kcalMin());
  const kc = $('kcalCalc');
  if (kc) kc.textContent = energyText();
}
