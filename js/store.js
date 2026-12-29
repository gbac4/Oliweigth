'use strict';
/* OliWeight — stockage local, reprise des anciennes versions, correctifs de données */
function fresh() {
  return {
    version: 2,
    settings: {
      startWeight: '',
      startDate: todayISO(),
      targetWeight: '',
      targetLoss: 0.5,
      waterGoal: 2500,
      stepsGoal: 5000,
      weighDay: 1,
      reminderTime: '20:00',
      cutoffTime: '21:00',
      kcalMax: 2300,
      menuLabel: 'Menus semaine 1',
    },
    meals: clone(DEFAULT_MEALS),
    plan: clone(DEFAULT_PLAN),
    logs: {},
    weights: [],
    shop: {},
    current: {
      startDate: weekStartOf(todayISO()),
      label: 'Menus semaine 1',
      rev: 0,
      basePlan: clone(DEFAULT_PLAN),
      swaps: [],
    },
    weeks: DEFAULT_CYCLE.weeks.map(cycleWeek),
    history: {},
    shopByWeek: {},
    meta: {lastBackup: null, migratedFrom: null},
  };
}
function cycleWeek(w) {
  return {
    startDate: w.startDate,
    label: String(w.label || ''),
    rev: num(w.rev, 1),
    meals: clone(w.meals || {}),
    basePlan: clone(w.plan || w.basePlan || {}),
    swaps: [],
  };
}

/* ---------- Reprise des anciennes données (v1 OliWeight ou ZEN) ---------- */
const STATUS_MAP = {
  ok: 'done',
  done: 'done',
  respecte: 'done',
  partiel: 'partial',
  partial: 'partial',
  remplace: 'replaced',
  replaced: 'replaced',
  saute: 'skipped',
  skipped: 'skipped',
};
function pick(o, keys) {
  for (const k of keys) if (o && o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k];
  return undefined;
}
function migrateLog(date, l, plan, waterInGlasses) {
  const out = {meals: {}, water: 0, steps: '', sleep: '', feedsDay: 0, feedsNight: 0, energy: 0, hunger: 0, note: ''};
  if (!l || typeof l !== 'object') return out;
  const codes = plan[String(dayIndex(date))] || [];
  const src = l.meals || l.repas || {};
  Object.entries(src).forEach(([k, v]) => {
    let i = /^\d$/.test(k) ? Number(k) : codes.indexOf(k);
    if (i < 0) {
      const slotKeys = ['P', 'C1', 'D', 'C2', 'S'];
      i = slotKeys.indexOf(k);
    }
    if (i < 0 || i > 4) return;
    const raw = typeof v === 'string' ? v : pick(v, ['status', 's', 'statut', 'state']);
    const st = STATUS_MAP[String(raw || '').toLowerCase()];
    if (!st) return;
    const reasons = (typeof v === 'object' && (v.reasons || v.raisons || v.r)) || [];
    const repl =
      typeof v === 'object' ? pick(v, ['replacement', 'replaced', 'repl', 'remplacement', 'text', 'txt']) : '';
    out.meals[i] = {
      status: st,
      reasons: Array.isArray(reasons) ? reasons.map(String) : [],
      replacement: repl ? String(repl) : '',
    };
  });
  let w = num(pick(l, ['water', 'eau', 'glasses', 'verres']));
  if (waterInGlasses || (w > 0 && w <= 40)) w = w * 250;
  out.water = w;
  out.steps = pick(l, ['steps', 'pas']) ?? '';
  out.sleep = pick(l, ['sleep', 'sommeil']) ?? '';
  out.feedsDay = num(pick(l, ['feedsDay', 'feedDay', 'feeds_day', 'teteesJour', 'tetees_jour', 'day']));
  out.feedsNight = num(pick(l, ['feedsNight', 'feedNight', 'feeds_night', 'teteesNuit', 'tetees_nuit', 'night']));
  if (!out.feedsDay && !out.feedsNight && l.feeds) {
    if (typeof l.feeds === 'object') {
      out.feedsDay = num(l.feeds.day ?? l.feeds.jour);
      out.feedsNight = num(l.feeds.night ?? l.feeds.nuit);
    } else out.feedsDay = num(l.feeds);
  }
  out.energy = num(pick(l, ['energy', 'energie']));
  out.hunger = num(pick(l, ['hunger', 'faim']));
  out.note = String(pick(l, ['note', 'notes']) ?? '');
  return out;
}
function migrateLegacy(x, from) {
  const d = fresh(),
    s = x.settings || {};
  d.settings.startWeight = pick(s, ['startWeight']) ?? d.settings.startWeight;
  d.settings.startDate = isDate(s.startDate) ? s.startDate : d.settings.startDate;
  d.settings.targetLoss = Math.min(0.5, num(pick(s, ['targetLoss', 'rate']), 0.5));
  const wg = num(s.waterGoal, 0);
  const glasses = wg > 0 && wg <= 40;
  d.settings.waterGoal = wg ? (glasses ? wg * 250 : wg) : d.settings.waterGoal;
  d.settings.stepsGoal = num(s.stepsGoal, d.settings.stepsGoal);
  d.settings.weighDay = num(s.weighDay, 1);
  d.settings.reminderTime = pick(s, ['reminderTime', 'reminder']) || '20:00';
  if (s.menuLabel) d.settings.menuLabel = String(s.menuLabel);
  const keepMenus = from !== 'zen.v1'; // ZEN avait des menus génériques : on garde ceux de la semaine 1
  if (keepMenus && x.meals && typeof x.meals === 'object')
    Object.entries(x.meals).forEach(([k, v]) => {
      if (!v || typeof v !== 'object') return;
      const base = d.meals[k] || {ing: []};
      d.meals[k] = {
        nom: String(v.nom || v.name || base.nom || k),
        details: String(v.details || base.details || ''),
        ing: Array.isArray(v.ing) ? v.ing : base.ing || [],
      };
    });
  if (keepMenus && x.plan && typeof x.plan === 'object')
    Object.entries(x.plan).forEach(([k, v]) => {
      if (/^[1-7]$/.test(k) && Array.isArray(v) && v.length === 5) d.plan[k] = v.map(String);
    });
  const logs = x.logs || {};
  Object.entries(logs).forEach(([date, l]) => {
    if (isDate(date))
      d.logs[date] =
        from === 'zen.v1'
          ? {...migrateLog(date, {}, d.plan, false), ...l, meals: l.meals || {}}
          : migrateLog(date, l, d.plan, glasses);
  });
  (Array.isArray(x.weights) ? x.weights : []).forEach((w) => {
    const date = pick(w, ['date', 'd']),
      kg = num(pick(w, ['kg', 'weight', 'poids']));
    if (isDate(date) && kg >= 20) d.weights.push({date, kg, waist: pick(w, ['waist', 'taille', 'tour']) || ''});
  });
  d.meta.migratedFrom = from;
  return d;
}
function normalize(x) {
  const f = fresh();
  return {
    ...f,
    ...x,
    version: 2,
    settings: {...f.settings, ...(x.settings || {})},
    meals: {...clone(DEFAULT_MEALS), ...(x.meals || {})},
    plan: {...clone(DEFAULT_PLAN), ...(x.plan || {})},
    logs: x.logs || {},
    weights: Array.isArray(x.weights) ? x.weights : [],
    shop: x.shop || {},
    upcoming: x.upcoming || null,
    current: x.current || null,
    weeks: Array.isArray(x.weeks) ? x.weeks : [],
    history: x.history || {},
    shopByWeek: x.shopByWeek || {},
    meta: {...f.meta, ...(x.meta || {})},
  };
}
const QTY_CODES = ['P2', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'S-A', 'S-B', 'S-C', 'S-D'];
const PATCHES = [
  {
    // utilisatrice déjà en place : profil partiel à compléter (elle allaite)
    id: 'profil-1',
    run: (d) => {
      if (!d.profile && (Object.keys(d.logs || {}).length || (d.weights || []).length))
        d.profile = {allaitement: true, done: false};
    },
  },
  {
    // fiche #21 : l'allaitement n'est plus supposé ; on garde la situation de l'utilisatrice d'origine
    id: 'sexe-allaitement-1',
    run: (d) => {
      const p = d.profile,
        feeds = Object.values(d.logs || {}).some((l) => num(l.feedsDay) + num(l.feedsNight) > 0);
      if (!p || p.sexe) return;
      if (p.allaitement === true || (p.allaitement !== false && feeds))
        Object.assign(p, {
          sexe: 'F',
          allaitement: true,
          bebeAge: p.bebeAge || '0-6',
          allaitementType: p.allaitementType || 'exclusif',
        });
    },
  },
  {
    id: 'v23-options',
    run: (d) => {
      Object.entries(NEW_MEALS).forEach(([k, v]) => {
        d.meals[k] = clone(v);
      });
      mergeWeeks(d, DEFAULT_CYCLE.weeks);
    },
  },
  {
    id: 'cycle-1',
    run: (d) => {
      if (!d.current || !d.current.basePlan) {
        d.current = {
          startDate: '2026-11-09',
          label: d.settings.menuLabel || 'Menus semaine 1',
          rev: 0,
          basePlan: clone(d.plan),
          swaps: [],
        };
      }
      d.weeks = d.weeks || [];
      d.history = d.history || {};
      d.shopByWeek = d.shopByWeek || {};
      mergeWeeks(d, DEFAULT_CYCLE.weeks);
      if (d.upcoming) {
        mergeWeeks(d, [{...d.upcoming, rev: 1}]);
        d.upcoming = null;
      }
    },
  },
  {
    id: 'c2-21h',
    run: (d) => {
      if (d.meals.C2) d.meals.C2.details = DEFAULT_MEALS.C2.details;
      if (!d.settings.cutoffTime) d.settings.cutoffTime = '21:00';
    },
  },
  {
    id: 'quantites-1',
    run: (d) => {
      QTY_CODES.forEach((k) => {
        d.meals[k] = clone(DEFAULT_MEALS[k]);
      });
    },
  },
  {
    id: 'cible-40',
    run: (d) => {
      const sw = num(d.settings.startWeight);
      if (!d.meta.targetSet && sw >= 60) {
        d.settings.targetWeight = Math.round((sw - 40) * 10) / 10;
        d.meta.targetSet = true;
      }
    },
  },
  {
    // 3.25.0 : le supplément d'allaitement change ; js/montee.js part alors de l'ancien budget
    id: 'lait-2023',
    run: (d) => {
      if (d.profile?.allaitement === true && d.profile.done) d.meta.laitVieux = true;
    },
  },
  {
    // 3.30.0 : formule de 2023, par étapes pour les profils en place (js/montee.js, au premier affichage)
    id: 'formule-2023',
    run: (d) => {
      if (d.profile?.done) d.meta.formule = 'a-faire';
    },
  },
  {
    // 3.29.0 : le lait tiré compte comme le lait au sein, faire vérifier les réponses « mixte » (js/sante.js)
    id: 'lait-tire',
    run: (d) => {
      if (
        d.profile?.done &&
        d.profile.allaitement === true &&
        ['partiel', 'moitie', 'biberon'].includes(d.profile.allaitementType)
      )
        d.meta.tireLait = true;
    },
  },
  {
    id: 'legacy-weights',
    run: (d) => {
      LEGACY_KEYS.forEach((k) => {
        try {
          const x = JSON.parse(localStorage.getItem(k) || 'null');
          (x?.weights || []).forEach((w) => {
            const date = pick(w, ['date', 'd']),
              kg = num(pick(w, ['kg', 'weight', 'poids']));
            if (isDate(date) && kg >= 20 && !d.weights.some((v) => v.date === date))
              d.weights.push({date, kg, waist: pick(w, ['waist', 'taille', 'tour']) || ''});
          });
        } catch (e) {}
      });
    },
  },
  {
    id: 'chia-c3',
    run: (d) => {
      ['2', '4', '6'].forEach((k) => {
        if (d.plan[k] && d.plan[k][3] === 'C2') d.plan[k][3] = 'C3';
      });
      if (!d.meals.C3) d.meals.C3 = clone(DEFAULT_MEALS.C3);
    },
  },
  {
    // Banque, lot 1 : nouveaux plats visibles par toutes ; S-C remplacé par la version mesurée de la carte,
    // seulement si la personne ne l'a pas modifié.
    id: 'banque-lot1',
    run: (d) => {
      d.meals = d.meals || {};
      ['P13', 'C13', 'C14', 'C15', 'C16', 'C17', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7'].forEach((k) => {
        if (!d.meals[k] && DEFAULT_MEALS[k]) d.meals[k] = clone(DEFAULT_MEALS[k]);
      });
      const sc = d.meals['S-C'];
      if (DEFAULT_MEALS['S-C'] && (!sc || String(sc.details || '').startsWith('Gombo et épinards')))
        d.meals['S-C'] = clone(DEFAULT_MEALS['S-C']);
    },
  },
  {
    // Whey + fruit : « 1 dose » sans poids induisait en erreur (doses de 22 à 44 g selon les marques).
    // Remplace le texte d'origine partout où il est resté tel quel (banque, semaine en cours, semaines prévues).
    id: 'whey-grammes',
    run: (d) => {
      const OLD = '1 dose de whey dans de l’eau ou du lait 1 % + 1 fruit.';
      const fix = (m) => {
        if (m && String(m.details || '').startsWith(OLD)) {
          m.details = DEFAULT_MEALS.C2.details;
          m.ing = clone(DEFAULT_MEALS.C2.ing);
        }
      };
      const all = (meals) => Object.values(meals || {}).forEach(fix);
      all(d.meals);
      all(d.current?.meals);
      (d.weeks || []).forEach((w) => all(w.meals));
    },
  },
  {
    // « Poulet grillé, gombo sauté + pommes de terre » : association irréaliste (le gombo se mange en sauce,
    // avec viande ou crevettes et couscous de maïs). Remplacé là où le texte d'origine est resté tel quel.
    id: 'gombo-sauce',
    run: (d) => {
      const fix = (meals) =>
        Object.entries(meals || {}).forEach(([k, m]) => {
          if (!m || m.nom !== 'Poulet grillé, gombo sauté' || !String(m.details || '').includes('gombo sauté')) return;
          const ref = k === 'D4C' ? DEFAULT_CYCLE.weeks.map((w) => w.meals?.D4C).find(Boolean) : DEFAULT_MEALS.D1;
          if (ref) meals[k] = clone(ref);
        });
      fix(d.meals);
      fix(d.current?.meals);
      (d.weeks || []).forEach((w) => fix(w.meals));
    },
  },
  {
    // Décembre 2026 : semaines à venir refaites une fois pour intégrer les nouvelles recettes (lot 1, gombo en sauce).
    // Le travail se fait au démarrage (applyDueWeeks), une fois le profil chargé. Semaine en cours inchangée.
    id: 'menus-refaits-2026-12',
    run: (d) => {
      d.meta.regenPending = true;
    },
  },
  {
    // Banque, porc : 4 plats au filet de porc maigre, visibles par toutes (exclus si « porc » est dans le profil).
    id: 'banque-porc',
    run: (d) => {
      d.meals = d.meals || {};
      ['B8', 'B9', 'B10', 'B11'].forEach((k) => {
        if (!d.meals[k] && DEFAULT_MEALS[k]) d.meals[k] = clone(DEFAULT_MEALS[k]);
      });
    },
  },
  {
    // Banque, lot 2 : 14 recettes des fiches de la testeuse 1 (les photos viennent de data/plats/, rien à copier).
    id: 'banque-lot2',
    run: (d) => {
      d.meals = d.meals || {};
      LOT2.forEach((k) => {
        if (!d.meals[k] && DEFAULT_MEALS[k]) d.meals[k] = clone(DEFAULT_MEALS[k]);
      });
    },
  },
  {
    // Banque, lot 3 : eru (2 versions) et taro sauce jaune
    id: 'banque-lot3',
    run: (d) => {
      d.meals = d.meals || {};
      LOT3.forEach((k) => {
        if (!d.meals[k] && DEFAULT_MEALS[k]) d.meals[k] = clone(DEFAULT_MEALS[k]);
      });
    },
  },
];
function applyPatches(d) {
  d.meta.patches = d.meta.patches || [];
  let changed = false;
  PATCHES.forEach((p) => {
    if (!d.meta.patches.includes(p.id)) {
      // Une mise à jour ratée ne doit jamais empêcher l'app de démarrer : on la note et on réessaie au prochain lancement.
      try {
        p.run(d);
        d.meta.patches.push(p.id);
        changed = true;
      } catch (err) {
        if (typeof diagLog === 'function') diagLog('patch ' + p.id + ' : ' + ((err && err.message) || err));
      }
    }
  });
  return changed;
}
/* ---------- Surnoms des plats (v3.20) ----------
   La personne renomme un plat pour l'affichage (« Pâté chinois » → « Hachis parmentier ») : le surnom vaut partout
   et pour toujours (nouvelles semaines, menus reçus), mais le nom d'origine reste la clé de tout le reste
   (indispensables, plats à assembler, cuissons longues, photos, familles de « Ma semaine type »). */
const SURNOM_MAX = 60;
// data.surnoms : { clé du nom d'origine : {s: surnom, o: nom d'origine tel qu'écrit} }
function surnomOf(nom) {
  const k = nrm(nom);
  return (k && data?.surnoms?.[k]?.s) || '';
}
function mealName(m) {
  return m ? surnomOf(m.nom) || m.nom || '' : '';
}
function setSurnom(nom, value) {
  const k = nrm(nom),
    v = String(value || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, SURNOM_MAX);
  if (!k) return false;
  data.surnoms = data.surnoms || {};
  if (!v || nrm(v) === k) delete data.surnoms[k];
  else data.surnoms[k] = {s: v, o: String(nom).trim()};
  if (!Object.keys(data.surnoms).length) delete data.surnoms;
  return true;
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
    for (const k of LEGACY_KEYS) {
      const r = localStorage.getItem(k);
      if (r) {
        const m = migrateLegacy(JSON.parse(r), k);
        localStorage.setItem(KEY, JSON.stringify(m));
        return m;
      }
    }
    // l’ancienne clé n’est jamais effacée : elle reste comme filet de sécurité
  } catch (e) {
    console.warn('Lecture du stockage impossible', e);
  }
  const f = fresh();
  f.meta.patches = PATCHES.map((p) => p.id);
  return f; // nouveau téléphone : menus déjà à jour
}
// état global (initialisé dans app.js)
let data = null,
  selectedDate = null,
  memoryOnly = false;
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    memoryOnly = false;
    if (typeof markDirty === 'function') markDirty();
    return true;
  } catch (e) {
    memoryOnly = true;
    toast('Stockage indisponible. Sauvegarde tes données.');
    return false;
  }
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
function logFor(s) {
  if (!data.logs[s])
    data.logs[s] = {
      meals: {},
      water: 0,
      steps: '',
      sleep: '',
      feedsDay: 0,
      feedsNight: 0,
      energy: 0,
      hunger: 0,
      note: '',
    };
  const l = data.logs[s];
  l.meals = l.meals || {};
  return l;
}
