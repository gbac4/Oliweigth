'use strict';
/* OliWeight — Réglages › « D'où viennent nos chiffres » (3.25.0).
   Chaque valeur : ce qu'on fait, le chiffre, la source, et si c'est une publication ou un choix de l'app.
   Garder identique à docs/REFERENCES.md. Un choix de l'app est toujours annoncé comme tel. */
const SOURCES = [
  {
    t: 'Énergie que ton corps dépense dans une journée',
    v: 'Équations de 2023, selon le sexe, l’âge, la taille, le poids et l’activité.',
    n: 'Établies à partir de la dépense mesurée chez des personnes dans leur vie normale. C’est une moyenne : l’erreur est d’environ 190 kcal par jour chez les femmes et 270 chez les hommes. Tes pesées servent ensuite à corriger. Ces équations commencent à 19 ans ; à 18 ans, l’app utilise les mêmes.',
    ok: true,
    s: [
      ['National Academies (États-Unis et Canada), 2023', 'https://www.nationalacademies.org/read/26818/chapter/2'],
      [
        'Santé Canada, 2023',
        'https://www.canada.ca/fr/sante-canada/services/aliments-nutrition/saine-alimentation/apports-nutritionnels-reference/tableaux/equations-servant-estimer-besoin-energetique.html',
      ],
    ],
  },
  {
    t: 'Fabriquer le lait',
    v: '+540 kcal par jour de 0 à 6 mois, +380 à partir de 7 mois.',
    n: 'C’est l’énergie que demande le lait. À partir de 7 mois, le bébé mange aussi des aliments, donc il boit moins de lait.',
    ok: true,
    s: [['National Academies (États-Unis et Canada), 2023', 'https://www.nationalacademies.org/read/26818/chapter/7']],
  },
  {
    t: 'Allaitement mixte (ton lait et lait en poudre)',
    v: 'Surtout ton lait : 75 % du supplément. Moitié-moitié : 50 %. Surtout du lait en poudre : 25 %.',
    n: 'C’est la quantité de lait que tu produis qui compte, au sein ou au tire-lait. Dans une étude, les bébés nourris en partie au sein buvaient en moyenne les trois quarts du lait des bébés nourris seulement au sein. Les parts de 50 % et 25 % sont notre estimation.',
    ok: false,
    s: [['Haisma et collègues, 2003', 'https://www.nature.com/articles/1601735']],
  },
  {
    t: 'Perte de poids pendant l’allaitement',
    v: 'Au plus 0,5 kg (environ 1 lb) par semaine, soit environ 2 kg (4 lb) par mois.',
    n: 'Perdre plus vite est déconseillé après le premier mois. À ce rythme, les bébés d’une étude de 40 mères en surpoids ont grandi normalement.',
    ok: true,
    s: [
      ['Institute of Medicine, 1991', 'https://www.ncbi.nlm.nih.gov/books/NBK235589/'],
      ['Lovelady et collègues, 2000', 'https://www.nejm.org/doi/full/10.1056/NEJM200002173420701'],
    ],
  },
  {
    t: 'Poids visé minimum',
    v: 'Indice de masse corporelle (IMC) de 18,5.',
    n: 'En dessous, le risque pour la santé augmente. Ce repère n’est pas prévu pour la grossesse et l’allaitement : l’app s’en sert seulement comme limite à ne pas dépasser.',
    ok: true,
    s: [
      [
        'Santé Canada, 2003',
        'https://www.canada.ca/fr/sante-canada/services/aliments-nutrition/saine-alimentation/poids-sante/lignes-directrices-classification-poids-chez-adultes/nomogramme-indice-masse-corporelle.html',
      ],
    ],
  },
  {
    t: 'Après un accouchement',
    v: 'Aucune perte visée jusqu’à la fin du mois suivant.',
    n: 'Les études sur la perte de poids pendant l’allaitement commencent environ quatre semaines après l’accouchement. L’app ne demande pas le jour exact, donc elle attend un peu plus : c’est notre choix de prudence.',
    ok: false,
    s: [['Lovelady et collègues, 2000', 'https://www.nejm.org/doi/full/10.1056/NEJM200002173420701']],
  },
  {
    t: 'Diabète avec médicaments',
    v: 'Poids stable jusqu’à l’accord de ton médecin ou de ta diététiste.',
    n: 'Avec l’insuline et certains comprimés, sauter ou retarder un repas peut faire trop baisser le sucre dans le sang. La règle de l’app est un choix de prudence.',
    ok: false,
    s: [
      [
        'Diabète Québec, hypoglycémie',
        'https://santemonteregie.qc.ca/sites/default/files/2023/09/Diab%C3%A8te%20Qu%C3%A9bec_Hypoglyc%C3%A9mie.pdf',
      ],
    ],
  },
  {
    t: 'Maladie des reins',
    v: 'Poids stable jusqu’à l’accord de ton médecin ou de ta diététiste.',
    n: 'L’alimentation doit être adaptée à chaque personne par une diététiste. La règle de l’app est un choix de prudence.',
    ok: false,
    s: [
      [
        'NIDDK, États-Unis (en anglais)',
        'https://www.niddk.nih.gov/health-information/communication-programs/nkdep/identify-manage-patients/manage-ckd/slow-progression-reduce-complications',
      ],
    ],
  },
  {
    t: 'Calories des aliments',
    v: 'Fichier canadien sur les éléments nutritifs (Santé Canada) et table de la FAO pour l’Afrique de l’Ouest (2019).',
    n: 'Les calories d’un plat restent une estimation : elles changent avec l’huile, la cuisson et la portion.',
    ok: true,
    s: [],
  },
  {
    t: 'Budget qui monte par étapes',
    v: '150 kcal de plus par semaine au maximum.',
    n: 'Pour les personnes déjà inscrites avant la nouvelle formule : pas de grosses portions d’un coup. La montée s’arrête si le poids augmente.',
    ok: false,
    s: [],
  },
  {
    t: 'Minimum de calories par jour',
    v: '1 800 kcal pendant l’allaitement, 1 500 kcal sinon.',
    n: 'Limite de prudence. Il n’existe pas de seuil officiel unique.',
    ok: false,
    s: [],
  },
];
function renderSources() {
  const e = energyBreakdown();
  $('sourcesList').innerHTML =
    (e ? `<div class="alert info small"><b>Ton calcul.</b> ${esc(energyText())}</div>` : '') +
    SOURCES.map(
      (x) =>
        `<div class="src-item"><h3>${esc(x.t)}</h3><p><b>${esc(x.v)}</b></p><p class="small muted">${esc(x.n)}</p><p class="small"><span class="src-tag${x.ok ? ' ok' : ''}">${x.ok ? 'Source publiée' : 'Choix de l’app'}</span>${x.s.map(([l, u]) => ` <a href="${u}" target="_blank" rel="noopener noreferrer">${esc(l)}</a>`).join(' ·')}</p></div>`,
    ).join('') +
    '<p class="small muted">Ces organismes et ces auteurs n’ont pas évalué OliWeight. Les chiffres sont des moyennes : si tu as une maladie, si tu allaites ou si quelque chose t’inquiète, demande l’avis de ton médecin ou d’une diététiste.</p>';
}
