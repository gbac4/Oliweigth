'use strict';
/* OliWeight — constantes, repas de base, calories, options */
var SYNC_KEY = 'oliweight.sync',
  DATA_PATH = 'data/oliweight.json',
  MENU_PATH = 'menus/cycle.json',
  syncTimer = null,
  syncBusy = false,
  BLOCS = {1: [1, 2], 3: [3, 4], 5: [5, 6]};
const APP_VERSION = '3.29.1';
const KEY = 'oliweight.v2';
const LEGACY_KEYS = ['oliweight.v1', 'zen.v1'];
const REASONS = [
  'Portion plus grosse',
  'Plus d’huile',
  'Plus de sucre',
  'Ingrédient remplacé',
  'Pas eu le temps',
  'Très faim',
  'Pas faim',
  'Fatigue',
  'Autre',
];
const SLOTS = ['Petit-déjeuner · 9 h', 'Collation · 11 h', 'Dîner · 13 h', 'Collation · 15 h 30', 'Souper · 17 h'];
const SLOT_SHORT = ['Petit-déj.', 'Collation 11 h', 'Dîner', 'Collation 15 h 30', 'Souper'];
const STATUS_LABEL = {done: 'Respecté', partial: 'Partiel', replaced: 'Remplacé', skipped: 'Sauté'};
const CATS = {
  L: 'Fruits et légumes',
  P: 'Viandes et poissons',
  O: 'Œufs et produits laitiers',
  F: 'Féculents',
  E: 'Épicerie',
};
const SALADE = [
  'L:Laitue',
  'L:Chou rouge',
  'L:Tomates',
  'L:Concombre',
  'L:Carottes',
  'L:Oignons',
  'L:Ail',
  'E:Vinaigre',
  'E:Huile végétale',
];
// Menus semaine 1 (mêmes codes que la version 1)
const NEW_MEALS = {
  // Fiche #36 : banque élargie (petits-déjeuners et collations) pour varier la rotation
  P7: {
    nom: 'Gruau d’avoine aux pommes et amandes',
    details:
      '½ tasse de flocons d’avoine (40 g) cuits dans 1 tasse de lait 1 % (250 ml) + ½ pomme en dés + cannelle.\nDessus : 10 amandes concassées + 1 c. à thé de graines de chia.',
    ing: ['F:Flocons d’avoine', 'O:Lait 1 %', 'L:Pommes', 'E:Amandes', 'E:Graines de chia'],
    kcal: 395,
  },
  P8: {
    nom: 'Bouillie de maïs au lait et arachide',
    details:
      '¼ de tasse de farine de maïs (30 g) cuite dans 1 tasse de lait 1 % (250 ml) + 1 c. à soupe de beurre d’arachide (16 g) + 1 c. à thé de sucre au maximum.\nAvec 1 petite banane.',
    ing: ['F:Farine de maïs', 'O:Lait 1 %', 'E:Beurre d’arachide', 'L:Bananes'],
    kcal: 415,
  },
  P9: {
    nom: 'Tartines avocat-œuf',
    details:
      '2 tranches de pain complet + ¼ d’avocat écrasé + 1 œuf (poché ou dur) + tranches de tomate, sel, poivre.\nAvec 1 tasse de lait 1 % (250 ml) ou un café au lait.',
    ing: ['F:Pain complet', 'L:Avocats', 'O:Œufs', 'L:Tomates', 'O:Lait 1 %'],
    kcal: 405,
  },
  P10: {
    nom: 'Plantain bouilli, œufs à la tomate',
    details:
      '½ plantain mûr bouilli (90 g) + 2 œufs brouillés dans une sauce tomate-oignon (1 c. à thé d’huile) + ¼ d’avocat.\nAvec 1 orange.',
    ing: ['F:Plantains', 'O:Œufs', 'L:Tomates', 'L:Oignons', 'E:Huile végétale', 'L:Avocats', 'L:Oranges'],
    kcal: 430,
  },
  P11: {
    nom: 'Bol yaourt grec, avoine et petits fruits',
    details:
      '¾ de tasse de yaourt grec nature 0 % (175 g) + ¼ de tasse de flocons d’avoine grillés à sec (20 g) + ½ tasse de petits fruits + 1 c. à thé de miel.\nAvec 1 œuf dur.',
    ing: ['O:Yaourt grec nature', 'F:Flocons d’avoine', 'L:Petits fruits surgelés', 'E:Miel', 'O:Œufs'],
    kcal: 400,
  },
  P12: {
    nom: 'Haricots à la tomate sur pain complet',
    details:
      '¾ de tasse de haricots rouges cuits (130 g) mijotés avec tomate, oignon et épices (1 c. à thé d’huile) sur 1 tranche de pain complet grillée.\nAvec 1 œuf et des crudités.',
    ing: ['F:Haricots rouges', 'L:Tomates', 'L:Oignons', 'E:Huile végétale', 'F:Pain complet', 'O:Œufs'],
    kcal: 405,
  },
  C6: {
    nom: 'Pomme + beurre d’arachide',
    details: '1 pomme moyenne en quartiers + 1 c. à soupe de beurre d’arachide naturel (16 g).',
    ing: ['L:Pommes', 'E:Beurre d’arachide'],
    kcal: 190,
  },
  C7: {
    nom: 'Arachides grillées',
    details: '1 petite poignée d’arachides grillées non salées (30 g, environ 30 arachides) + un grand verre d’eau.',
    ing: ['E:Arachides grillées'],
    kcal: 170,
  },
  C8: {
    nom: 'Yaourt grec et petits fruits',
    details: '¾ de tasse de yaourt grec nature 0 % (175 g) + ½ tasse de petits fruits + 1 c. à thé de miel au maximum.',
    ing: ['O:Yaourt grec nature', 'L:Petits fruits surgelés', 'E:Miel'],
    kcal: 160,
  },
  C9: {
    nom: 'Œuf dur + fruit',
    details: '1 œuf dur + 1 fruit entier (pomme, orange, poire…).',
    ing: ['O:Œufs', 'L:Fruits'],
    kcal: 150,
  },
  C10: {
    nom: 'Houmous et crudités',
    details: '3 c. à soupe de houmous (45 g) + bâtonnets de carotte et de concombre + 2 biscottes complètes.',
    ing: ['E:Houmous', 'L:Carottes', 'L:Concombre', 'F:Biscottes complètes'],
    kcal: 175,
  },
  C11: {
    nom: 'Lait + banane',
    details: '1 tasse de lait 1 % (250 ml) + 1 petite banane.',
    ing: ['O:Lait 1 %', 'L:Bananes'],
    kcal: 195,
  },
  C12: {
    nom: 'Fromage et craquelins',
    details: '30 g de fromage (2 dés) + 4 craquelins de grains entiers + quelques tomates cerises.',
    ing: ['O:Fromage', 'F:Craquelins de grains entiers', 'L:Tomates'],
    kcal: 190,
  },
  P6: {
    nom: 'Crêpes protéinées Flourish',
    details:
      '⅔ de tasse de mélange Flourish chocolat (75 g, 1 portion) + eau selon l’emballage → 3 ou 4 crêpes, poêle antiadhésive sans beurre (ou 1 c. à thé d’huile).\nGarniture : ½ banane en rondelles + ½ tasse de petits fruits. Pas de sirop ; 1 c. à thé de sirop d’érable au maximum si elle en veut.\nVérifier les calories sur le sac : la recette a changé selon les lots.',
    ing: ['E:Mélange à crêpes protéiné Flourish', 'L:Bananes', 'L:Petits fruits surgelés'],
    kcal: 365,
  },
  C5: {
    nom: 'Mini-crêpes protéinées Flourish',
    details:
      '⅓ de tasse de mélange Flourish chocolat (38 g, une demi-portion) + eau selon l’emballage → 2 petites crêpes, poêle antiadhésive sans beurre.\nAvec ½ tasse de petits fruits. Pas de sirop.',
    ing: ['E:Mélange à crêpes protéiné Flourish', 'L:Petits fruits surgelés'],
    kcal: 175,
  },
  DCR: {
    nom: 'Épinards sautés aux crevettes',
    details:
      '200 g de crevettes crues décortiquées (environ 160 g une fois cuites, bien cuites jusqu’à ce qu’elles soient roses) + 3 tasses d’épinards frais (90 g) + ½ oignon, 2 gousses d’ail, 1 tomate + 1 c. à soupe d’huile.\nAvec ¾ de plantain bouilli (135 g) ou 1 gros taro (180 g cuit).\nRapide : 15 minutes. Peut se préparer pour 2 jours.',
    ing: [
      'P:Crevettes crues décortiquées',
      'L:Épinards',
      'L:Oignons',
      'L:Ail',
      'L:Tomates',
      'E:Huile végétale',
      'F:Plantains',
    ],
    kcal: 490,
  },
  C1: {
    nom: 'Fruit + amandes',
    details: '1 fruit entier (pas de jus) + 15 g d’amandes nature (environ 12).',
    ing: ['L:Fruits', 'E:Amandes nature'],
    kcal: 170,
  },
  P3: {
    nom: 'Yaourt grec, fruit, œuf',
    details:
      '¾ de tasse de yaourt grec nature (175 g) + 1 fruit + 1 c. à soupe de noix hachées (10 g) + 1 œuf + 1 tranche de pain complet.',
    ing: ['O:Yaourt grec nature', 'L:Fruits', 'O:Œufs', 'F:Pain complet'],
    kcal: 445,
  },
  P4: {
    nom: 'Gruau aux petits fruits',
    details:
      '½ tasse de flocons d’avoine (40 g) cuits dans 1 tasse de lait 1 % (250 ml) + ½ tasse de petits fruits frais ou surgelés + 1 c. à soupe de graines de chia ou de noix hachées (10 g) + cannelle.\nAvec 1 œuf dur à côté. Pas de sucre ajouté : les fruits suffisent.',
    ing: ['F:Flocons d’avoine', 'O:Lait 1 %', 'L:Petits fruits surgelés', 'E:Graines de chia', 'O:Œufs', 'E:Cannelle'],
    kcal: 450,
  },
  P5: {
    nom: 'Omelette aux légumes',
    details:
      'Omelette de 2 œufs avec épinards, poivron, oignon et tomate (1 c. à thé d’huile) + ¼ d’avocat + 1 tranche de pain complet + 1 fruit.',
    ing: ['O:Œufs', 'L:Épinards', 'L:Poivrons', 'L:Oignons', 'L:Tomates', 'F:Pain complet', 'L:Fruits'],
    kcal: 430,
  },
};
const DEFAULT_MEALS = {
  P1: {
    nom: 'Salade + sardines + œuf',
    details:
      'Salade (laitue, chou rouge, tomate, concombre, carotte, oignon, ail, épices) + vinaigrette 1 c. à soupe d’huile + vinaigre.\n1 boîte de sardines égouttées + 1 œuf + 1 tranche de pain complet.\nMayo : 1 c. à thé maximum.',
    ing: [...SALADE, 'P:Sardines en boîte', 'O:Œufs', 'F:Pain complet'],
  },
  P2: {
    nom: 'Salade + œufs, avocat, fromage',
    details:
      'Salade composée (laitue, chou rouge, tomate, concombre, carotte, oignon, ail, épices), environ 2 tasses + vinaigrette 1 c. à soupe d’huile + vinaigre.\n2 œufs + ¼ d’avocat + 30 g de fromage + 1 tranche de pain complet.\nDimanche : 1 petite pomme de terre au four (100 g, taille d’un œuf) au lieu du pain.',
    ing: [...SALADE, 'O:Œufs', 'L:Avocats', 'O:Fromage', 'F:Pain complet', 'F:Pommes de terre'],
  },
  P3: {
    nom: 'Yaourt grec, fruit, œuf',
    details: '¾ de tasse de yaourt grec nature + 1 fruit + 1 œuf + 1 tranche de pain complet.',
    ing: ['O:Yaourt grec nature', 'L:Fruits', 'O:Œufs', 'F:Pain complet'],
  },
  C1: {nom: 'Fruit entier', details: '1 fruit entier (pas de jus).', ing: ['L:Fruits']},
  C2: {
    nom: 'Whey + fruit',
    details:
      '1 mesure de whey de 30 g (environ 120 kcal : vérifier sur l’étiquette) dans 250 ml d’eau + 1 fruit moyen.\nDans du lait 1 % au lieu de l’eau : +105 kcal, à noter en extra.\nLe soir, seulement si faim et avant 21 h : un verre de lait ou un yaourt nature.',
    ing: ['E:Whey (sans caféine)', 'L:Fruits'],
  },
  C3: {
    nom: 'Pouding de chia au yaourt',
    details:
      '1 c. à soupe rase de graines de chia (12 g) + ½ tasse de lait 1 % (125 ml) + ⅓ de tasse de yaourt grec nature 0 % ou 2 % (80 g) + 1 c. à thé de miel (7 g).\nMélanger le chia et le lait, laisser gonfler au frigo au moins 2 h (idéalement la veille), puis ajouter le yaourt et le miel.\nEnviron 200 kcal, 14 g de protéines et 5 g de fibres. Boire un verre d’eau avec.',
    ing: ['E:Graines de chia', 'O:Yaourt grec nature', 'O:Lait 1 %', 'E:Miel'],
  },
  D1: {
    nom: 'Sauce gombo aux crevettes + couscous de maïs',
    socle: 'gombo',
    details:
      '150 g de crevettes crues décortiquées + 150 g de gombo frais haché + 50 g de tomate + 40 g d’oignon, céleri et poireau + 10 g d’écrevisses séchées, 1 c. à thé d’huile (5 g).\nAvec 120 g de couscous de maïs cuit.',
    ing: [
      'P:Crevettes',
      'L:Gombo',
      'L:Tomates',
      'L:Oignons',
      'L:Céleri',
      'L:Poireaux',
      'P:Écrevisses séchées',
      'E:Huile végétale',
      'F:Farine de maïs',
    ],
    kcal: 499,
  },
  D2: {
    nom: 'Haricots aux légumes',
    details:
      '¾ de tasse de haricots cuits (130 g) préparés avec tomate, oignon et carotte + salade de crudités.\nLes haricots comptent à la fois comme protéine et comme féculent : pas de riz ni de pain en plus.\nAvec des haricots secs : ⅓ de tasse (60 g) par portion avant cuisson.',
    ing: ['F:Haricots', 'L:Tomates', 'L:Oignons', 'L:Carottes'],
  },
  D3: {
    nom: 'Bol méditerranéen',
    details: 'Poulet (environ 100 g) + ½ tasse de pois chiches cuits (80 g) + crudités + 1 c. à soupe d’huile d’olive.',
    ing: ['P:Poulet', 'F:Pois chiches', 'L:Concombre', 'L:Tomates', 'E:Huile d’olive'],
  },
  D4: {
    nom: 'Maquereau ou sardines grillés',
    details: 'Poisson grillé (environ 120 g) + épinards sautés + 1 taro moyen (environ 120 g cuit, taille d’un poing).',
    ing: ['P:Maquereau ou sardines fraîches', 'L:Épinards', 'F:Taro'],
  },
  D5: {
    nom: 'Sauté asiatique poulet-légumes',
    details: 'Poulet et légumes sautés + ¾ de tasse de spaghetti ou de nouilles cuits (105 g).',
    ing: ['P:Poulet', 'L:Poivrons', 'L:Brocoli', 'F:Spaghetti ou nouilles'],
  },
  D6: {
    nom: 'Curry de lentilles',
    details:
      'Curry de lentilles aux légumes : ¾ de tasse de lentilles cuites (150 g) + ½ tasse de riz cuit (80 g).\nAvec des lentilles sèches : ⅓ de tasse (65 g) par portion avant cuisson.',
    ing: ['F:Lentilles', 'F:Riz', 'L:Oignons', 'L:Tomates', 'E:Curry en poudre'],
  },
  D7: {
    nom: 'Okok allégé au bœuf maigre',
    details: 'Okok (moitié moins d’huile et d’arachide) + ½ bâton de manioc (environ 100 g).',
    ing: ['L:Feuilles d’okok', 'P:Bœuf maigre', 'E:Pâte d’arachide', 'F:Bâton de manioc'],
  },
  // Banque, lot 1 (2026-11-30) : recettes de la testeuse 1, quantités écrites sur ses cartes,
  // calories recalculées avec data/aliments.json (voir docs/DECISIONS.md). « socle » regroupe les variantes d'un même plat.
  P13: {
    nom: 'Porridge protéiné aux bleuets',
    socle: 'porridge-bleuets',
    details:
      '50 g de flocons d’avoine + 50 g de fromage blanc 0 % + 150 ml de lait 1 % + ¼ de mesure de whey (environ 6 g), bien mélangés.\nAjouter 150 g de bleuets surgelés (1 tasse). Se prépare la veille.',
    ing: [
      'F:Flocons d’avoine',
      'O:Fromage blanc 0 %',
      'O:Lait 1 %',
      'O:Poudre de protéines (whey)',
      'L:Bleuets surgelés',
    ],
    kcal: 395,
  },
  C13: {
    nom: 'Poivron farci au thon',
    socle: 'poivron-farci',
    details:
      '½ poivron (80 g) garni de 60 g de thon au naturel égoutté + 30 g de tomate et 15 g d’oignon en dés, herbes.\nDessus : 15 g de fromage râpé. Four 180 °C, 12 à 15 min.',
    ing: ['L:Poivrons', 'P:Thon au naturel', 'L:Tomates', 'L:Oignons', 'O:Fromage râpé'],
    kcal: 145,
  },
  C14: {
    nom: 'Poivron farci à la sardine',
    socle: 'poivron-farci',
    details:
      '½ poivron (80 g) garni de 60 g de sardines à l’huile bien égouttées + 30 g de tomate et 15 g d’oignon en dés, herbes.\nDessus : 15 g de fromage râpé. Four 180 °C, 12 à 15 min.',
    ing: ['L:Poivrons', 'P:Sardines', 'L:Tomates', 'L:Oignons', 'O:Fromage râpé'],
    kcal: 217,
  },
  C15: {
    nom: 'Pomme rôtie façon crumble',
    details:
      '1 petite pomme en dés (100 g) + cannelle, 2 min au micro-ondes.\nDessus : 150 g de skyr ou de fromage blanc 0 % + 10 g de noix de Grenoble concassées.',
    ing: ['L:Pommes', 'O:Skyr ou fromage blanc 0 %', 'E:Noix de Grenoble', 'E:Cannelle'],
    kcal: 205,
  },
  C16: {
    nom: 'Verrine thon-concombre',
    details:
      '80 g de concombre en dés au fond du verre.\nDessus : 80 g de thon au naturel émietté mélangé à 50 g de fromage blanc 0 %, 1 c. à soupe de jus de citron, ciboulette, sel, poivre.',
    ing: ['L:Concombres', 'P:Thon au naturel', 'O:Fromage blanc 0 %', 'L:Citrons'],
    kcal: 140,
  },
  C17: {
    nom: 'Boisson lattée protéinée',
    details:
      'Au mélangeur : 200 ml de boisson de soya non sucrée + 20 g de poudre de protéines (whey) + 50 g de yogourt grec 0 % + une saveur, et des glaçons.\nSaveurs (160 à 195 kcal) : matcha (½ c. à thé), cannelle, 50 g de fraises, 3 g de coco râpée, 1 c. à soupe de caramel sans sucre, cacao (1 c. à thé), 5 g de poudre de noisette, 30 g de banane, caroube, 1 c. à thé de beurre d’arachide, 50 g de framboises, de pêche ou de myrtilles.',
    ing: ['O:Boisson de soya non sucrée', 'O:Poudre de protéines (whey)', 'O:Yogourt grec 0 %'],
    kcal: 175,
  },
  B1: {
    nom: 'Poulet grillé, riz basmati et salade',
    details:
      '130 g de blanc de poulet grillé (cuit) + 120 g de riz basmati cuit.\nSalade : 100 g de tomates, 80 g de concombre, 20 g d’oignon, persil, 1 c. à thé d’huile d’olive (5 g), ail et épices.',
    ing: ['P:Poulet', 'F:Riz basmati', 'L:Tomates', 'L:Concombres', 'L:Oignons', 'E:Huile d’olive'],
    kcal: 442,
  },
  B2: {
    nom: 'Salade composée au poulet grillé',
    details:
      '200 g de laitue + 140 g de poulet grillé en lamelles + 50 g de tomates cerises + 15 g de croûtons + 10 g d’oignons grillés.\nSauce : 20 g de mayonnaise + 1 c. à thé de jus de citron (réduire la mayonnaise pour alléger).',
    ing: ['L:Laitue', 'P:Poulet', 'L:Tomates cerises', 'F:Croûtons', 'E:Oignons grillés', 'E:Mayonnaise', 'L:Citrons'],
    kcal: 500,
  },
  B3: {
    nom: 'Mets de pistache et bobolo',
    details:
      '35 g de graines de courge moulues (pistache) mixées avec 1 petit œuf, 10 g d’écrevisses séchées et un peu de bouillon + 70 g de bœuf maigre cuit en dés, cuit à la vapeur 45 min.\nAvec 90 g de bobolo (bâton de manioc).',
    ing: ['E:Graines de courge moulues', 'P:Bœuf maigre', 'O:Œufs', 'P:Écrevisses séchées', 'F:Bâton de manioc'],
    kcal: 500,
  },
  B4: {
    nom: 'Ndolé aux graines de courge et plantain vapeur',
    socle: 'ndole',
    details:
      '150 g de feuilles de ndolé lavées + 80 g de bœuf maigre + 50 g de crevettes + 20 g de graines de courge moulues + 10 g d’écrevisses séchées, 1 c. à thé d’huile (5 g).\nAvec 100 g de plantain mûr cuit à la vapeur.',
    ing: [
      'L:Feuilles de ndolé',
      'P:Bœuf maigre',
      'P:Crevettes',
      'E:Graines de courge moulues',
      'P:Écrevisses séchées',
      'E:Huile végétale',
      'F:Plantains',
    ],
    kcal: 586,
  },
  B5: {
    nom: 'Ndolé aux graines de courge et manioc vapeur',
    socle: 'ndole',
    details:
      '150 g de feuilles de ndolé lavées + 80 g de bœuf maigre + 50 g de crevettes + 20 g de graines de courge moulues + 10 g d’écrevisses séchées, 1 c. à thé d’huile (5 g).\nAvec 85 g de manioc cuit (vapeur ou bouilli).',
    ing: [
      'L:Feuilles de ndolé',
      'P:Bœuf maigre',
      'P:Crevettes',
      'E:Graines de courge moulues',
      'P:Écrevisses séchées',
      'E:Huile végétale',
      'F:Manioc',
    ],
    kcal: 538,
  },
  B6: {
    nom: 'Nkui, poulet grillé et couscous de maïs',
    details:
      '130 g de blanc de poulet grillé sans matière grasse + 120 g de couscous de maïs cuit + 100 ml de sauce nkui.\nAvec 150 g d’épinards sautés dans 1 c. à thé d’huile (5 g) et de l’ail.',
    ing: ['P:Poulet', 'F:Farine de maïs', 'E:Épices à nkui', 'L:Épinards', 'E:Huile végétale'],
    kcal: 499,
  },
  B7: {
    nom: 'Sauce gombo aux crevettes + couscous de maïs',
    socle: 'gombo',
    details:
      '150 g de crevettes crues décortiquées + 150 g de gombo frais haché + 50 g de tomate + 40 g d’oignon, céleri et poireau + 10 g d’écrevisses séchées, 1 c. à thé d’huile (5 g).\nAvec 120 g de couscous de maïs cuit.',
    ing: [
      'P:Crevettes',
      'L:Gombo',
      'L:Tomates',
      'L:Oignons',
      'L:Céleri',
      'L:Poireaux',
      'P:Écrevisses séchées',
      'E:Huile végétale',
      'F:Farine de maïs',
    ],
    kcal: 499,
  },
  // Banque, porc (2026-12-13) : filet ou longe maigre seulement (pas de côtes, poitrine ni charcuterie), cuit à
  // 71 °C à cœur. Calories : data/aliments.json (Fichier canadien sur les éléments nutritifs).
  B8: {
    nom: 'Filet de porc grillé, quinoa et légumes rôtis',
    socle: 'porc-grille',
    details:
      '120 g de filet de porc maigre grillé (poids cuit), mariné à l’ail, 1 c. à thé de moutarde, citron et herbes. Cuire à 71 °C à cœur.\n150 g de quinoa cuit + 100 g de courgette, 80 g de poivron rouge et 40 g d’oignon rôtis avec 1 c. à thé d’huile d’olive (5 g).',
    ing: ['P:Filet de porc', 'F:Quinoa', 'L:Courgettes', 'L:Poivrons', 'L:Oignons', 'E:Moutarde', 'E:Huile d’olive'],
    kcal: 475,
  },
  B9: {
    nom: 'Filet de porc grillé, plantain vapeur et salade',
    socle: 'porc-grille',
    details:
      '120 g de filet de porc maigre grillé (poids cuit), mariné à l’ail, 1 c. à thé de moutarde, citron et herbes. Cuire à 71 °C à cœur.\n150 g de plantain mûr cuit à la vapeur.\nSalade : 80 g de laitue romaine, 80 g de tomate, 30 g d’oignon, 1 c. à thé d’huile d’olive (5 g).',
    ing: ['P:Filet de porc', 'F:Plantains', 'L:Laitue', 'L:Tomates', 'L:Oignons', 'E:Moutarde', 'E:Huile d’olive'],
    kcal: 450,
  },
  B10: {
    nom: 'Porc au four sauce tomate + riz',
    socle: 'porc-sauce',
    details:
      '120 g de filet de porc maigre (poids cuit), assaisonné à l’ail et aux épices, cuit au four à 200 °C jusqu’à 71 °C à cœur.\nSauce : 150 g de tomates en conserve, 50 g d’oignon et 50 g de poivron vert, revenus dans 1 c. à thé d’huile (5 g), puis mijotés 15 min.\nAvec 150 g de riz cuit.',
    ing: ['P:Filet de porc', 'L:Tomates en dés (conserve)', 'L:Oignons', 'L:Poivrons', 'E:Huile végétale', 'F:Riz'],
    kcal: 486,
  },
  B11: {
    nom: 'Porc au four sauce oignons + riz',
    socle: 'porc-sauce',
    details:
      '120 g de filet de porc maigre (poids cuit), assaisonné à l’ail et aux épices, cuit au four à 200 °C jusqu’à 71 °C à cœur.\nSauce : 120 g d’oignons émincés, fondus doucement dans 1 c. à thé d’huile (5 g), puis 100 ml de bouillon et 1 c. à thé de moutarde.\nAvec 130 g de riz cuit et 100 g de haricots verts vapeur.',
    ing: ['P:Filet de porc', 'L:Oignons', 'E:Huile végétale', 'E:Bouillon', 'E:Moutarde', 'F:Riz', 'L:Haricots verts'],
    kcal: 490,
  },
  // Banque, lot 2 (2026-12-26) : fiches de la testeuse 1 (dossier Drive Oliweight), quantités de ses fiches,
  // calories recalculées avec data/aliments.json (attiéké : publications ivoiriennes, voir docs/REFERENCES.md).
  // Photo du plat : data/plats/<slug>.jpg (BANK_PHOTOS dans js/photos.js).
  P14: {
    nom: 'Pancakes brownie protéinés',
    details:
      'Pâte : 1 œuf + 100 g de skyr 0 % + 40 g de farine d’avoine (flocons mixés) + 10 g de cacao non sucré + ½ c. à thé de levure chimique + sucrant sans calorie au goût. Cuire en petits pancakes dans une poêle antiadhésive.\nCrème : 100 g de skyr 0 % + 1 c. à thé de cacao + 1 c. à thé de sirop d’érable.',
    ing: [
      'O:Œufs',
      'O:Skyr ou fromage blanc 0 %',
      'F:Flocons d’avoine',
      'E:Cacao en poudre non sucré',
      'E:Levure chimique',
      'E:Sirop d’érable',
    ],
    kcal: 396,
  },
  P15: {
    nom: 'Tartines cottage, avocat et petits fruits',
    details:
      '2 tranches de pain de blé entier (86 g) tartinées de 250 g de fromage cottage 1 % + ¼ d’avocat (40 g) en lamelles, sel, poivre.\nAvec 50 g de petits fruits (fraises, framboises).',
    ing: ['F:Pain complet', 'O:Fromage cottage 1 %', 'L:Avocats', 'L:Petits fruits surgelés'],
    kcal: 487,
  },
  P16: {
    nom: 'Crêpes protéinées Flourish aux œufs',
    details:
      '⅔ de tasse de mélange Flourish (75 g, 1 portion) + eau selon l’emballage → 3 ou 4 crêpes, poêle antiadhésive.\nAvec 1 œuf et 2 blancs d’œufs brouillés (sans matière grasse) + ½ tasse de petits fruits.',
    ing: ['E:Mélange à crêpes protéiné Flourish', 'O:Œufs', 'L:Petits fruits surgelés'],
    kcal: 415,
  },
  C18: {
    nom: 'Gâteau skyr et fruits rouges',
    details:
      'Mélanger 120 g de skyr 0 % + 1 œuf + 8 g de fécule de maïs + 1 c. à thé de jus de citron + sucrant sans calorie et arôme au goût.\nVerser dans un ramequin, ajouter 60 g de fruits rouges écrasés. Four 180 °C, 25 min. Se mange tiède ou froid.',
    ing: ['O:Skyr ou fromage blanc 0 %', 'O:Œufs', 'E:Fécule de maïs', 'L:Petits fruits surgelés', 'L:Citrons'],
    kcal: 202,
  },
  C19: {
    nom: 'Brownie fondant protéiné',
    details:
      '1 portion : mixer 20 g de fromage cottage 1 % + ⅓ d’œuf battu (20 g) + 2 c. à soupe de blancs d’œufs (30 ml) + 1 c. à thé de sirop d’érable + ¼ c. à thé de vanille. Ajouter 16 g de farine de blé entier + 4 g de cacao non sucré + 13 g de poudre de protéines + sucrant sans calorie + 1 pincée de sel. Ramequin, four 175 °C, 10 à 12 min.\nÀ l’avance (5 parts) : 80 g de farine, 20 g de cacao, 64 g de poudre de protéines, 150 ml de blancs, 2 gros œufs, 100 g de cottage, 30 ml de sirop d’érable, 1 c. à thé de vanille ; moule chemisé, 18 à 22 min, couper en 5 parts égales.',
    ing: [
      'F:Farine de blé entier',
      'E:Cacao en poudre non sucré',
      'O:Poudre de protéines (whey)',
      'O:Œufs',
      'O:Fromage cottage 1 %',
      'E:Sirop d’érable',
    ],
    kcal: 195,
  },
  C20: {
    nom: 'Moelleux au cacao et fruits rouges',
    details:
      'Mélanger 1 blanc d’œuf (33 g) + 80 g de yogourt grec 0 % + 32 g de poudre de protéines (whey) + 5 g de cacao non sucré + ½ c. à thé de levure chimique (+ 1 c. à soupe d’eau si c’est épais), sucrant au goût.\nRamequin, four 180 °C, 8 à 10 min (le dessus juste pris). Garnir de 100 g de fruits rouges frais.',
    ing: [
      'O:Poudre de protéines (whey)',
      'O:Yogourt grec 0 %',
      'O:Œufs',
      'E:Cacao en poudre non sucré',
      'E:Levure chimique',
      'L:Petits fruits surgelés',
    ],
    kcal: 229,
  },
  C21: {
    nom: 'Œufs durs, banane et yogourt grec',
    details:
      '2 œufs durs + ½ banane moyenne (55 g) en rondelles + 100 g de yogourt grec 0 % saupoudré de cannelle.\nManger les œufs et le yogourt avant la banane.',
    ing: ['O:Œufs', 'L:Bananes', 'O:Yogourt grec 0 %', 'E:Cannelle'],
    kcal: 248,
  },
  C22: {
    nom: 'Mini-crêpes banane et œuf',
    details:
      'Écraser ½ petite banane mûre (45 g), fouetter avec 1 œuf + 1 blanc d’œuf (33 g) + 1 pincée de cannelle.\n2 ou 3 mini-crêpes dans une poêle antiadhésive chaude, 1 à 2 min par côté. Servir avec 75 g de yogourt grec 0 % (⅓ de tasse).',
    ing: ['O:Œufs', 'L:Bananes', 'O:Yogourt grec 0 %', 'E:Cannelle'],
    kcal: 175,
  },
  B12: {
    nom: 'Koki et plantain mûr bouilli',
    details:
      '80 g de haricots koki (cornille) secs, environ 190 g une fois trempés : tremper, retirer la peau, mixer avec un peu d’eau tiède. Ajouter 1 c. à soupe d’huile de palme rouge (14 g), sel et piment ; cuire à la vapeur dans des feuilles de bananier (ou papier sulfurisé), 45 à 60 min.\nAvec 150 g de plantain mûr bouilli (½ plantain, 15 min dans l’eau).',
    ing: ['F:Haricots niébé (cornille)', 'E:Huile de palme', 'F:Plantains', 'E:Feuilles de bananier'],
    kcal: 567,
  },
  B13: {
    nom: 'Garba : tilapia grillé, attiéké et crudités',
    details:
      '250 g de filets de tilapia (poids cru) assaisonnés à l’ail, au citron, aux épices et 1 c. à thé d’huile d’olive (5 ml), au four 12 à 15 min à 200 °C.\n150 g d’attiéké cuit, réchauffé à la vapeur ou 1 min au micro-ondes avec un filet d’eau.\nCrudités : 150 g de tomate, oignon rouge et concombre en petits dés, piment au goût. Cube d’assaisonnement : un petit morceau seulement (très salé).',
    ing: [
      'P:Tilapia',
      'F:Attiéké (semoule de manioc)',
      'L:Tomates',
      'L:Oignons rouges',
      'L:Concombre',
      'E:Huile d’olive',
      'E:Cube d’assaisonnement',
      'L:Citrons',
    ],
    kcal: 587,
  },
  B14: {
    nom: 'Saumon épicé, riz et légumes sautés',
    details:
      '120 g de pavé de saumon (poids cru) assaisonné au paprika et à l’ail, cuit à la poêle antiadhésive jusqu’à ce qu’il soit doré.\n80 g de riz blanc cuit + 150 g de légumes sautés à feu vif (brocoli, carottes, haricots verts, oignon).',
    ing: ['P:Saumon', 'F:Riz', 'L:Brocoli', 'L:Carottes', 'L:Haricots verts', 'L:Oignons'],
    kcal: 406,
  },
  B15: {
    nom: 'Saumon rôti au four, pommes de terre et légumes',
    details:
      '½ grosse pomme de terre (150 g) en tranches au fond d’un plat, puis ¼ d’oignon rouge, ¼ de poivron rouge, ¼ de poivron jaune et ½ tomate coupés.\nDessus : 115 g de filet de saumon (poids cru), ½ c. à thé d’épices (paprika, ail, herbes), 1 c. à thé d’huile. Four 40 min.',
    ing: ['P:Saumon', 'F:Pommes de terre', 'L:Oignons rouges', 'L:Poivrons', 'L:Tomates', 'E:Huile végétale'],
    kcal: 443,
  },
  B16: {
    nom: 'Gésiers de poulet aux épinards, pomme de terre au four',
    details:
      '150 g de gésiers de poulet déjà cuits (mijotés environ 1 h à l’avance, ou précuits), en morceaux.\n½ oignon revenu dans 1 c. à thé d’huile d’olive, puis 1 branche de céleri, 2 gousses d’ail et 2 grosses poignées d’épinards (2 à 3 min). Ajouter les gésiers, 5 min.\nAvec 1 pomme de terre moyenne cuite au four sans huile (200 °C, 40 à 50 min).',
    ing: [
      'P:Gésiers de poulet',
      'L:Épinards',
      'L:Oignons',
      'L:Céleri',
      'L:Ail',
      'E:Huile d’olive',
      'F:Pommes de terre',
    ],
    kcal: 470,
  },
  B17: {
    nom: 'Bœuf haché, patate douce rôtie et sauce yogourt',
    details:
      '140 g de patate douce en dés, épices, rôtie au four.\n½ oignon émincé grillé à la poêle sans huile, puis 155 g de bœuf haché extra-maigre (poids cru) épicé (paprika, ail, poivre).\nSauce : 3 c. à soupe de yogourt grec 0 % + 1 c. à thé de mayonnaise légère + 1 c. à soupe de cornichons hachés (à préparer le jour même).',
    ing: ['P:Bœuf haché maigre', 'F:Patates douces', 'L:Oignons', 'O:Yogourt grec 0 %', 'E:Mayonnaise', 'E:Cornichons'],
    kcal: 433,
  },
  // Banque, lot 3 (2026-12-27) : eru et taro sauce jaune, quantités des fiches, calories recalculées (docs/DECISIONS.md)
  B18: {
    nom: 'Eru au bœuf et water fufu',
    socle: 'eru',
    details:
      '100 g de bœuf maigre cuit et kanda (peau de bœuf), mijotés dans un fond d’eau. Ajouter 150 g de feuilles finement ciselées : moitié okok (eru), moitié waterleaf (ou épinards).\n1 c. à soupe d’écrevisses séchées moulues (10 g), 1 c. à soupe d’huile de palme rouge (15 g), piment et sel au goût ; réduire à feu doux 10 min.\nAvec 180 g de water fufu (pâte de manioc fermenté) bien cuit, en boule.',
    ing: [
      'P:Bœuf maigre',
      'P:Kanda (peau de bœuf)',
      'L:Feuilles d’okok',
      'L:Waterleaf ou épinards',
      'P:Écrevisses séchées',
      'E:Huile de palme',
      'F:Water fufu (manioc fermenté)',
    ],
    kcal: 732,
  },
  B19: {
    nom: 'Eru au bœuf et fufu de tapioca',
    socle: 'eru',
    details:
      '100 g de bœuf maigre cuit et kanda (peau de bœuf), mijotés dans un fond d’eau. Ajouter 150 g de feuilles finement ciselées : moitié okok (eru), moitié waterleaf (ou épinards).\n1 c. à soupe d’écrevisses séchées moulues (10 g), 1 c. à soupe d’huile de palme rouge (15 g), piment et sel au goût ; réduire à feu doux 10 min.\nAvec 180 g de fufu de tapioca cuit, en boule (environ 70 g de tapioca sec, tourné dans l’eau bouillante).',
    ing: [
      'P:Bœuf maigre',
      'P:Kanda (peau de bœuf)',
      'L:Feuilles d’okok',
      'L:Waterleaf ou épinards',
      'P:Écrevisses séchées',
      'E:Huile de palme',
      'F:Farine de tapioca',
    ],
    kcal: 732,
  },
  B20: {
    nom: 'Taro et sauce jaune au bœuf',
    details:
      '200 g de taro cuit à l’eau dans sa peau, pelé chaud puis pilé en pâte lisse.\nSauce : 1 c. à soupe d’huile de palme rouge (15 g) fouettée dans du bouillon tiède filtré avec une petite pincée de kanwa (très riche en sodium), épices à achu.\nAvec 110 g de bœuf maigre cuit et tripes, et 80 g d’épinards frais (ou morelle) revenus à la poêle avec un filet d’eau, sans gras.',
    ing: [
      'F:Taro',
      'P:Bœuf maigre',
      'P:Tripes de bœuf',
      'L:Épinards',
      'E:Huile de palme',
      'E:Bouillon',
      'E:Kanwa',
      'E:Épices à achu',
    ],
    kcal: 646,
  },
  'S-A': {
    nom: 'Poisson braisé sauce tomate + plantain',
    details:
      'Tilapia ou maquereau (environ 120 g), sauce tomate-oignons-poivrons-épinards, 1 c. à soupe d’huile par personne + ½ plantain bouilli (environ 90 g).\nCuisiné une fois pour lundi et mardi.',
    ing: ['P:Tilapia ou maquereau', 'L:Tomates', 'L:Oignons', 'L:Poivrons', 'L:Épinards', 'F:Plantains'],
  },
  'S-B': {
    nom: 'Poulet aux légumes + riz',
    details:
      'Poulet sans peau (environ 120 g), beaucoup de légumes, 1 c. à soupe d’huile par personne + ¾ de tasse de riz cuit (120 g).\nCuisiné une fois pour mercredi et jeudi.',
    ing: ['P:Poulet', 'L:Carottes', 'L:Poivrons', 'L:Haricots verts', 'F:Riz'],
  },
  'S-C': {
    nom: 'Sauce gombo au bœuf maigre + couscous de maïs',
    socle: 'gombo',
    details:
      '120 g de bœuf maigre en dés + 150 g de gombo frais haché + 50 g de tomate + 40 g d’oignon, céleri et poireau + 10 g d’écrevisses séchées, 1 c. à thé d’huile (5 g).\nAvec 120 g de couscous de maïs cuit.\nCuisiné une fois pour vendredi et samedi.',
    ing: [
      'P:Bœuf maigre',
      'L:Gombo',
      'L:Tomates',
      'L:Oignons',
      'L:Céleri',
      'L:Poireaux',
      'P:Écrevisses séchées',
      'E:Huile végétale',
      'F:Farine de maïs',
    ],
    kcal: 498,
  },
  'S-D': {
    nom: 'Poisson grillé, épinards, taro',
    details:
      'Grillade rapide du dimanche : poisson grillé (environ 120 g) + épinards sautés + 1 taro moyen (environ 120 g cuit).',
    ing: ['P:Poisson', 'L:Épinards', 'F:Taro'],
  },
};
Object.assign(DEFAULT_MEALS, NEW_MEALS);
// lot 2 de la banque (fiches de la testeuse 1, 2026-12-26)
const LOT2 = ['P14', 'P15', 'P16', 'C18', 'C19', 'C20', 'C21', 'C22', 'B12', 'B13', 'B14', 'B15', 'B16', 'B17'];
// lot 3 (2026-12-27)
const LOT3 = ['B18', 'B19', 'B20'];
// calories estimées par portion (semaine 1 ; les semaines suivantes ont leur propre champ kcal)
const KCAL = {
  P1: 570,
  P2: 570,
  P3: 445,
  P4: 450,
  P5: 430,
  P6: 365,
  C1: 170,
  C2: 200,
  C3: 200,
  C4: 230,
  C5: 175,
  DCR: 490,
  D1: 400,
  D2: 270,
  D3: 435,
  D4: 445,
  D5: 430,
  D6: 340,
  D7: 550,
  'S-A': 405,
  'S-B': 520,
  'S-C': 510,
  'S-D': 345,
};
const KCAL_MIN = 1800,
  KCAL_MAX = 2300;
// ajouts rapides sur un repas (calories fixées d'avance)
const ADDS = [
  ['Huile +1 c. à soupe', 120],
  ['Féculent +1 portion', 150],
  ['Viande/poisson +50 g', 100],
  ['Fruit +1', 80],
  ['Sucre/miel +1 c. à thé', 20],
];
// extras courants hors menu
const EXTRAS = [
  ['Beignet (1 moyen)', 200],
  ['Bouillie (1 bol)', 200],
  ['Plantain frit (½)', 220],
  ['Pain blanc (1 tranche)', 80],
  ['Arachides (1 poignée, 30 g)', 170],
  ['Jus de fruits (1 verre)', 115],
  ['Boisson gazeuse (1 canette)', 140],
  ['Biscuits (2)', 140],
  ['Chocolat (2 carrés)', 110],
  ['Yaourt sucré (1 pot)', 140],
  ['Lait (1 verre)', 105],
  ['Fruit (1)', 80],
  ['Riz (½ tasse)', 105],
  ['Fromage (30 g)', 120],
];
// jour 1 = lundi … 7 = dimanche → [petit-déj., collation 11 h, dîner, collation 15 h 30, souper]
const DEFAULT_PLAN = {
  1: ['P1', 'C1', 'D1', 'C2', 'S-A'],
  2: ['P2', 'C1', 'D2', 'C3', 'S-A'],
  3: ['P3', 'C1', 'D3', 'C2', 'S-B'],
  4: ['P1', 'C1', 'D4', 'C3', 'S-B'],
  5: ['P2', 'C1', 'D5', 'C2', 'S-C'],
  6: ['P3', 'C1', 'D6', 'C3', 'S-C'],
  7: ['P2', 'C1', 'D7', 'C2', 'S-D'],
};
