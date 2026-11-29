"""Construit data/aliments.json à partir des tables officielles (fiche #48).

Sources (fichiers bruts NON versionnés, trop lourds ; voir tools/foods/SOURCES.md) :
  - Fichier canadien sur les éléments nutritifs (FCÉN), Santé Canada : dossier CSV
  - Table de composition des aliments d'Afrique de l'Ouest 2019 (FAO/INFOODS, WAFCT) : fichier .xlsx

Règle : on garde TOUT, sauf ce qu'excluent les règles écrites ci-dessous (EXCLUSIONS), pour ne délaisser
aucun aliment par oubli. Chaque valeur garde sa source. Usage :
  python3 -I tools/foods/build_foods.py --cnf DOSSIER_CSV --wafct FICHIER.xlsx --out data/aliments.json
"""
import argparse, csv, hashlib, json, os, re, sys

# Nutriments retenus (code FCÉN) : énergie, protéines, lipides, glucides, fibres, fer
CNF_NUT = {'208': 'k', '203': 'p', '204': 'f', '205': 'c', '291': 'fi', '303': 'fe'}
# Exclusions (règles écrites, testées) : groupe FCÉN 3 = aliments pour bébés
CNF_EXCLUDED_GROUPS = {'3'}
# Colonnes WAFCT (feuille 03, pour 100 g de partie comestible) : nom → clé
WAFCT_COLS = {'Energy\n(kcal)': 'k', 'Protein, total\n(g)': 'p', 'Fat, total or [fat': 'f',
              'Carbohydrate, avai': 'c', 'Fibre, total dieta': 'fi', 'Iron\n(mg)': 'fe'}


def find(folder, suffix):
    hits = [f for f in os.listdir(folder) if f.endswith(suffix)]
    if not hits:
        sys.exit(f'Fichier *{suffix} introuvable dans {folder}')
    return os.path.join(folder, sorted(hits)[0])


def rows(path):
    with open(path, encoding='utf-8-sig', newline='') as fh:
        yield from csv.DictReader(fh)


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for b in iter(lambda: fh.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def r1(x):
    return None if x is None else round(float(x), 2)


def build_cnf(folder):
    names = find(folder, 'food_name.csv')
    amounts = find(folder, 'nutrient_amount.csv')
    conv = find(folder, 'measure_weight_conversion.csv')
    mnames = find(folder, 'measure_name.csv')
    groups = {r['CNF_Food_Group_Code']: r['CNF_Food_Group_Description_FR'] for r in rows(find(folder, 'cnf_food_group.csv'))}
    foods, excluded = {}, 0
    for r in rows(names):
        if r['CNF_Food_Group_Code'] in CNF_EXCLUDED_GROUPS:
            excluded += 1
            continue
        foods[r['Food_Code']] = {'id': 'cnf:' + r['Food_Code'], 'n': r['Food_Description_FR'].strip(),
                                 'g': groups.get(r['CNF_Food_Group_Code'], ''), 's': 'cnf'}
    for r in rows(amounts):
        k = CNF_NUT.get(r['Nutrient_Code'])
        if k and r['Food_Code'] in foods:
            foods[r['Food_Code']][k] = r1(r['Nutrient_Amount'])
    mn = {r['Measure_Code']: r['Measure_Description_and_Unit_FR'].strip() for r in rows(mnames)}
    measures = {}
    for r in rows(conv):
        f = foods.get(r['Food_Code'])
        label = mn.get(r['Measure_Code'], '')
        g = float(r['Measure_Weight_Conversion'] or 0)
        # type 6 = mesures maison ; on écarte « 45 g » (déjà en grammes) et les poids nuls
        if not f or r['Measure_Type_Code'] != '6' or g <= 0 or re.fullmatch(r'[\d.,]+ ?g', label):
            continue
        measures.setdefault(f['id'], []).append([label, round(g, 1)])
    return [f for f in foods.values() if f.get('k') is not None], measures, excluded, [names, amounts, conv, mnames]


def num_cell(v):
    """WAFCT : « [0.2] » = valeur estimée (entre crochets), « tr » = traces."""
    if v is None:
        return None, False
    s = str(v).strip()
    est = s.startswith('[')
    s = s.strip('[]')
    if s.lower() in ('', 'tr', 'nd', '-'):
        return (0.0 if s.lower() == 'tr' else None), est
    try:
        return round(float(s), 2), est
    except ValueError:
        return None, est


def build_wafct(path):
    import openpyxl
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    ws = wb['03 NV_sum_39 (per 100g EP)']
    it = ws.iter_rows(values_only=True)
    head = next(it)
    idx = {k: i for i, h in enumerate(head) for col, k in WAFCT_COLS.items() if h and str(h).startswith(col)}
    out, group = [], ''
    for r in it:
        code = r[0]
        if code and not r[1] and not r[2]:
            group = str(code).split('/')[0].strip()  # ligne de section (« Cereals and their products »)
            continue
        if not code or not re.match(r'^\d{2}_\d+', str(code)):
            continue
        f = {'id': 'fao:' + str(code), 'n': str(r[2] or r[1]).strip(), 'g': group, 's': 'fao'}
        est = []
        for k, i in idx.items():
            val, e = num_cell(r[i])
            f[k] = val
            if e:
                est.append(k)
        if est:
            f['e'] = est  # nutriments estimés par la FAO
        if f.get('k') is not None:
            out.append(f)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cnf', required=True)
    ap.add_argument('--wafct', required=True)
    ap.add_argument('--out', default='data/aliments.json')
    a = ap.parse_args()
    cnf, measures, excluded, cnf_files = build_cnf(a.cnf)
    fao = build_wafct(a.wafct)
    # Aliments absents des deux tables, ajoutés depuis une source publiée (tools/foods/ajouts.json)
    extra = json.load(open(os.path.join(os.path.dirname(__file__), 'ajouts.json'), encoding='utf-8'))['aliments']
    # Format compact : [id, nom, groupe, kcal, prot, lip, gluc, fibres, fer, estimés]
    keys = ['id', 'n', 'g', 'k', 'p', 'f', 'c', 'fi', 'fe']
    data = {
        'meta': {
            'version': 1,
            'colonnes': keys + ['estimes'],
            'unite': 'pour 100 g de partie comestible',
            'sources': {
                'cnf': {'nom': 'Fichier canadien sur les éléments nutritifs (Santé Canada)', 'aliments': len(cnf),
                        'exclus': f'{excluded} aliments pour bébés (groupe 3)',
                        'fichiers': {os.path.basename(p): sha256(p) for p in cnf_files}},
                'fao': {'nom': 'Table de composition des aliments d’Afrique de l’Ouest 2019 (FAO/INFOODS)',
                        'aliments': len(fao), 'fichiers': {os.path.basename(a.wafct): sha256(a.wafct)}},
                'litterature': {e['id']: {'source': e['source'], 'url': e['url']} for e in extra},
            },
        },
        'foods': [[f.get(k) for k in keys] + [f.get('e', [])] for f in cnf + fao + extra],
        'measures': measures,
        'synonymes': {k: v for k, v in json.load(open(os.path.join(os.path.dirname(__file__), 'synonymes.json'), encoding='utf-8')).items() if not k.startswith('_')},
    }
    os.makedirs(os.path.dirname(a.out) or '.', exist_ok=True)
    with open(a.out, 'w', encoding='utf-8') as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(cnf)} aliments FCÉN + {len(fao)} aliments FAO, {sum(map(len, measures.values()))} mesures → {a.out}')


if __name__ == '__main__':
    main()
