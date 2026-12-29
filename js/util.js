'use strict';
/* OliWeight — utilitaires : dates, formats, échappement HTML, toast, téléchargement */
const DAYS = ['', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

const $ = (id) => document.getElementById(id);
// Icônes au trait (v3.18) : même style partout, couleur du texte autour
const ICONS = {
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  scale:
    '<path d="M12 3v18M7 21h10M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/><path d="M2 16l3-8 3 8a5 5 0 0 1-6 0z"/><path d="M16 16l3-8 3 8a5 5 0 0 1-6 0z"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  save: '<path d="M12 3v12M7 10l5 5 5-5M4 17v3h16v-3"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  pause: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h0"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h0"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  bowl: '<path d="M3 11h18a9 9 0 0 1-18 0zM12 4v3M8 5v2M16 5v2"/>',
  repeat: '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  chevL: '<path d="M15 18l-6-6 6-6"/>',
  chevR: '<path d="M9 18l6-6-6-6"/>',
};
const ico = (name, size = 20) =>
  `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
// Bandeau d'Aujourd'hui : icône, texte (déjà échappé), bouton facultatif. kind : '' (à faire), 'info', 'danger'
const banner = (kind, icon, html, btn = '') =>
  `<div class="alert ${kind} banner">${ico(icon)}<div class="banner-body">${html}${btn}</div></div>`;
const todayISO = () => localDate(new Date());
function localDate(d) {
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}
function dateObj(s) {
  return new Date(s + 'T12:00:00');
}
function shiftDate(s, n) {
  const d = dateObj(s);
  d.setDate(d.getDate() + n);
  return localDate(d);
}
function dayIndex(s) {
  return dateObj(s).getDay() || 7;
}
function fmtDate(s, opts = {weekday: 'long', day: 'numeric', month: 'long'}) {
  return dateObj(s).toLocaleDateString('fr-FR', opts);
}
function num(v, def = 0) {
  const x = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(x) ? x : def;
}
function fr(n, d = 1) {
  return Number(n).toFixed(d).replace('.', ',');
}
function esc(s) {
  return String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c],
  );
}
function clone(x) {
  return JSON.parse(JSON.stringify(x));
}
function isDate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

// Message en bas de l'écran. Avec undo : bouton « Annuler » pendant 4 s (seul le dernier geste est annulé).
function toast(t, undo) {
  if (sansChiffres() && !(t = sansKcal(t)).trim()) return;
  const el = $('toast');
  el.textContent = t;
  el.classList.toggle('has-undo', !!undo);
  if (undo) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-undo';
    b.textContent = 'Annuler';
    b.addEventListener('click', () => {
      el.style.display = 'none';
      undo();
    });
    el.append(b);
  }
  el.style.display = undo ? 'flex' : 'block';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (el.style.display = 'none'), undo ? 4000 : 2600);
}
// Litres pour l'eau : 0,75 L (2 décimales au plus), le même chiffre partout
const litres = (ml) => (num(ml) / 1000).toLocaleString('fr-FR', {maximumFractionDigits: 2});
function download(name, content, type) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(new Blob([content], {type}));
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function fmtK(n) {
  return Math.round(n).toLocaleString('fr-FR');
}
