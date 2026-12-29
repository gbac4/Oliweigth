'use strict';
/* OliWeight — sécurité santé (3.26.0) : trois niveaux, validés avec Bertrand le 28 déc. 2026
   1. « tca » (antécédents de troubles alimentaires) : menus et recettes seulement. Ni perte, ni calories, ni poids.
      Aucune case ne débloque ce mode : seulement la réponse elle-même, dans le profil.
   2. « rein », ou « diabete » avec médicaments (ou sans réponse) : poids stable jusqu'à l'accord d'un professionnel.
   3. Après un accouchement : aucune perte jusqu'à la fin du mois suivant (le jour exact n'est pas demandé).
   Si plusieurs situations se croisent, la plus prudente gagne. Aucune donnée n'est effacée par ces modes. */
function hasTca(p = prof()) {
  return (p.sante || []).includes('tca');
}
function treatedDiabetes(p = prof()) {
  return (p.sante || []).includes('diabete') && p.diabeteTraitement !== 'non';
}
// L'accord d'un professionnel est demandé (il ne change rien en mode « tca »)
function needsPro(p = prof()) {
  return !hasTca(p) && ((p.sante || []).includes('rein') || treatedDiabetes(p));
}
function careKey(p = prof()) {
  if (hasTca(p)) return 'tca';
  if (!needsPro(p) || p.accordPro === true) return '';
  return (p.sante || []).includes('rein') ? 'rein' : 'diabete';
}
function sansChiffres() {
  return hasTca();
}
/* ---------- Mois de l'accouchement ---------- */
// Mois écoulés entre « AAAA-MM » et aujourd'hui ; null si la réponse manque ou n'a pas de sens
function birthMonths(p = prof(), today = todayISO()) {
  const m = /^(\d{4})-(\d{2})$/.exec(p.bebeNaissance || '');
  if (!m) return null;
  const d = (num(today.slice(0, 4)) - num(m[1])) * 12 + num(today.slice(5, 7)) - num(m[2]);
  return d >= 0 ? d : null;
}
function recentBirth(p = prof(), today = todayISO()) {
  const d = birthMonths(p, today);
  return p.sexe !== 'H' && d !== null && d <= 1;
}
// Âge du bébé pour les calories du lait. Sans mois de naissance (anciens profils) : la réponse déjà donnée.
function babyAge(p = prof(), today = todayISO()) {
  const d = birthMonths(p, today);
  return d === null ? p.bebeAge || '0-6' : d >= 7 ? '7+' : '0-6';
}
/* ---------- Changements automatiques ---------- */
// Appelé avant chaque affichage : note le poids de départ du mode stable et prépare les messages
function syncCare() {
  const p = data.profile,
    m = data.meta;
  if (!p) return;
  const before = JSON.stringify([m.care, m.carePost, m.laitStage, m.careNotice, data.settings.kcalAdjust]),
    k = careKey(p),
    post = recentBirth(p),
    stage = isBreastfeeding() && p.bebeNaissance ? babyAge(p) : '';
  if (k && !m.care && p.objectif !== 'stabiliser') {
    // la fourchette part du poids du moment ; une ancienne baisse du budget ne s'applique plus
    data.settings.stabWeight = Math.round(num(currentWeight()) * 10) / 10 || '';
    data.settings.kcalAdjust = Math.max(0, num(data.settings.kcalAdjust));
  }
  if (k) m.care = k;
  else delete m.care;
  if (m.carePost && !post && p.bebeNaissance && !k && goal() === 'perdre') m.careNotice = 'apres';
  if (post) m.carePost = true;
  else delete m.carePost;
  if (m.laitStage === '0-6' && stage === '7+') m.careNotice = 'lait';
  if (stage) m.laitStage = stage;
  else delete m.laitStage;
  if (before !== JSON.stringify([m.care, m.carePost, m.laitStage, m.careNotice, data.settings.kcalAdjust])) save();
}
/* ---------- Messages ---------- */
function careText(p = prof()) {
  const k = careKey(p);
  if (k === 'tca')
    return 'Ici, tu trouves des menus et des recettes, sans rien compter et sans objectif de poids. Pour ton alimentation, un médecin ou une diététiste peut t’accompagner : parles-en avec une personne de confiance.';
  if (k === 'rein')
    return 'On garde ton poids stable pour l’instant. Avec une maladie des reins, le sel, le potassium et les protéines peuvent devoir être ajustés pour toi, et l’app ne sait pas le faire. Parle à ton médecin ou à ta diététiste avant de viser une perte.';
  if (k === 'diabete')
    return (
      'On garde ton poids stable pour l’instant. Avec l’insuline et certains médicaments du diabète, manger moins peut faire trop baisser le sucre dans le sang. Parle à ton médecin ou à ta diététiste avant de viser une perte.' +
      (p.diabeteTraitement ? '' : ' Tu n’en prends pas ? Indique-le dans ton profil.')
    );
  return '';
}
function careBanners() {
  const p = prof(),
    k = careKey(p),
    b = [],
    toProfile = (t) => `<button data-goto="settings" data-sub="profil">${t}</button>`;
  if (k) b.push(banner('info', 'info', esc(careText(p)), k === 'tca' ? '' : toProfile('Ouvrir mon profil')));
  if (k === 'tca') return b;
  const n = data.meta.careNotice;
  if (n === 'lait' && isBreastfeeding())
    b.push(
      banner(
        'info',
        'info',
        `Ton bébé a environ 7 mois. Il mange aussi des aliments, donc ton lait demande moins d’énergie : ton budget est maintenant de <b>${fmtK(kcalTarget() || 0)} kcal par jour</b>. S’il tète encore autant qu’avant et que tu as faim, mange un peu plus.`,
        '<button data-care-ok>Compris</button>',
      ),
    );
  if (n === 'apres' && goal() === 'perdre')
    b.push(
      banner(
        'info',
        'info',
        'Les premières semaines après ton accouchement sont passées : l’app vise de nouveau une perte douce. Tu ne te sens pas prête ? Garde ton poids stable, tu changeras plus tard.',
        '<div class="row wrap"><button class="primary grow" data-care-ok>D’accord</button><button data-care-ok data-goal-stab>Rester stable</button></div>',
      ),
    );
  // 3.29.0 : « surtout le biberon » pouvait vouloir dire « mon lait, tiré ». On fait vérifier une fois.
  if (data.meta.tireLait && isBreastfeeding())
    b.push(
      banner(
        'info',
        'info',
        'Tu tires ton lait ? Il compte autant que le lait donné au sein, même au biberon. Vérifie ta réponse à « Quel lait boit ton bébé ? » : si l’app compte trop peu, ton budget est trop bas.',
        `<div class="row wrap">${toProfile('Vérifier ma réponse')}<button data-lait-ok>C’est bon</button></div>`,
      ),
    );
  // une seule fois : le mois remplace le choix « 0 à 6 mois / 7 mois et plus », qui ne changeait jamais seul
  if (p.done && isBreastfeeding() && birthMonths(p) === null && !data.meta.birthAsked)
    b.push(
      banner(
        'info',
        'info',
        'Indique le <b>mois de ton accouchement</b> dans ton profil : l’app suivra seule l’âge de ton bébé pour les calories du lait.',
        `<div class="row wrap">${toProfile('Ouvrir mon profil')}<button data-birth-no>Non merci</button></div>`,
      ),
    );
  return b;
}
document.addEventListener('click', (e) => {
  const ok = e.target.closest('[data-care-ok]'),
    no = e.target.closest('[data-birth-no]'),
    lait = e.target.closest('[data-lait-ok]');
  if (!ok && !no && !lait) return;
  if (lait) delete data.meta.tireLait;
  if (ok) delete data.meta.careNotice;
  if (no) data.meta.birthAsked = true;
  save();
  renderAll();
});
/* ---------- Affichage sans calories ni poids (mode « tca ») ----------
   Les blocs de chiffres (.chiffres et la liste de css/app.css) sont cachés. Le reste des textes passe par sansKcal :
   on retire la parenthèse, le morceau « · … » ou la phrase qui parle de calories, y compris dans les futurs écrans. */
const KCAL_RE = /kcal|calorie/i;
function sansKcal(t) {
  if (!KCAL_RE.test(t)) return t;
  return t
    .replace(/\s*\([^()]*(?:kcal|calorie)[^()]*\)/gi, '')
    .split('\n')
    .map((line) =>
      line
        .split(' · ')
        .map((s) =>
          KCAL_RE.test(s)
            ? s
                .split(/(?<=[.!?])\s+/)
                .filter((x) => !KCAL_RE.test(x))
                .join(' ')
            : s,
        )
        .filter((s) => s.trim())
        .join(' · '),
    )
    .join('\n');
}
function scrubNumbers(root) {
  if (root.nodeType === 3) {
    if (KCAL_RE.test(root.nodeValue) && !root.parentElement?.closest('.chiffres, script, style, textarea'))
      root.nodeValue = sansKcal(root.nodeValue);
    return;
  }
  if (root.nodeType !== 1) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT),
    list = [];
  while (w.nextNode()) list.push(w.currentNode);
  list.forEach(scrubNumbers);
  root.querySelectorAll('optgroup').forEach((g) => (g.label = sansKcal(g.label)));
}
let numbersObserver = null;
function applyCareUI() {
  const on = sansChiffres();
  document.body.classList.toggle('sans-chiffres', on);
  if (on && !numbersObserver) {
    numbersObserver = new MutationObserver((list) => {
      if (!sansChiffres()) return;
      list.forEach((m) => (m.type === 'characterData' ? scrubNumbers(m.target) : m.addedNodes.forEach(scrubNumbers)));
    });
    numbersObserver.observe(document.body, {childList: true, subtree: true, characterData: true});
  }
  if (on) {
    scrubNumbers(document.body);
    if (['weigh', 'progress'].includes(document.querySelector('.screen.active')?.id)) goto('today');
  }
}
