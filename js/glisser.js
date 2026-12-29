'use strict';
/* OliWeight — glisser le doigt pour passer d'un écran à l'autre (v3.23)
   Dans l'ordre de la barre du bas ; l'écran change quand on lève le doigt. Le geste est ignoré :
   - près des bords (le téléphone y a son propre geste « Retour ») ;
   - dans une zone qui défile de côté (semaines) ou sur un plat qu'on renomme ;
   - pendant une saisie (clavier ouvert ; un champ pas encore touché ne bloque pas : la Pesée en est pleine), page agrandie, deux doigts, texte sélectionné, premier lancement.
   Dans une sous-page de Réglages, glisser vers la droite ramène d'abord à la liste.
   Le jour (Aujourd'hui) et les onglets Menus / Courses / Recettes se changent seulement au toucher. */
const SWIPE = {edge: 30, min: 60, ratio: 2, ms: 700};
function screenOrder() {
  return [...document.querySelectorAll('.nav button')].filter((b) => b.offsetParent).map((b) => b.dataset.screen);
}
function swipeBlocked(el) {
  if (document.body.classList.contains('onboarding') || typing()) return true;
  if ((window.visualViewport?.scale || 1) > 1.05) return true;
  if (!el?.closest?.('main') || el.closest('input[type=range], [data-rename].open')) return true;
  for (let n = el; n && n !== document.body; n = n.parentElement)
    if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
  return false;
}
// dir : 1 = écran suivant (doigt vers la gauche), -1 = écran précédent
function swipeTo(dir) {
  if (settingsPage) {
    if (dir < 0) $('setBack').click();
    return;
  }
  const order = screenOrder(),
    next = order[order.indexOf(document.querySelector('.screen.active')?.id) + dir];
  if (!next) return; // premier ou dernier écran : on ne fait pas le tour
  goto(next);
  const el = $(next),
    cls = dir > 0 ? 'slide-next' : 'slide-prev';
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 250);
}
let swipeStart = null;
document.addEventListener(
  'touchstart',
  (e) => {
    const t = e.touches[0];
    swipeStart = null;
    if (e.touches.length !== 1 || t.clientX < SWIPE.edge || t.clientX > window.innerWidth - SWIPE.edge) return;
    if (!swipeBlocked(e.target)) swipeStart = {x: t.clientX, y: t.clientY, at: e.timeStamp};
  },
  {passive: true},
);
document.addEventListener('touchcancel', () => (swipeStart = null), {passive: true});
document.addEventListener(
  'touchend',
  (e) => {
    const s = swipeStart,
      t = e.changedTouches[0];
    swipeStart = null;
    if (!s || e.touches.length || e.timeStamp - s.at > SWIPE.ms || String(window.getSelection() || '')) return;
    const dx = t.clientX - s.x,
      dy = t.clientY - s.y;
    // nettement de côté : descendre la page un peu en biais ne change jamais d'écran
    if (Math.abs(dx) >= SWIPE.min && Math.abs(dx) >= SWIPE.ratio * Math.abs(dy)) swipeTo(dx < 0 ? 1 : -1);
  },
  {passive: true},
);
