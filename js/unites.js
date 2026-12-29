'use strict';
/* OliWeight — unités au choix (3.28.0), validées avec Bertrand le 28 déc. 2026
   Les données restent TOUJOURS en kg et en cm : changer d'unité ne modifie que l'affichage et la saisie.
   Un champ <input data-u="poids|taille|tour"> garde la valeur en kg ou en cm ; en livres ou en pieds-pouces, il est
   caché et remplacé par un champ de saisie qui le remplit. Une valeur qu'on n'a pas touchée n'est donc jamais arrondie.
   Les aliments restent en grammes. Le résumé envoyé à Bertrand et l'export CSV restent en kg et en cm. */
const KG_PER_LB = 0.45359237,
  CM_PER_IN = 2.54;
function isLb() {
  return data?.settings?.uPoids === 'lb';
}
function isFt() {
  return data?.settings?.uTaille === 'ft';
}
function uw() {
  return isLb() ? 'lb' : 'kg';
}
function toU(kg) {
  return isLb() ? num(kg) / KG_PER_LB : num(kg);
}
function fromU(v) {
  return isLb() ? Math.round(num(v) * KG_PER_LB * 100) / 100 : num(v);
}
// Poids affiché dans l'unité choisie : kgN = nombre seul, kgT = avec l'unité
function kgN(kg, d = 1) {
  return fr(toU(kg), d);
}
function kgT(kg, d = 1) {
  return `${kgN(kg, d)} ${uw()}`;
}
// Poids minimum : arrondi vers le haut dans l'unité affichée, pour ne jamais proposer une valeur trop basse
function safeKg(kg) {
  return isLb() ? fromU(Math.ceil(toU(kg) * 10 - 1e-6) / 10) : kg;
}
function feetInches(cm) {
  const t = Math.round(num(cm) / CM_PER_IN);
  return [Math.floor(t / 12), t % 12];
}
function cmT(cm) {
  return isFt() ? `${fr(num(cm) / CM_PER_IN)} po` : `${String(cm).replace('.', ',')} cm`;
}
/* ---------- Champs de saisie ---------- */
const U_SEG = {
  poids: [
    ['kg', 'kg', 'Kilogrammes'],
    ['lb', 'lb', 'Livres'],
  ],
  taille: [
    ['cm', 'cm', 'Centimètres'],
    ['ft', 'pi-po', 'Pieds et pouces'],
  ],
};
function uKey(u) {
  return u === 'poids' ? 'uPoids' : 'uTaille';
}
function uAltOn(u) {
  return u === 'poids' ? isLb() : isFt();
}
function altInput(part, label) {
  return `<input type="number" data-ualt="${part}" min="0" step="any" inputmode="decimal" aria-label="${esc(label)}">`;
}
function uBuild(el) {
  const u = el.dataset.u,
    name = el.dataset.ulabel || 'Valeur',
    box = document.createElement('div');
  box.className = 'u-alt hidden';
  box.innerHTML =
    u === 'taille'
      ? `${altInput('ft', name + ' : pieds')}<span>pi</span>${altInput('in', name + ' : pouces')}<span>po</span>`
      : u === 'tour'
        ? `${altInput('in', name + ' en pouces')}<span>po</span>`
        : `${altInput('lb', name + ' en livres')}<span>lb</span>`;
  el.after(box);
  if (el.hasAttribute('data-ueq')) {
    const eq = document.createElement('div');
    eq.className = 'small muted u-eq';
    box.after(eq);
  }
  if (el.hasAttribute('data-useg')) {
    const seg = document.createElement('div');
    seg.className = 'u-seg';
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', u === 'poids' ? 'Unité de poids' : 'Unité de taille');
    seg.innerHTML = U_SEG[u]
      .map(([v, l, t]) => `<button type="button" data-uset="${uKey(u)}:${v}" aria-label="${t}">${l}</button>`)
      .join('');
    el.before(seg);
  }
  el.dataset.ubuilt = '1';
}
function uField(el) {
  return el.closest('.field') || el.parentElement;
}
// Ligne « 187 kg = 412 lb » : une erreur d'unité se voit tout de suite
function uEq(el) {
  const eq = uField(el).querySelector('.u-eq');
  if (!eq) return;
  const v = num(el.value);
  if (!(v > 0)) eq.textContent = '';
  else if (el.dataset.u === 'taille') {
    const [f, i] = feetInches(v);
    eq.textContent = isFt() ? `= ${fr(v, 0)} cm` : v >= 50 ? `${fr(v, 0)} cm = ${f} pi ${i} po` : '';
  } else
    eq.textContent = isLb()
      ? `${fr(v / KG_PER_LB)} lb = ${fr(v)} kg`
      : `${fr(v, Number.isInteger(v) ? 0 : 1)} kg = ${fr(v / KG_PER_LB, 0)} lb`;
}
function uRefresh(el) {
  if (!el.dataset.ubuilt) uBuild(el);
  const u = el.dataset.u,
    f = uField(el),
    on = uAltOn(u),
    v = num(el.value),
    alt = f.querySelector('.u-alt'),
    set = (k, x) => {
      const i = alt.querySelector(`[data-ualt=${k}]`);
      if (i && i !== document.activeElement) i.value = v > 0 ? x : '';
    };
  el.classList.toggle('hidden', on);
  alt.classList.toggle('hidden', !on);
  if (u === 'poids') set('lb', Math.round((v / KG_PER_LB) * 10) / 10);
  else if (u === 'tour') set('in', Math.round((v / CM_PER_IN) * 10) / 10);
  else {
    const [ft, inch] = feetInches(v);
    set('ft', ft);
    set('in', inch);
  }
  alt.querySelectorAll('input').forEach((x) => (x.disabled = el.disabled));
  f.querySelectorAll('[data-uset]').forEach((b) => {
    const [k, val] = b.dataset.uset.split(':'),
      cur = data.settings[k] || (k === 'uPoids' ? 'kg' : 'cm');
    b.classList.toggle('active', cur === val);
    b.setAttribute('aria-pressed', cur === val);
  });
  const lab = f.querySelector('[data-ulab]');
  if (lab) lab.textContent = u === 'poids' ? uw() : u === 'tour' ? (isFt() ? 'pouces' : 'cm') : '';
  uEq(el);
}
function uRefreshAll(root = document) {
  root.querySelectorAll('input[data-u]').forEach(uRefresh);
}
document.addEventListener('input', (e) => {
  if (e.target.matches?.('input[data-u]')) return uEq(e.target);
  if (!e.target.dataset?.ualt) return;
  const f = uField(e.target),
    el = f.querySelector('input[data-u]'),
    val = (k) => f.querySelector(`[data-ualt=${k}]`)?.value ?? '';
  if (el.dataset.u === 'poids') el.value = val('lb') === '' ? '' : Math.round(num(val('lb')) * KG_PER_LB * 100) / 100;
  else {
    const inches = num(val('ft')) * 12 + num(val('in'));
    el.value = inches > 0 ? Math.round(inches * CM_PER_IN * 10) / 10 : '';
  }
  uEq(el);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-uset]');
  if (!b) return;
  const [k, v] = b.dataset.uset.split(':');
  setUnit(k, v);
});
// Les champs en cours de saisie sont convertis sur place : rien n'est perdu
function setUnit(k, v) {
  data.settings[k] = v;
  save();
  uRefreshAll();
  if (document.body.classList.contains('onboarding')) return;
  renderToday();
  renderWeights();
  renderSettingsList();
  applyRulesToUI();
  if ($('progress').classList.contains('active')) renderProgress();
}
/* ---------- Erreur d'unité probable ----------
   On demande seulement si la valeur est très inhabituelle ET si l'autre unité donne une valeur courante.
   Jamais de blocage ni de commentaire sur le poids : la valeur peut être vraie. Seuils : choix de l'app. */
function unitDoubt(kg, prev, cm) {
  if (!(kg > 0)) return false;
  const other = isLb() ? kg / KG_PER_LB : kg * KG_PER_LB;
  if (prev >= 30) return Math.abs(kg - prev) / prev > 0.4 && Math.abs(other - prev) / prev < 0.2;
  const h = num(cm) / 100;
  if (!(h >= 1.2 && h <= 2.3)) return false;
  const bmi = (x) => x / (h * h),
    usual = bmi(other) >= 16 && bmi(other) <= 50;
  return usual && (isLb() ? bmi(kg) < 16 : bmi(kg) > 50);
}
// Affiche la question dans le champ ; then() est appelé quand la personne a répondu. Renvoie vrai si on a demandé.
function askUnit(el, prev, cm, then) {
  const kg = num(el.value),
    f = uField(el);
  f.querySelector('.u-ask')?.remove();
  if (el.dataset.uok === String(el.value) || !unitDoubt(kg, prev, cm)) return false;
  const lb = isLb(),
    typed = fr(toU(kg), Number.isInteger(Math.round(toU(kg) * 10) / 10) ? 0 : 1),
    box = document.createElement('div');
  box.className = 'alert info u-ask';
  box.setAttribute('role', 'alert');
  box.innerHTML = `Tu as écrit <b>${typed} ${uw()}</b>. C’est bien en ${lb ? 'livres' : 'kg'}, ou en ${lb ? 'kg' : 'livres'} ?<div class="row wrap" style="margin-top:8px"><button type="button" class="grow" data-a="same">${typed} ${uw()}</button><button type="button" class="grow" data-a="other">${typed} ${lb ? 'kg' : 'lb'}</button></div>`;
  box.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    if (a === 'other') {
      el.value = lb ? Math.round((kg / KG_PER_LB) * 10) / 10 : Math.round(kg * KG_PER_LB * 100) / 100;
      setUnit('uPoids', lb ? 'kg' : 'lb');
    }
    el.dataset.uok = String(el.value);
    box.remove();
    then();
  });
  f.append(box);
  box.scrollIntoView({block: 'center'});
  return true;
}
