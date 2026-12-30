'use strict';
/* OliWeight — réglages, navigation, sauvegarde */
/* ---------- Réglages ---------- */
function renderSettings() {
  const s = data.settings;
  [
    'startWeight',
    'startDate',
    'targetWeight',
    'targetLoss',
    'waterGoal',
    'stepsGoal',
    'weighDay',
    'reminderTime',
    'cutoffTime',
    'kcalMax',
  ].forEach((k) => ($(k).value = s[k] ?? ''));
  uRefreshAll($('settings'));
  uRefreshAll($('weigh'));
  const lb = data.meta.lastBackup;
  $('backupInfo').textContent = lb
    ? 'Dernière sauvegarde : ' + new Date(lb).toLocaleDateString('fr-FR', {day: 'numeric', month: 'long'})
    : 'Aucune sauvegarde pour l’instant.';
  $('appVersion').textContent = 'Version ' + APP_VERSION + '.';
  renderSettingsList();
  const nErr = diagRead().length;
  $('diagInfo').textContent = nErr ? nErr + ' erreur(s) enregistrée(s).' : 'Aucune erreur enregistrée.';
  if (typeof renderSync === 'function' && $('syncOwner')) renderSync();
  renderProfileCard();
  applyRulesToUI();
  if (typeof renderFeedback === 'function') renderFeedback();
}
function renderAll() {
  syncCare();
  syncRamp();
  syncDayBudgets();
  applyCareUI();
  renderToday();
  renderMenus();
  renderWeights();
  renderSettings();
  if ($('progress').classList.contains('active')) renderProgress();
}
/* ---------- Liste des réglages et sous-pages ---------- */
const SET_TITLES = {
  sources: 'D’où viennent nos chiffres',
  profil: 'Mon profil',
  rythme: 'Pesée, eau et heures',
  alarmes: 'Alarmes du soir',
  suivi: 'Envoyer le suivi',
  avis: 'Donner mon avis',
  synchro: 'Synchronisation',
  sauvegarde: 'Sauvegarde',
  menus: 'Nouveaux menus',
  probleme: 'Un problème ?',
  effacer: 'Effacer les données',
};
let settingsPage = '';
// Résumé sous chaque ligne : on voit l'essentiel sans ouvrir la page
function renderSettingsList() {
  const p = data.profile || {},
    s = data.settings,
    set = (k, t) => $('sv-' + k) && ($('sv-' + k).textContent = t);
  set(
    'profil',
    [
      p.prenom,
      p.age ? p.age + ' ans' : '',
      hasTca(p) ? '' : goal() === 'stabiliser' ? 'Stabiliser' : s.targetWeight ? 'Viser ' + kgT(s.targetWeight) : '',
    ]
      .filter(Boolean)
      .join(' · ') || 'À compléter',
  );
  set(
    'rythme',
    [
      'Pesée le ' + DAYS[num(s.weighDay) || 7].toLowerCase(),
      'cuisine fermée à ' +
        String(s.cutoffTime || '21:00')
          .replace(':00', ' h')
          .replace(':', ' h '),
      'eau ' + num(s.waterGoal).toLocaleString('fr-FR') + ' ml',
    ].join(' · '),
  );
  const h = typeof syncHealth === 'function' ? syncHealth() : {state: 'off'};
  set('synchro', typeof syncSummary === 'function' ? syncSummary(h) : '');
  $('sv-synchro')?.classList.toggle('set-warn', h.state === 'panne');
  const lb = data.meta.lastBackup;
  set(
    'sauvegarde',
    (h.state === 'off' ? '' : 'Automatique avec la synchronisation · ') +
      (lb
        ? 'dernier fichier le ' + new Date(lb).toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'})
        : 'aucun fichier'),
  );
  $('setFootTxt').textContent =
    h.state === 'off'
      ? 'Les données restent sur ce téléphone et ne sont envoyées nulle part. Sauvegarde-les une fois par semaine.'
      : 'Tes données restent sur ce téléphone et dans ton espace privé. Elles ne sont envoyées nulle part ailleurs.';
}
function openSettingsPage(sub, push = true) {
  if (!SET_TITLES[sub]) return;
  settingsPage = sub;
  $('setList').classList.add('hidden');
  $('setFoot').classList.add('hidden');
  document.querySelectorAll('#settings .set-page').forEach((x) => x.classList.toggle('hidden', x.dataset.page !== sub));
  $('setBack').classList.remove('hidden');
  $('setTitle').textContent = SET_TITLES[sub];
  $('setSub').classList.add('hidden');
  if (sub === 'synchro' && typeof renderSync === 'function') renderSync();
  if (sub === 'sources' && typeof renderSources === 'function') renderSources();
  if (sub === 'alarmes' && typeof renderAgenda === 'function') renderAgenda();
  window.scrollTo(0, 0);
  // bouton Retour d'Android : revient à la liste au lieu de fermer l'app
  if (push) {
    try {
      history.pushState({set: sub}, '');
    } catch (e) {}
  }
}
function closeSettingsPage() {
  if (!settingsPage) return;
  settingsPage = '';
  document.querySelectorAll('#settings .set-page').forEach((x) => x.classList.add('hidden'));
  $('setList').classList.remove('hidden');
  $('setFoot').classList.remove('hidden');
  $('setBack').classList.add('hidden');
  $('setTitle').textContent = 'Réglages';
  $('setSub').classList.remove('hidden');
  renderSettingsList();
  window.scrollTo(0, 0);
}
function goto(screen) {
  if (sansChiffres() && (screen === 'weigh' || screen === 'progress')) screen = 'today';
  if (settingsPage) {
    const back = history.state?.set;
    closeSettingsPage();
    if (back) history.back();
  }
  if (screen !== 'menus') viewWeek = 'cur';
  document.querySelectorAll('.nav button').forEach((x) => x.classList.toggle('active', x.dataset.screen === screen));
  document.querySelectorAll('.screen').forEach((x) => x.classList.toggle('active', x.id === screen));
  window.scrollTo(0, 0);
  if (screen === 'progress') renderProgress();
  if (screen === 'menus') renderMenus();
}
function backup() {
  data.meta.lastBackup = new Date().toISOString();
  save();
  download(`oliweight-sauvegarde-${todayISO()}.json`, JSON.stringify(data, null, 2), 'application/json');
  renderSettings();
  renderToday();
}
