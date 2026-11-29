'use strict';
/* OliWeight — base d'aliments officielle (fiche #48).
   data/aliments.json est construit par tools/foods/build_foods.py à partir du Fichier canadien sur les éléments
   nutritifs (Santé Canada) et de la table FAO d'Afrique de l'Ouest 2019. Valeurs pour 100 g de partie comestible.
   Le fichier (≈ 250 Ko compressé) n'est chargé qu'à la première recherche, puis gardé hors ligne par le service worker. */
let FOOD_DB = null;
let foodDbLoading = null;
function loadFoods() {
  if (FOOD_DB) return Promise.resolve(FOOD_DB);
  if (!foodDbLoading)
    foodDbLoading = fetch('./data/aliments.json')
      .then((r) => {
        if (!r.ok) throw new Error('Base d’aliments introuvable (' + r.status + ')');
        return r.json();
      })
      .then((raw) => {
        const cols = raw.meta.colonnes,
          foods = raw.foods.map((row) => {
            const f = Object.fromEntries(cols.map((c, i) => [c, row[i]]));
            f.key = nrm(f.n);
            return f;
          });
        FOOD_DB = {meta: raw.meta, foods, byId: new Map(foods.map((f) => [f.id, f])), measures: raw.measures || {}};
        FOOD_DB.synonymes = Object.fromEntries(
          Object.entries(raw.synonymes || {}).map(([k, v]) => [nrm(k), v.map(nrm)]),
        );
        return FOOD_DB;
      })
      .catch((e) => {
        foodDbLoading = null; // une nouvelle tentative reste possible (réseau revenu)
        throw e;
      });
  return foodDbLoading;
}
/* Recherche : tous les mots doivent apparaître dans le nom (ou un synonyme courant : « macabo » → « chou caraïbe »).
   Classement (un aliment simple avant un plat qui le contient) :
   +100 si un mot ouvre le nom, +60 s'il ouvre un segment (« Grains céréaliers, riz blanc… »), +40 s'il est un mot
   entier (« grillé » plutôt que « griller ») ; −150 pour un plat composé ou une recette ; puis noms courts. */
const DISH_GROUPS = /mets compos|prets-a-manger|aliments prets|fast/;
// Cas particuliers rarement voulus quand on tape un mot général (abats, lait maternel…), sauf s'ils sont demandés
const SPECIAL_WORDS = [
  'rate',
  'coeur',
  'foie',
  'rognon',
  'langue',
  'tripe',
  'cervelle',
  'abats',
  'gesier',
  'poumon',
  'thymus',
  'pancreas',
  'gras',
  'maternel',
  'de poule',
  'suif',
  'moelle',
];
const SPECIAL_ANY = ['fraise', 'chocolat', 'vanille', 'sucre', 'restaurant', ' avec '];
function foodScore(f, words) {
  const segs = f.key.split(',').map((x) => x.trim());
  let s = 0;
  for (const w of words) {
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (segs[0].startsWith(w)) s += 100;
    else if (segs.some((g) => g.startsWith(w))) s += 60;
    if (new RegExp('(^|[^a-z0-9])' + esc + '($|[^a-z0-9])').test(f.key)) s += 40;
  }
  if (words.join(' ') === segs[0]) s += 80; // « Lait, liquide… » pour « lait »
  if (SPECIAL_WORDS.some((x) => segs.slice(0, 2).join(' ').includes(x) && !words.join(' ').includes(x))) s -= 80;
  if (/ (a la|au|aux|avec) /.test(' ' + segs[0] + ' ')) s -= 30; // préparation (« œuf à la bénédictine »)
  if (SPECIAL_ANY.some((x) => f.key.includes(x) && !words.join(' ').includes(x))) s -= 40; // aromatisé, restaurant…
  const dish =
    DISH_GROUPS.test(nrm(f.g || '')) ||
    /\*\s*:|\(burkina|\(mali|\(ghana|\(nigeria|\(senegal|\(niger|\(benin|\(gambie|\(guinee/.test(f.key);
  if (dish) s -= 150;
  return s - (segs.length - 1) * 6 - f.key.length / 10;
}
function searchFoods(q, max = 20) {
  if (!FOOD_DB) return [];
  const query = nrm(q).trim();
  if (query.length < 2) return [];
  const alts = [query.split(/\s+/)];
  for (const [k, v] of Object.entries(FOOD_DB.synonymes))
    if (query.includes(k)) v.forEach((t) => alts.push(query.replace(k, t).split(/\s+/)));
  const scored = [];
  for (const f of FOOD_DB.foods) {
    let best = null;
    for (const words of alts) {
      if (!words.every((w) => f.key.includes(w))) continue;
      const sc = foodScore(f, words);
      if (best === null || sc > best) best = sc;
    }
    if (best !== null) scored.push([best, f]);
  }
  return scored
    .sort((x, y) => y[0] - x[0])
    .slice(0, max)
    .map((x) => x[1]);
}
// Valeurs pour une quantité en grammes (arrondies : kcal à l'unité, le reste au dixième)
function foodNutrients(id, grams) {
  const f = FOOD_DB?.byId.get(id);
  if (!f) return null;
  const m = (v) => (v === null || v === undefined ? null : (v * grams) / 100);
  const r1 = (v) => (v === null ? null : Math.round(v * 10) / 10);
  return {
    kcal: Math.round(m(f.k) || 0),
    prot: r1(m(f.p)),
    lip: r1(m(f.f)),
    gluc: r1(m(f.c)),
    fib: r1(m(f.fi)),
    fer: r1(m(f.fe)),
  };
}
// Mesures maison connues (« 250 ml » → 196 g pour le riz cuit) ; 250 ml s'affiche « 1 tasse »
function foodMeasures(id) {
  return (FOOD_DB?.measures[id] || []).map(([label, g]) => ({label: measureLabel(label), g}));
}
function measureLabel(label) {
  return String(label)
    .replace(/^250 ml\b/, '1 tasse (250 ml)')
    .replace(/^125 ml\b/, '½ tasse (125 ml)')
    .replace(/^60 ml\b/, '¼ de tasse (60 ml)')
    .replace(/^15 ml\b/, '1 c. à soupe (15 ml)')
    .replace(/^5 ml\b/, '1 c. à thé (5 ml)');
}
function foodSourceLabel(f) {
  if (f.id.startsWith('lit:'))
    return FOOD_DB?.meta.sources.litterature?.[f.id]?.source.split(' : ')[0] || 'Littérature';
  return f.id.startsWith('fao:') ? 'FAO, Afrique de l’Ouest 2019' : 'Santé Canada (FCÉN)';
}
