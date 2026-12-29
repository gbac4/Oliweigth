'use strict';
/* OliWeight — profil de la personne et écran de premier lancement (fiche #2) */
const HEALTH = [
  ['diabete', 'Diabète'],
  ['hypertension', 'Hypertension'],
  ['anemie', 'Anémie'],
  ['rein', 'Maladie des reins'],
  ['thyroide', 'Thyroïde'],
  ['coeliaque', 'Maladie cœliaque (gluten)'],
  ['tca', 'Antécédents de troubles alimentaires'],
];
const PROFILE_FIELDS = [
  {
    k: 'objectif',
    label: 'Ton objectif',
    type: 'select',
    def: 'perdre',
    show: (p) => !hasTca(p),
    opts: [
      ['perdre', 'Perdre du poids'],
      ['stabiliser', 'Stabiliser mon poids'],
    ],
  },
  {k: 'prenom', label: 'Prénom', type: 'text', max: 40, req: true},
  {k: 'age', label: 'Âge', type: 'number', min: 10, max: 110, req: true},
  {
    k: 'sexe',
    label: 'Sexe (pour le calcul des calories)',
    type: 'select',
    req: true,
    opts: [
      ['F', 'Femme'],
      ['H', 'Homme'],
    ],
  },
  {k: 'taille', label: 'Taille (cm)', type: 'number', min: 120, max: 230, req: true, ph: 'Ex. 165'},
  {k: 'startWeight', label: 'Poids actuel (kg)', type: 'number', min: 30, max: 400, step: 0.1, set: true, req: true},
  {
    k: 'targetWeight',
    label: 'Poids visé (kg)',
    type: 'number',
    min: 30,
    max: 400,
    step: 0.1,
    set: true,
    show: (p) => p.objectif !== 'stabiliser' && !careKey(p),
  },
  {
    k: 'activite',
    label: 'Activité physique',
    type: 'select',
    opts: [
      ['sedentaire', 'Peu active (surtout assise)'],
      ['legere', 'Légère (marche quotidienne)'],
      ['moderee', 'Modérée (sport 2-3 fois/semaine)'],
      ['elevee', 'Élevée (sport presque tous les jours)'],
    ],
  },
  {
    k: 'accouche',
    label: 'As-tu accouché dans les 2 derniers mois ?',
    type: 'yesno',
    show: (p) => p.sexe === 'F',
    get: (p) => recentBirth(p),
  },
  {k: 'allaitement', label: 'J’allaite', type: 'yesno', show: (p) => p.sexe === 'F'},
  // le mois suffit : pas de jour, on garde le moins possible d'informations
  {
    k: 'bebeNaissance',
    label: 'Mois de ton accouchement',
    type: 'month',
    show: (p) => p.sexe === 'F' && (p.allaitement || p.accouche),
  },
  {
    k: 'allaitementType',
    label: 'Allaitement',
    type: 'select',
    show: (p) => p.sexe === 'F' && p.allaitement,
    opts: [
      ['exclusif', 'Au sein, sans lait en poudre'],
      ['partiel', 'Mixte : surtout le sein'],
      ['moitie', 'Mixte : moitié sein, moitié biberon'],
      ['biberon', 'Mixte : surtout le biberon'],
    ],
  },
  {k: 'grossesse', label: 'Je suis enceinte', type: 'yesno', show: (p) => p.sexe === 'F'},
  {
    k: 'repas',
    label: 'Combien de fois je mange par jour',
    type: 'select',
    def: '5',
    opts: [
      ['5', '5 fois (3 repas + 2 collations)'],
      ['4', '4 fois (3 repas + 1 collation)'],
      ['3', '3 repas'],
    ],
  },
  {k: 'pause', label: 'Je suis malade / en pause du programme', type: 'yesno'},
  {k: 'sante', label: 'Santé (coche ce qui s’applique)', type: 'checks', opts: HEALTH},
  {
    k: 'diabeteTraitement',
    label: 'Diabète : prends-tu de l’insuline ou un médicament ?',
    type: 'select',
    show: (p) => (p.sante || []).includes('diabete'),
    opts: [
      ['oui', 'Oui'],
      ['non', 'Non, aucun'],
    ],
  },
  {
    k: 'accordPro',
    label: 'Mon médecin ou ma diététiste est d’accord pour que je perde du poids',
    type: 'yesno',
    show: (p) => needsPro(p),
  },
  {k: 'medicaments', label: 'Médicaments réguliers (facultatif)', type: 'text', max: 120},
  {k: 'allergies', label: 'Allergies ou intolérances', type: 'text', max: 120, ph: 'Ex. arachide, lactose'},
  {
    k: 'aimes',
    label: 'Plats et aliments que j’aime',
    type: 'textarea',
    max: 400,
    ph: 'Ex. ndolé, poulet DG, salade, poisson braisé',
  },
  {k: 'refuses', label: 'Aliments que je ne mange pas', type: 'text', max: 200, ph: 'Ex. porc, champignons'},
  {
    k: 'budget',
    label: 'Budget pour la nourriture',
    type: 'select',
    opts: [
      ['serre', 'Serré'],
      ['moyen', 'Moyen'],
      ['confortable', 'Confortable'],
    ],
  },
  {
    k: 'temps',
    label: 'Temps pour cuisiner',
    type: 'select',
    opts: [
      ['court', 'Moins de 20 min'],
      ['moyen', '20 à 45 min'],
      ['long', 'Plus de 45 min'],
    ],
  },
  {k: 'foyer', label: 'Personnes à la maison', type: 'number', min: 1, max: 15},
  {k: 'deuxJours', label: 'Je cuisine une fois pour 2 jours', type: 'yesno', def: true},
];
function profileFormHTML(prefix) {
  const p = data.profile || {},
    s = data.settings;
  return PROFILE_FIELDS.map((f) => {
    const html = fieldHTML(f, prefix, p, s);
    return `<div data-fk="${f.k}" class="${f.show && !f.show(p) ? 'hidden' : ''}">${html}</div>`;
  }).join('');
}
// Cases affichées selon les réponses (allaitement seulement pour une femme, etc.)
function refreshProfileVisibility(root) {
  const v = (k) => root.querySelector(`[data-pf="${k}"]`)?.value,
    p = {
      sexe: v('sexe'),
      allaitement: v('allaitement') === 'oui',
      accouche: v('accouche') === 'oui',
      objectif: v('objectif'),
      sante: [...root.querySelectorAll('[data-pf=sante]:checked')].map((x) => x.value),
      diabeteTraitement: v('diabeteTraitement'),
      accordPro: v('accordPro') === 'oui',
    };
  PROFILE_FIELDS.filter((f) => f.show).forEach((f) =>
    root.querySelector(`[data-fk="${f.k}"]`)?.classList.toggle('hidden', !f.show(p)),
  );
}
document.addEventListener('change', (e) => {
  const k = e.target.dataset?.pf,
    root = e.target.closest?.('#obForm, #profileForm') || document;
  // une maladie ajoutée ou un traitement changé : l'accord donné avant ne compte plus
  if (
    (k === 'sante' && e.target.checked && ['rein', 'diabete'].includes(e.target.value)) ||
    k === 'diabeteTraitement'
  ) {
    const a = root.querySelector('[data-pf=accordPro]');
    if (a) a.value = 'non';
  }
  if (e.target.dataset?.pfm) {
    const box = e.target.closest('[data-fk]'),
      y = box.querySelector('[data-pfm=a]').value,
      m = box.querySelector('[data-pfm=m]').value;
    box.querySelector('[data-pf]').value = y && m ? `${y}-${m}` : '';
  }
  if (['sexe', 'allaitement', 'accouche', 'objectif', 'sante', 'diabeteTraitement', 'accordPro'].includes(k))
    refreshProfileVisibility(root);
});
function fieldHTML(f, prefix, p, s) {
  {
    const id = prefix + f.k,
      v = f.get ? f.get(p) : f.set ? (s[f.k] ?? '') : (p[f.k] ?? f.def ?? ''),
      req = f.req ? ' <span class="muted">*</span>' : '';
    if (f.type === 'select')
      return `<div class="field"><label for="${id}">${esc(f.label)}</label><select id="${id}" data-pf="${f.k}"><option value="">—</option>${f.opts.map(([o, l]) => `<option value="${o}" ${v === o ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
    if (f.type === 'yesno')
      return `<div class="field"><label for="${id}">${esc(f.label)}</label><select id="${id}" data-pf="${f.k}"><option value="non" ${v !== true ? 'selected' : ''}>Non</option><option value="oui" ${v === true ? 'selected' : ''}>Oui</option></select></div>`;
    if (f.type === 'month') {
      const [y, m] = String(v || '-').split('-'),
        now = num(todayISO().slice(0, 4)),
        opt = (o, l, cur) => `<option value="${o}" ${o === cur ? 'selected' : ''}>${l}</option>`,
        months = Array.from({length: 12}, (_, i) => String(i + 1).padStart(2, '0')),
        years = Array.from({length: 5}, (_, i) => String(now - i));
      return `<div class="field"><label for="${id}">${esc(f.label)}</label><input type="hidden" data-pf="${f.k}" value="${esc(v)}"><div class="row"><select class="grow" id="${id}" data-pfm="m"><option value="">Mois</option>${months.map((o) => opt(o, esc(fmtDate(`2026-${o}-15`, {month: 'long'})), m)).join('')}</select><select class="grow" data-pfm="a" aria-label="Année"><option value="">Année</option>${years.map((o) => opt(o, o, y)).join('')}</select></div></div>`;
    }
    if (f.type === 'checks')
      return `<div class="field"><label>${esc(f.label)}</label><div class="reason-list">${f.opts.map(([o, l]) => `<label><input type="checkbox" data-pf="${f.k}" value="${o}" ${(v || []).includes(o) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div></div>`;
    if (f.type === 'textarea')
      return `<div class="field"><label for="${id}">${esc(f.label)}</label><textarea id="${id}" data-pf="${f.k}" maxlength="${f.max}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea></div>`;
    const extra =
      f.type === 'number'
        ? ` min="${f.min}" max="${f.max}" step="${f.step || 1}" inputmode="${f.step ? 'decimal' : 'numeric'}"`
        : ` maxlength="${f.max}"`;
    return `<div class="field"><label for="${id}">${esc(f.label)}${req}</label><input id="${id}" type="${f.type}" data-pf="${f.k}" value="${esc(v)}"${extra} placeholder="${esc(f.ph || '')}"></div>`;
  }
}
// Lit le formulaire ; renvoie {profile, settings, errors}
function readProfileForm(root) {
  const p = {...(data.profile || {})},
    s = {},
    errors = [];
  PROFILE_FIELDS.forEach((f) => {
    if (f.type === 'checks') {
      p[f.k] = [...root.querySelectorAll(`[data-pf="${f.k}"]:checked`)].map((x) => x.value);
      return;
    }
    const el = root.querySelector(`[data-pf="${f.k}"]`);
    if (!el) return;
    let v = el.value.trim();
    if (f.type === 'yesno') v = v === 'oui';
    else if (f.type === 'number') v = v === '' ? '' : num(v);
    if (f.req && (v === '' || v === 0)) errors.push(f.label);
    if (f.set) s[f.k] = v;
    else p[f.k] = v;
  });
  // cases sans objet : on ne garde pas de réponse cachée
  if (p.sexe !== 'F') Object.assign(p, {allaitement: false, grossesse: false});
  if (p.sexe !== 'F' || (!p.allaitement && !p.accouche)) p.bebeNaissance = '';
  else if (birthMonths(p) === null) {
    // profil d'avant la 3.26.0 : l'ancienne réponse (0-6 / 7+) suffit, on ne bloque pas l'enregistrement
    const old = data.profile || {};
    if (p.bebeNaissance) errors.push('Mois de ton accouchement : il est dans le futur');
    else if (p.accouche || !(old.allaitement && old.bebeAge)) errors.push('Mois de ton accouchement');
  }
  p.accouche = recentBirth(p);
  if (!p.allaitement) Object.assign(p, {bebeAge: '', allaitementType: ''});
  else p.bebeAge = babyAge(p);
  if (!(p.sante || []).includes('diabete')) p.diabeteTraitement = '';
  if (!needsPro(p)) p.accordPro = false;
  const care = careKey(p);
  if (p.age !== '' && p.age < 18) errors.push('Âge : OliWeight est réservé aux adultes (18 ans et plus)');
  if (p.taille && healthyMinFor(p.taille) === null) errors.push('Taille : en centimètres, par exemple 165');
  const min = healthyMinFor(p.taille);
  let safeTarget = null;
  if (care) {
    // aucun poids visé pour l'instant : on garde la réponse, sans la contrôler ni la demander
  } else if (p.objectif === 'stabiliser') {
    s.targetWeight = '';
    // nouvel objectif : la fourchette part du poids du moment
    if ((data.profile || {}).objectif !== 'stabiliser')
      s.stabWeight = (data.weights || []).length ? currentWeight() : num(s.startWeight) || currentWeight();
  } else if (min !== null && s.startWeight && s.startWeight <= min)
    errors.push(
      `Poids : tu es déjà au poids minimum sain pour ta taille (${fr(min)} kg). Choisis l’objectif « Stabiliser », et parles-en à ton médecin si tu veux perdre du poids`,
    );
  else if (min !== null && s.targetWeight !== '' && s.targetWeight < min) {
    safeTarget = min;
    errors.push(
      `Poids visé : trop bas pour ta taille. Le minimum sain est ${fr(min)} kg. Pour en savoir plus, parles-en à ton médecin`,
    );
  } else if (s.targetWeight !== '' && s.startWeight !== '' && s.targetWeight >= s.startWeight)
    errors.push('Poids visé : il doit être plus bas que le poids actuel');
  return {profile: p, settings: s, errors, safeTarget};
}
// Erreurs sous le formulaire ; si le poids visé est trop bas, un bouton remplit le minimum sain
function showProfileErrors(box, root, res) {
  box.textContent = 'À corriger : ' + res.errors.join(' · ') + '.';
  if (res.safeTarget) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.fillTarget = '1';
    b.style.cssText = 'display:block;width:100%;margin-top:10px';
    b.textContent = `Viser ${fr(res.safeTarget)} kg`;
    b.addEventListener('click', () => {
      root.querySelector('[data-pf="targetWeight"]').value = res.safeTarget;
      box.classList.add('hidden');
      toast('Poids visé corrigé. Enregistre pour continuer.');
    });
    box.append(b);
  }
  box.classList.remove('hidden');
}
function profileWarnings(p) {
  const w = [];
  if (p.grossesse)
    w.push(
      'Pendant la grossesse, on ne cherche pas à perdre du poids : fais valider ton alimentation par ton médecin ou ta sage-femme.',
    );
  const care = careText(p);
  if (care) w.unshift(care);
  if (!care && ((p.sante || []).length || p.medicaments))
    w.push(
      'Avec une maladie ou un traitement, fais valider le plan par ton médecin ou une diététiste (Santé811 au Canada).',
    );
  return w;
}
function applyProfile(res) {
  const before = JSON.stringify(data.profile || {});
  data.profile = {...res.profile, updatedAt: new Date().toISOString(), done: true};
  Object.assign(data.settings, res.settings);
  if (JSON.stringify({...data.profile, updatedAt: 0}) !== JSON.stringify({...JSON.parse(before), updatedAt: 0}))
    data.meta.profileChangedAt = data.profile.updatedAt;
  delete data.meta.laitStage; // réponse changée par la personne : pas d'annonce automatique
  delete data.meta.careNotice;
  save();
}
/* ---------- Écran de premier lancement ---------- */
// L'écran « Aujourd'hui » crée un journal vide pour le jour : on ne compte que les journaux remplis.
function hasLoggedSomething() {
  return Object.values(data.logs).some(
    (l) =>
      Object.keys(l.meals || {}).length ||
      num(l.water) ||
      num(l.feedsDay) ||
      num(l.feedsNight) ||
      l.note ||
      l.steps ||
      (l.extras || []).length,
  );
}
function isNewUser() {
  return !data.profile && !data.meta.migratedFrom && !data.weights.length && !hasLoggedSomething();
}
function showOnboarding() {
  $('onboarding').innerHTML =
    `<div class="heading"><div><h1>Bienvenue 👋</h1><div class="muted small">Quelques questions pour adapter OliWeight à toi. Les réponses restent sur ton téléphone.</div></div></div>
  <div class="card" id="obForm">${profileFormHTML('ob-')}<div id="obErr" class="alert danger hidden"></div><div id="obWarn"></div><button class="primary" id="obSave" style="width:100%">Commencer</button></div>
  <p class="footer-note">OliWeight est un carnet de suivi, pas un avis médical. Les menus de départ sont proposés à partir de la banque de recettes ; ils seront ajustés à ton profil.</p>`;
  document.body.classList.add('onboarding');
  document.querySelectorAll('.screen').forEach((x) => x.classList.toggle('active', x.id === 'onboarding'));
  $('obSave').addEventListener('click', () => {
    const res = readProfileForm($('obForm'));
    if (res.errors.length) {
      showProfileErrors($('obErr'), $('obForm'), res);
      return;
    }
    applyProfile(res);
    data.settings.startDate = todayISO();
    proposeMenusFromBank();
    save();
    const warn = profileWarnings(data.profile);
    document.body.classList.remove('onboarding');
    goto('today');
    renderAll();
    toast(
      warn.length ? 'Profil enregistré. Lis les conseils en haut de l’écran.' : `Bienvenue ${data.profile.prenom} !`,
    );
  });
}
/* ---------- Profil dans Réglages ---------- */
function renderProfileCard() {
  if (!$('profileForm')) return;
  $('profileForm').innerHTML = profileFormHTML('pf-');
  const w = profileWarnings(data.profile || {});
  $('profileWarn').innerHTML = w.map((x) => `<div class="alert">${esc(x)}</div>`).join('') + regenButtonHTML();
}
function profileBanners() {
  const b = [],
    p = data.profile;
  if (!p || !p.done)
    b.push(
      banner(
        'info',
        'user',
        'Complète ton profil pour des menus adaptés.',
        '<button data-goto="settings" data-sub="profil">Ouvrir mon profil</button>',
      ),
    );
  if (p) {
    b.push(...careBanners());
    profileWarnings(p)
      .filter((x) => x !== careText(p))
      .forEach((x) => b.push(banner('', 'info', esc(x))));
  }
  return b;
}
function profileSummary() {
  const p = data.profile;
  if (!p) return [];
  const lab = (f, v) => (f.opts?.find((o) => o[0] === v) || [, v])[1];
  const F = Object.fromEntries(PROFILE_FIELDS.map((f) => [f.k, f]));
  return [
    `PROFIL : ${p.prenom || '—'}, ${p.sexe === 'H' ? 'homme' : p.sexe === 'F' ? 'femme' : '?'}, ${p.age || '?'} ans, ${p.taille || '?'} cm · ${defaultMealCount()} repas/jour · budget ${kcalTarget() ? fmtK(kcalTarget()) + ' kcal (calculé)' : 'manuel'} · activité ${lab(F.activite, p.activite) || '—'} · allaitement ${p.allaitement ? 'oui' : 'non'}${p.grossesse ? ' · ENCEINTE' : ''}`,
    `   santé : ${(p.sante || []).map((x) => lab(F.sante, x)).join(', ') || 'rien de signalé'}${careKey(p) ? ' · MODE ' + (careKey(p) === 'tca' ? 'MENUS SEULEMENT' : 'POIDS STABLE') : ''}${p.medicaments ? ' · médicaments : ' + p.medicaments : ''}${p.allergies ? ' · allergies : ' + p.allergies : ''}`,
    `   aime : ${p.aimes || '—'} · refuse : ${p.refuses || '—'} · budget ${lab(F.budget, p.budget) || '—'} · temps ${lab(F.temps, p.temps) || '—'} · foyer ${p.foyer || '?'}${p.deuxJours ? ' · cuisine pour 2 jours' : ''}`,
    '',
  ];
}
