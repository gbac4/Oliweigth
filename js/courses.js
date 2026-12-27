'use strict';
/* OliWeight — « Pas cette semaine » : la semaine s'adapte aux courses (fiche #57)
   Dans la liste de courses, un ingrédient marqué « Pas cette semaine » fait adapter les repas à venir qui en ont
   besoin. Un plat « tombe » seulement si un ingrédient INDISPENSABLE manque (liste relue par Bertrand,
   docs/INDISPENSABLES.md) : sans céleri, la sauce gombo reste.
   Pour chaque plat qui tombe, dans l'ordre :
   1. une variante du même plat (même socle : thon → sardine, plantain → manioc) ;
   2. sinon un autre plat de la banque faisable, même famille de « Ma semaine type » si possible,
      même cuisine, pas déjà dans la semaine, calories proches (les portions du jour se réajustent) ;
   3. sinon le plat est gardé et signalé.
   Les changements sont des opérations « repl » marquées auto:true dans w.swaps. Le calcul est refait en entier à
   chaque changement de la liste (idempotent) : annuler un ingrédient remet les plats d'origine.
   Jamais touchés : les jours passés et les repas déjà notés. Aucun plat inventé : uniquement la banque. */

// Ingrédients indispensables par plat (nom normalisé). « A | B » : l'un ou l'autre suffit.
// Sans entrée (plat renommé, recette perso) : la protéine et le féculent du plat.
const INDISP = {
  // Collations
  'fruit + amandes': ['Fruits', 'Amandes'],
  'houmous et crudites': ['Houmous'],
  'lait + banane': ['Lait 1 %', 'Bananes'],
  'fromage et craquelins': ['Fromage', 'Craquelins de grains entiers'],
  'poivron farci au thon': ['Poivrons', 'Thon au naturel'],
  'poivron farci a la sardine': ['Poivrons', 'Sardines'],
  'pomme rotie facon crumble': ['Pommes', 'Skyr ou fromage blanc 0 %'],
  'verrine thon-concombre': ['Concombre', 'Thon au naturel'],
  'boisson lattee proteinee': ['Boisson de soya non sucrée', 'Poudre de protéines (whey)'],
  'whey + fruit': ['Whey (sans caféine)', 'Fruits'],
  'pouding de chia au yaourt': ['Graines de chia', 'Yaourt grec nature'],
  'crudites, houmous et fromage': ['Houmous', 'Bâtonnets de fromage'],
  'mini-crepes proteinees flourish': ['Mélange à crêpes protéiné Flourish'],
  'pomme + beurre d’arachide': ['Pommes', 'Beurre d’arachide'],
  'arachides grillees': ['Arachides grillées'],
  'yaourt grec et petits fruits': ['Yaourt grec nature', 'Petits fruits surgelés'],
  'oeuf dur + fruit': ['Œufs', 'Fruits'],
  'gateau skyr et fruits rouges': ['Skyr ou fromage blanc 0 %', 'Œufs'],
  'brownie fondant proteine': ['Farine de blé entier', 'Cacao en poudre non sucré', 'Poudre de protéines (whey)'],
  'moelleux au cacao et fruits rouges': ['Poudre de protéines (whey)', 'Cacao en poudre non sucré'],
  'oeufs durs, banane et yogourt grec': ['Œufs', 'Yogourt grec 0 %'],
  'mini-crepes banane et oeuf': ['Œufs', 'Bananes'],
  // Petits-déjeuners
  'salade + sardines + oeuf': ['Laitue', 'Sardines', 'Œufs'],
  'plantain bouilli, oeufs a la tomate': ['Plantains', 'Œufs'],
  'bol yaourt grec, avoine et petits fruits': ['Yaourt grec nature', 'Flocons d’avoine'],
  'haricots a la tomate sur pain complet': ['Haricots rouges', 'Pain complet'],
  'porridge proteine aux bleuets': ['Flocons d’avoine', 'Bleuets surgelés'],
  'salade + oeufs, avocat, fromage': ['Laitue', 'Œufs', 'Avocats'],
  'yaourt grec, fruit, oeuf': ['Yaourt grec nature', 'Œufs'],
  'gruau aux petits fruits': ['Flocons d’avoine', 'Lait 1 %'],
  'omelette aux legumes': ['Œufs'],
  'crepes proteinees flourish': ['Mélange à crêpes protéiné Flourish'],
  'gruau d’avoine aux pommes et amandes': ['Flocons d’avoine', 'Lait 1 %', 'Pommes'],
  'bouillie de mais au lait et arachide': ['Farine de maïs', 'Lait 1 %'],
  'tartines avocat-oeuf': ['Pain complet', 'Avocats', 'Œufs'],
  'pancakes brownie proteines': ['Skyr ou fromage blanc 0 %', 'Flocons d’avoine', 'Œufs'],
  'tartines cottage, avocat et petits fruits': ['Pain complet', 'Fromage cottage 1 %'],
  'crepes proteinees flourish aux oeufs': ['Mélange à crêpes protéiné Flourish', 'Œufs'],
  // Dîners et soupers
  'poulet grille, riz basmati et salade': ['Poulet', 'Riz'],
  'salade composee au poulet grille': ['Laitue', 'Poulet'],
  'mets de pistache et bobolo': ['Graines de courge moulues', 'Bœuf maigre', 'Bâton de manioc'],
  'ndole aux graines de courge et plantain vapeur': [
    'Feuilles de ndolé',
    'Graines de courge moulues',
    'Bœuf maigre | Crevettes',
    'Plantains',
  ],
  'ndole aux graines de courge et manioc vapeur': [
    'Feuilles de ndolé',
    'Graines de courge moulues',
    'Bœuf maigre | Crevettes',
    'Manioc',
  ],
  'nkui, poulet grille et couscous de mais': ['Épices à nkui', 'Poulet', 'Farine de maïs'],
  'sauce gombo aux crevettes + couscous de mais': ['Gombo', 'Crevettes', 'Farine de maïs'],
  'sauce gombo au boeuf maigre + couscous de mais': ['Gombo', 'Bœuf maigre', 'Farine de maïs'],
  'sauce gombo au poisson + plantain': ['Gombo', 'Tilapia ou maquereau', 'Plantains'],
  'haricots aux legumes': ['Haricots'],
  'haricots aux legumes + pain': ['Haricots', 'Pain complet'],
  'bol de riz au thon et legumes': ['Thon au naturel', 'Riz'],
  'poulet grille, epinards, taro': ['Poulet', 'Taro'],
  'sardines, epinards sautes, taro': ['Sardines', 'Taro'],
  'maquereau ou sardines grilles': ['Maquereau ou sardines fraîches', 'Taro'],
  'maquereau grille, epinards, taro': ['Maquereau', 'Taro'],
  'poisson grille, epinards, taro': ['Poisson', 'Taro'],
  'salade de lentilles et feta': ['Lentilles', 'Féta'],
  'wrap au poulet et crudites': ['Tortillas de blé entier', 'Poulet'],
  'soupe aux pois maison allegee': ['Pois cassés jaunes'],
  'bol mediterraneen': ['Poulet', 'Pois chiches', 'Couscous de blé entier'],
  'pates completes thon-tomate': ['Pâtes de blé entier', 'Thon au naturel', 'Tomates en dés (conserve)'],
  'oeufs brouilles aux legumes': ['Œufs'],
  'saute asiatique poulet-legumes': ['Poulet', 'Spaghetti ou nouilles'],
  'curry de lentilles + riz': ['Lentilles', 'Riz'],
  'curry de lentilles': ['Lentilles', 'Riz'],
  'soupe-repas poulet et orge': ['Poulet', 'Orge perlé'],
  'okok allege au boeuf maigre': ['Feuilles d’okok', 'Bœuf maigre', 'Pâte d’arachide', 'Bâton de manioc'],
  'epinards sautes aux crevettes': ['Épinards', 'Crevettes', 'Plantains'],
  'poulet aux legumes + riz': ['Poulet', 'Riz'],
  'poulet au four citron-ail, patate douce': ['Poulet', 'Patates douces'],
  'pate chinois allege': ['Dindon haché maigre', 'Patates douces', 'Maïs surgelé'],
  'poisson braise sauce tomate + plantain': ['Tilapia ou maquereau', 'Tomates', 'Plantains'],
  'ragout de boeuf aux legumes racines': ['Bœuf maigre', 'Pommes de terre'],
  'truite au four, riz et legumes': ['Truite', 'Riz'],
  'poulet dg allege': ['Poulet', 'Plantains'],
  'mijote de pois chiches et epinards au cari': ['Pois chiches', 'Épinards', 'Riz'],
  'saumon au four, quinoa et legumes': ['Saumon', 'Quinoa'],
  'soupe-repas boeuf et legumes': ['Bœuf haché maigre', 'Pâtes courtes'],
  'ragout de poulet et legumes': ['Poulet', 'Pommes de terre'],
  'sauce arachide allegee au poulet': ['Poulet', 'Pâte d’arachide', 'Plantains'],
  'chili au dindon et haricots rouges': ['Dindon haché maigre', 'Haricots rouges'],
  'saumon erable-moutarde au four': ['Saumon', 'Pommes de terre'],
  'filet de porc grille, quinoa et legumes rotis': ['Filet de porc', 'Quinoa'],
  'filet de porc grille, plantain vapeur et salade': ['Filet de porc', 'Plantains'],
  'porc au four sauce tomate + riz': ['Filet de porc', 'Tomates en dés (conserve)', 'Riz'],
  'porc au four sauce oignons + riz': ['Filet de porc', 'Oignons', 'Riz'],
  'koki et plantain mur bouilli': ['Haricots niébé (cornille)', 'Plantains'],
  'garba : tilapia grille, attieke et crudites': ['Tilapia', 'Attiéké (semoule de manioc)'],
  'saumon epice, riz et legumes sautes': ['Saumon', 'Riz'],
  'saumon roti au four, pommes de terre et legumes': ['Saumon', 'Pommes de terre'],
  'gesiers de poulet aux epinards, pomme de terre au four': ['Gésiers de poulet', 'Épinards'],
  'boeuf hache, patate douce rotie et sauce yogourt': ['Bœuf haché maigre', 'Patates douces'],
  'eru au boeuf et water fufu': ['Feuilles d’okok', 'Bœuf maigre', 'Water fufu (manioc fermenté)'],
  'eru au boeuf et fufu de tapioca': ['Feuilles d’okok', 'Bœuf maigre', 'Farine de tapioca'],
  'taro et sauce jaune au boeuf': ['Taro', 'Bœuf maigre'],
};
function mealOfWeek(w, code) {
  return (w && w.meals && w.meals[code]) || data.meals[code] || DEFAULT_MEALS[code] || {nom: code, ing: []};
}
function indispOf(m) {
  const l = INDISP[nrm(m?.nom || '')];
  if (l) return l;
  return (m?.ing || [])
    .map(parseIng)
    .filter((it) => it.cat === 'P' || it.cat === 'F')
    .map((it) => it.name);
}
// Un ingrédient (ou « A ou B », « A | B ») manque si toutes ses possibilités sont marquées « Pas cette semaine ».
function isUnavailable(name, set) {
  if (set.has(ingKey(name))) return true;
  const alts = String(name)
    .split(/\s+ou\s+|\s*\|\s*/)
    .map((x) => x.trim())
    .filter(Boolean);
  return alts.length > 1 && alts.every((a) => set.has(ingKey(a)));
}
function blockedBy(m, set) {
  return set.size ? indispOf(m).filter((n) => isUnavailable(n, set)) : [];
}
function unavailSet(w) {
  return new Set(Object.keys(w?.unavail || {}));
}
function socleOf(r) {
  return r?.socle || DEFAULT_MEALS[r?.code]?.socle || '';
}
function weekLocked(w, day, slot) {
  return slotLocked(dayDate(w.startDate, day), slot);
}
// Meilleur plat de remplacement (banque seulement), ou null.
function pickReplacement(code, m, slot, set, used, fam, rules, n = 1) {
  const moment = SLOT_MOMENT[slot],
    ex = profileExclusions(data.profile),
    k0 = kcalOf(code, m) || 0,
    s0 = socleOf({...m, code}),
    f0 = familyOfMeal(m),
    main = slot === 2 || slot === 4;
  const pool = recipeBank().filter(
    (r) =>
      r.moment === moment &&
      r.code !== code &&
      nrm(r.nom) !== nrm(m.nom) &&
      isCompatible(r, ex) &&
      !blockedBy(r, set).length &&
      // écart de calories limité à 50 % (les portions du jour se réajustent), sauf variante du même plat
      (!k0 || (s0 && socleOf(r) === s0) || Math.abs(r.kcal - k0) <= k0 * 0.5),
  );
  const meta0 = recipeMeta(code, m);
  const score = (r) => {
    const f = familyOfMeal(r),
      max = main && f ? rules[f]?.max : null,
      // le plat remplacé libère sa place dans sa famille
      over = typeof max === 'number' && (fam[f] || 0) - (f === f0 ? n : 0) + n > max;
    return [
      s0 && socleOf(r) === s0 ? 0 : 1, // 1. variante du même plat
      (r.ing || []).some((x) => isUnavailable(parseIng(x).name, set)) ? 1 : 0, // aucun ingrédient absent, même secondaire
      over ? 1 : 0, // ne pas dépasser un maximum de « Ma semaine type »
      main && f0 && f !== f0 ? 1 : 0, // même famille (poisson → poisson) : « Ma semaine type » tient
      r.cuisine === meta0.cuisine ? 0 : 1, // même cuisine : ndolé → autre plat camerounais plutôt qu'un curry
      used.has(r.code) ? 1 : 0, // pas déjà dans la semaine
      r.temps === meta0.temps ? 0 : 1, // même temps de préparation
      k0 ? Math.abs(r.kcal - k0) / k0 : 0, // calories proches
    ];
  };
  const cmp = (a, b) => {
    const x = score(a),
      y = score(b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
    return a.nom.localeCompare(b.nom, 'fr');
  };
  return pool.sort(cmp)[0] || null;
}
// Recalcule les adaptations de la semaine w pour l'ensemble « Pas cette semaine » actuel. Modifie w.swaps.
function adaptWeek(w) {
  const set = unavailSet(w);
  w.swaps = (w.swaps || []).filter((op) => !(op.auto && !weekLocked(w, op.day, op.slot)));
  const plan = effPlan(w),
    rules = semaineRules(),
    mealOf = (c) => mealOfWeek(w, c),
    before = weekFamilyCounts(plan, mealOf),
    fam = {...before},
    used = new Set(Object.values(plan).flat().filter(Boolean)),
    changes = [],
    kept = [],
    done = new Set();
  if (set.size)
    for (let d = 1; d <= 7; d++)
      for (let slot = 0; slot < 5; slot++) {
        const day = String(d),
          code = (plan[day] || [])[slot];
        if (!code || done.has(day + '-' + slot) || weekLocked(w, day, slot)) continue;
        const m = mealOf(code),
          miss = blockedBy(m, set);
        if (!miss.length) continue;
        // jours répétés (fiche #59) ou cuisinés pour 2 jours : adaptés ensemble
        const rop = typeof lastOpAt === 'function' ? lastOpAt(w, day, slot) : null,
          days = (rop?.rep ? repDays(w, rop.rep, slot) : pairedDays(plan, day, slot, code)).filter(
            (x) => !weekLocked(w, x, slot) && plan[x]?.[slot] === code,
          );
        if (!days.includes(day)) days.unshift(day);
        days.forEach((x) => done.add(x + '-' + slot));
        const r = pickReplacement(code, m, slot, set, used, fam, rules, days.length);
        if (!r) {
          kept.push({days, slot, nom: mealName(m), miss});
          continue;
        }
        ensureMeal(r.code);
        days.forEach((x) => {
          w.swaps.push({mode: 'repl', day: x, slot, code: r.code, auto: true, ...(rop?.rep ? {rep: rop.rep} : {})});
          plan[x][slot] = r.code;
        });
        used.add(r.code);
        if (slot === 2 || slot === 4) {
          const f1 = familyOfMeal(m),
            f2 = familyOfMeal(r);
          if (f1) fam[f1] = (fam[f1] || 0) - days.length;
          if (f2) fam[f2] = (fam[f2] || 0) + days.length;
        }
        changes.push({days, slot, from: mealName(m), to: mealName(r), miss});
      }
  if (w === data.current) data.plan = effPlan(data.current);
  // « Ma semaine type » : prévenir (sans bloquer) d'un minimum qui n'est plus atteint à cause de l'adaptation
  const after = weekFamilyCounts(plan, mealOf),
    warnings = FAMILIES.filter(
      ([k]) => rules[k].min && (after[k] || 0) < rules[k].min && (before[k] || 0) >= rules[k].min,
    ).map(([k, l]) => `${l} : ${after[k] || 0} cette semaine, ton minimum est ${rules[k].min}.`);
  return {changes, kept, warnings};
}
const SLOT_LABEL = ['petit-déjeuner', 'collation', 'dîner', 'collation', 'souper'];
function adaptSummary(name, res) {
  const when = (c) => `${c.days.map((d) => DAYS[d]).join(' et ')} ${SLOT_LABEL[c.slot]}`;
  const lines = [
    ...res.changes.map((c) => `• ${when(c)} : ${c.from} → ${c.to}`),
    ...res.kept.map(
      (c) => `• ${when(c)} : ${c.nom} gardé (aucun plat équivalent sans ${c.miss.join(', ').toLowerCase()})`,
    ),
    ...res.warnings.map((x) => '⚠️ ' + x),
  ];
  return lines.length ? `Sans ${name.toLowerCase()} cette semaine :\n${lines.join('\n')}` : '';
}
function shopWeek() {
  return viewObj() || data.current;
}
// Aperçu sur une copie, puis confirmation, puis application.
function markUnavailable(key, name) {
  const w = shopWeek();
  if (!w) return;
  const probe = clone(w);
  probe.unavail = {...(probe.unavail || {}), [key]: name};
  const keepPlan = data.plan,
    res = adaptWeek(probe);
  data.plan = keepPlan;
  const text = adaptSummary(name, res);
  if (text && !confirm(text + '\n\nAdapter le menu ?')) return;
  w.unavail = probe.unavail;
  adaptWeek(w);
  save();
  renderMenus();
  renderToday();
  toast(
    res.changes.length
      ? `Menu adapté : ${res.changes.length} plat${res.changes.length > 1 ? 's' : ''} changé${res.changes.length > 1 ? 's' : ''}.`
      : `${name} retiré des courses. Aucun plat ne change : fais sans.`,
  );
}
function markAvailableAgain(key) {
  const w = shopWeek();
  if (!w || !w.unavail) return;
  delete w.unavail[key];
  if (!Object.keys(w.unavail).length) delete w.unavail;
  adaptWeek(w);
  save();
  renderMenus();
  renderToday();
  toast('C’est noté : les plats d’origine reviennent.');
}
function isUnavailRow(key) {
  return !!shopWeek()?.unavail?.[key];
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-unavail]');
  if (a) {
    e.preventDefault();
    markUnavailable(a.dataset.unavail, a.dataset.unavailName);
    return;
  }
  const b = e.target.closest('[data-reavail]');
  if (b) {
    e.preventDefault();
    markAvailableAgain(b.dataset.reavail);
  }
});
/* ---------- Bandeau du vendredi (au dimanche) : préparer les courses de la semaine prochaine ---------- */
function shopBannerWeek() {
  const t = todayISO(),
    dow = dayIndex(t); // 1 = lundi … 7 = dimanche
  if (dow < 5) return null;
  const next = shiftDate(weekStartOf(t), 7),
    w = (data.weeks || []).find((x) => x.startDate === next);
  if (!w || data.meta?.shopBannerSeen === next) return null;
  return w;
}
function shopBanner() {
  const w = shopBannerWeek();
  return w
    ? `<div class="alert info banner">${ico('calendar')}<div class="banner-body">Prépare tes courses de la semaine prochaine : coche ce que tu as déjà, et touche « Pas cette semaine » pour ce que tu n’auras pas. Le menu s’adapte.<div class="row" style="gap:8px;margin-top:8px"><button type="button" data-shopgo="${esc(w.startDate)}">Ouvrir la liste</button><button type="button" data-shopgo-later="${esc(w.startDate)}">Plus tard</button></div></div></div>`
    : '';
}
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-shopgo]'),
    later = e.target.closest('[data-shopgo-later]');
  if (!go && !later) return;
  data.meta.shopBannerSeen = (go || later).dataset.shopgo || (go || later).dataset.shopgoLater;
  save();
  if (go) {
    viewWeek = go.dataset.shopgo;
    goto('menus');
    setMenuTab('shop');
  }
  renderToday();
});
