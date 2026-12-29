'use strict';
/* OliWeight — inscription par pages (3.27.0), validée avec Bertrand le 28 déc. 2026
   Bienvenue, une page par catégorie, puis « C'est prêt ». Toutes les questions restent dans un seul formulaire
   (#obForm) et on montre une page à la fois : mêmes champs, mêmes contrôles que « Mon profil ».
   Une page sans question pour cette personne est sautée (grossesse et bébé pour un homme, objectif en cas de maladie).
   Les réponses en cours sont gardées sur le téléphone (OB_KEY) jusqu'à la fin de l'inscription. */
const OB_KEY = 'oliweight.inscription';
const OB_PAGES = [
  {id: 'toi', t: 'Toi', keys: ['prenom', 'age', 'sexe']},
  {id: 'corps', t: 'Ton corps', keys: ['taille', 'startWeight', 'activite']},
  {
    id: 'bebe',
    t: 'Grossesse et bébé',
    keys: ['grossesse', 'accouche', 'allaitement', 'bebeNaissance', 'allaitementType'],
  },
  {
    id: 'sante',
    t: 'Ta santé',
    sub: 'Ces réponses servent à ta sécurité. Si rien ne s’applique, continue.',
    keys: ['sante', 'diabeteTraitement', 'accordPro', 'medicaments', 'allergies', 'pause'],
  },
  {id: 'objectif', t: 'Ton objectif', keys: ['objectif', 'targetWeight']},
  {
    id: 'gouts',
    t: 'Tes goûts',
    sub: 'Pour te proposer des plats que tu aimes.',
    keys: ['aimes', 'refuses'],
    later: true,
  },
  {
    id: 'cuisine',
    t: 'Ta cuisine',
    sub: 'Pour des menus qui vont avec ta vie.',
    keys: ['repas', 'budget', 'temps', 'foyer', 'deuxJours'],
    later: true,
  },
];
// at : -1 = bienvenue, sinon position dans OB_PAGES ; later : pages remises à plus tard
let ob = null;
function obRead() {
  try {
    const d = JSON.parse(localStorage.getItem(OB_KEY));
    return d && typeof d === 'object' && d.v && Number.isInteger(d.at) ? d : null;
  } catch (e) {
    return null;
  }
}
function obSaveDraft() {
  const v = {};
  $('obForm')
    .querySelectorAll('[data-pf]')
    .forEach((el) => {
      if (el.type === 'checkbox') (v[el.dataset.pf] = v[el.dataset.pf] || []).push(...(el.checked ? [el.value] : []));
      else v[el.dataset.pf] = el.value;
    });
  try {
    localStorage.setItem(OB_KEY, JSON.stringify({at: ob.at, later: ob.later, v}));
  } catch (e) {}
}
function obRestore(v) {
  const root = $('obForm');
  Object.entries(v).forEach(([k, val]) => {
    if (Array.isArray(val))
      root.querySelectorAll(`[data-pf="${k}"]`).forEach((el) => (el.checked = val.includes(el.value)));
    else {
      const el = root.querySelector(`[data-pf="${k}"]`);
      if (el) el.value = val;
      if (k === 'bebeNaissance' && el) {
        const [y, m] = String(val || '-').split('-');
        root.querySelector('[data-pfm=a]').value = y;
        root.querySelector('[data-pfm=m]').value = m;
      }
    }
  });
  refreshProfileVisibility(root);
  uRefreshAll(root);
}
// Pages utiles pour cette personne : au moins une question visible
function obPages() {
  const shown = (k) => !$('obForm').querySelector(`[data-fk="${k}"]`).classList.contains('hidden'),
    homme = $('ob-sexe').value === 'H';
  // maladie à faire suivre ou grossesse : l'app garde le poids stable, demander un objectif de perte serait contradictoire
  const p = readProfileForm($('obForm')).profile,
    sansObjectif = careKey(p) || p.grossesse;
  return OB_PAGES.filter((x) => (x.id === 'bebe' ? !homme : x.id === 'objectif' ? !sansObjectif : x.keys.some(shown)));
}
function obShow(at, focus = true) {
  ob.at = at;
  const cur = OB_PAGES[at],
    pages = obPages(),
    n = pages.indexOf(cur) + 1;
  $('obWelcome').classList.toggle('hidden', at >= 0);
  $('obForm').classList.toggle('hidden', at < 0);
  $('obErr').classList.add('hidden');
  if (at < 0) return;
  $('obStep').textContent = `Étape ${n} sur ${pages.length}`;
  $('obBar').style.width = `${(n / pages.length) * 100}%`;
  $('obTitle').textContent = cur.t;
  $('obSub').textContent = cur.sub || '';
  $('obSub').classList.toggle('hidden', !cur.sub);
  document.querySelectorAll('#obForm [data-ob]').forEach((x) => x.classList.toggle('hidden', x.dataset.ob !== cur.id));
  $('obLater').classList.toggle('hidden', !cur.later);
  $('obNext').textContent = n === pages.length ? 'Terminer' : 'Continuer';
  if (cur.id === 'objectif') {
    const p = readProfileForm($('obForm')).profile;
    $('obNote').classList.toggle('hidden', !recentBirth(p));
  } else $('obNote').classList.add('hidden');
  window.scrollTo(0, 0);
  if (focus) $('obTitle').focus({preventScroll: true});
}
// Erreurs de la page seulement : on ne parle pas d'une question pas encore posée
function obCheck(keys) {
  const res = readProfileForm($('obForm')),
    errs = res.errs.filter((e) => keys.includes(e.k));
  if (!errs.length) return true;
  showProfileErrors($('obErr'), $('obForm'), {errors: errs.map((e) => e.t), safeTarget: res.safeTarget});
  $('obErr').scrollIntoView({block: 'center'});
  return false;
}
function obNext(later) {
  const cur = OB_PAGES[ob.at];
  if (!obCheck(cur.keys)) return;
  if (cur.id === 'corps' && askUnit($('ob-startWeight'), 0, $('ob-taille').value, () => obNext(later))) return;
  ob.later = ob.later.filter((x) => x !== cur.id);
  if (later) ob.later.push(cur.id);
  const pages = obPages(),
    next = pages[pages.indexOf(cur) + 1];
  if (next) {
    obShow(OB_PAGES.indexOf(next));
    obSaveDraft();
  } else obFinish();
}
function obBack() {
  const pages = obPages(),
    prev = pages[pages.indexOf(OB_PAGES[ob.at]) - 1];
  obShow(prev ? OB_PAGES.indexOf(prev) : -1);
  obSaveDraft();
}
// Bouton Retour du téléphone : page précédente au lieu de fermer l'app
function obGuard() {
  try {
    history.pushState({ob: true}, '');
  } catch (e) {}
}
window.addEventListener('popstate', () => {
  if (!ob || ob.done || ob.at < 0) return;
  obBack();
  if (ob.at >= 0) obGuard();
});
function obFinish() {
  const res = readProfileForm($('obForm'));
  // une réponse changée après coup peut toucher une page déjà passée : on y retourne
  if (res.errs.length) {
    const i = OB_PAGES.findIndex((p) => p.keys.includes(res.errs[0].k));
    obShow(Math.max(0, i));
    obCheck(OB_PAGES[Math.max(0, i)].keys);
    return;
  }
  // enceinte : on n'a pas demandé d'objectif, donc aucune perte ne commencera sans son choix
  if (res.profile.grossesse) res.profile.objectif = 'stabiliser';
  applyProfile(res);
  data.settings.startDate = todayISO();
  if (ob.later.length) data.meta.plusTard = {le: todayISO(), pages: ob.later};
  proposeMenusFromBank();
  save();
  try {
    localStorage.removeItem(OB_KEY);
  } catch (e) {}
  ob.done = true;
  renderAll();
  obReady();
}
/* ---------- « C'est prêt » ---------- */
function obReady() {
  const p = prof(),
    k = careKey(p),
    e = energyBreakdown(),
    why = isPaused()
      ? p.grossesse
        ? 'Pendant la grossesse, on ne vise aucune perte de poids.'
        : recentBirth(p)
          ? 'Ton corps récupère après l’accouchement : aucune perte de poids visée pour l’instant.'
          : 'Tu es en pause : aucune perte de poids visée pour l’instant.'
      : k
        ? ''
        : goal() === 'stabiliser'
          ? 'Ce budget garde ton poids stable.'
          : `Ce budget vise une perte douce, au plus ${kgT(maxLoss())} par semaine.`,
    budget =
      k === 'tca' || !e
        ? ''
        : `<div class="card ob-budget"><div class="small muted">Ton budget par jour</div><strong>${fmtK(e.target)} kcal</strong>${why ? `<p class="small">${why}</p>` : ''}<p class="small muted">C’est une estimation. Tes pesées servent ensuite à l’ajuster.</p><button type="button" class="link-btn" id="obSources">D’où viennent nos chiffres</button></div>`;
  $('onboarding').innerHTML =
    `<div class="heading"><div><h1 id="obTitle" tabindex="-1">C’est prêt, ${esc(p.prenom)} !</h1><div class="muted small">Tes menus de la semaine t’attendent.</div></div></div>${budget}${profileWarnings(
      p,
    )
      .map((x) => `<div class="alert info">${esc(x)}</div>`)
      .join('')}<button type="button" class="primary" id="obDone" style="width:100%">Voir ma journée</button>
    <p class="footer-note">Tu peux changer tes réponses quand tu veux : Réglages, puis Mon profil.</p>`;
  window.scrollTo(0, 0);
  $('obTitle').focus({preventScroll: true});
  const leave = () => {
    ob = null;
    document.body.classList.remove('onboarding');
    $('onboarding').innerHTML = '';
    goto('today');
  };
  $('obDone').addEventListener('click', leave);
  $('obSources')?.addEventListener('click', () => {
    leave();
    goto('settings');
    openSettingsPage('sources');
  });
}
/* ---------- Écran ---------- */
function showOnboarding() {
  const draft = obRead();
  ob = {at: -1, later: Array.isArray(draft?.later) ? draft.later : []};
  const p = data.profile || {},
    s = data.settings,
    field = (k) => {
      const f = PROFILE_FIELDS.find((x) => x.k === k);
      return `<div data-fk="${k}" class="${f.show && !f.show(p) ? 'hidden' : ''}">${fieldHTML(f, 'ob-', p, s)}</div>`;
    };
  $('onboarding').innerHTML = `<div id="obWelcome"><div class="heading"><div><h1>Bienvenue 👋</h1></div></div>
  <div class="card"><p>On va adapter OliWeight à toi : tes menus, tes portions et ton objectif. Ça prend environ 3 minutes.</p>
  <p><b>Où vont tes réponses ?</b> Elles restent sur ce téléphone. Si tu actives plus tard la synchronisation, une copie va aussi dans ton espace privé en ligne, que Bertrand peut lire pour préparer tes menus.</p>
  <button type="button" class="primary" id="obStart" style="width:100%">Commencer</button></div>
  <p class="footer-note">OliWeight est un carnet de suivi, pas un avis médical. Réservé aux adultes (18 ans et plus).</p></div>
  <div id="obForm" class="hidden"><div class="row between ob-top"><button type="button" class="back-link" id="obBack">‹ Retour</button><span class="small muted" id="obStep"></span></div>
  <div class="ob-track" aria-hidden="true"><i id="obBar"></i></div>
  <h1 id="obTitle" tabindex="-1"></h1><p class="small muted" id="obSub"></p>
  <div class="card">${OB_PAGES.map((x) => `<div data-ob="${x.id}">${x.keys.map(field).join('')}</div>`).join('')}
  <div id="obNote" class="alert info hidden">Ton corps récupère après l’accouchement. La perte ne commencera pas tout de suite : l’app te préviendra.</div>
  <div id="obErr" class="alert danger hidden" role="alert"></div>
  <button type="button" class="primary" id="obNext" style="width:100%">Continuer</button>
  <button type="button" id="obLater" style="width:100%;margin-top:8px">Plus tard</button></div></div>`;
  document.body.classList.add('onboarding');
  document.querySelectorAll('.screen').forEach((x) => x.classList.toggle('active', x.id === 'onboarding'));
  uRefreshAll($('obForm'));
  if (draft) obRestore(draft.v);
  const cur = draft && OB_PAGES[draft.at];
  obShow(cur && obPages().includes(cur) ? draft.at : -1, false);
  if (ob.at >= 0) obGuard();
  $('obStart').addEventListener('click', () => {
    obGuard();
    obShow(0);
    obSaveDraft();
  });
  $('obBack').addEventListener('click', obBack);
  $('obNext').addEventListener('click', () => obNext(false));
  $('obLater').addEventListener('click', () => obNext(true));
  ['input', 'change'].forEach((ev) =>
    $('obForm').addEventListener(ev, () => setTimeout(() => ob && !ob.done && obSaveDraft(), 0)),
  );
}
/* ---------- Rappel des pages remises à plus tard ---------- */
function laterBanner() {
  const m = data.meta.plusTard;
  if (!m || m.le >= todayISO()) return '';
  const names = OB_PAGES.filter((p) => (m.pages || []).includes(p.id)).map((p) => `« ${p.t} »`);
  if (!names.length) return '';
  return banner(
    'info',
    'user',
    `Il reste ${names.join(' et ')} à compléter dans ton profil, pour des menus qui te ressemblent.`,
    '<div class="row wrap"><button data-goto="settings" data-sub="profil">Compléter</button><button data-later-no>Non merci</button></div>',
  );
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-later-no]')) return;
  delete data.meta.plusTard;
  save();
  renderAll();
});
