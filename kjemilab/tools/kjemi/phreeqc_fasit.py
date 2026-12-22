"""Lager tests/fixtures/phreeqc.json: PHREEQC-fasit for likevektsløseren, regnet med samme konstanter (konstanter.json) og Davies.

Kjør: <pv>/bin/python tools/kjemi/phreeqc_fasit.py
"""
import json, tempfile
from pathlib import Path
from phreeqpython import PhreeqPython

HER = Path(__file__).parent
K = json.loads((HER / 'konstanter.json').read_text())

# komponent -> (grunnstoffnavn i PHREEQC, species, molmasse)
M = {
    'Na+': ('Na', 'Na+', 22.99), 'K+': ('K', 'K+', 39.098), 'NH4+': ('Amm', 'AmmH+', 17.031), 'Ca+2': ('Ca', 'Ca+2', 40.078), 'Mg+2': ('Mg', 'Mg+2', 24.305),
    'Ba+2': ('Ba', 'Ba+2', 137.33), 'Al+3': ('Al', 'Al+3', 26.982), 'Ag+': ('Ag', 'Ag+', 107.87), 'Cu+2': ('Cu', 'Cu+2', 63.546), 'Fe+3': ('Fe', 'Fe+3', 55.845),
    'Cl-': ('Cl', 'Cl-', 35.45), 'NO3-': ('Nit', 'Nit-', 62.004), 'SO4-2': ('S', 'SO4-2', 96.06), 'CO3-2': ('C', 'CO3-2', 60.008), 'PO4-3': ('P', 'PO4-3', 94.97),
    'CH3COO-': ('Acetat', 'Acetat-', 59.044), 'SCN-': ('Tio', 'Tio-', 58.08),
}
H = {'H+': 'H+', 'H2O': 'H2O'}
sp = lambda c: H.get(c) or M[c][1]

def atomnavn(stoich, h2o, z):
    """Species-navn bygd av grunnstoffene, slik at PHREEQC kan sjekke massebalansen."""
    h = stoich.get('H+', 0) + 2 * h2o
    o = h2o
    deler = ''
    for c, n in stoich.items():
        if c == 'H+': continue
        el, s, _ = M[c]
        if el == 'Amm': h += n
        if el == 'S': o += 4 * n
        if el == 'C': o += 3 * n
        if el == 'P': o += 4 * n
        deler += el + (str(n) if n != 1 else '')
    if h: deler += 'H' + (str(h) if h != 1 else '')
    if o: deler += 'O' + (str(o) if o != 1 else '')
    return deler + ('' if z == 0 else ('+' if z > 0 else '-') + (str(abs(z)) if abs(z) > 1 else ''))

def ladning(c): return 1 if c == 'H+' else (lambda s: int((s.split('+')[1] or 1)) if '+' in s else -int(s.split('-')[-1] or 1))(M[c][1])

def side(stoich, h2o, vensre):
    t = []
    for c, n in stoich.items():
        if (n > 0) == vensre: t.append(f'{abs(n)} {sp(c)}')
    if h2o and (h2o > 0) == vensre: t.append(f'{abs(h2o)} H2O')
    return ' + '.join(t)

def database():
    l = ['SOLUTION_MASTER_SPECIES', 'H H+ -1 H 1.008', 'H(0) H2 0 H', 'H(1) H+ -1 0', 'E e- 0 0 0', 'O H2O 0 O 15.999', 'O(0) O2 0 O', 'O(-2) H2O 0 0']
    for c, (el, s, m) in M.items():
        l.append(f'{el} {s} {2 if el == "C" else 0} {el} {m}')
    l.append('Alkalinity CO3-2 1 Ca0.5(CO3)0.5 50.05')
    l += ['SOLUTION_SPECIES', 'H+ = H+', 'log_k 0', 'e- = e-', 'log_k 0', 'H2O = H2O', 'log_k 0', '2H2O = O2 + 4H+ + 4e-', 'log_k -86.08', '2H+ + 2e- = H2', 'log_k -3.15']
    for el, s, m in M.values(): l += [f'{s} = {s}', 'log_k 0']
    navn = {}
    for s in K['species']:
        z = sum(n * ladning(c) for c, n in s['stoich'].items())
        nn = 'OH-' if s['id'] == 'OH-' else atomnavn(s['stoich'], s.get('h2o', 0), z)
        navn[s['id']] = nn
        h = s.get('h2o', 0)
        v, r = side(s['stoich'], h, True), side(s['stoich'], h, False)
        l += [f'{v} = {nn}' + (f' + {r}' if r else ''), f'log_k {s["logK"]}', f'delta_h {s.get("dH", 0)} kJ']
    l.append('PHASES')
    for f in K['faste']:
        l += ['F_' + f['id'].replace('(', '').replace(')', '')]
        form = atomnavn(f['stoich'], f['h2o'], 0)
        # s = Σ ν·ion: negative ledd til venstre
        v, r = side(f['stoich'], f['h2o'], False), side(f['stoich'], f['h2o'], True)
        l += [form + (f' + {v}' if v else '') + f' = {r}', f'log_k {f["logK"]}', f'delta_h {f["dH"]} kJ']
    l += ['CO2(g)', f'{navn["CO2"]} = {navn["CO2"]}', 'log_k -1.468', 'delta_h -19.98 kJ', 'END']
    return '\n'.join(l) + '\n', navn

DB, NAVN = database()
FNAVN = {f['id']: 'F_' + f['id'].replace('(', '').replace(')', '') for f in K['faste']}
SALT = {  # reagens: (PHREEQC-formel, komponenter)
    'HCl': ('HCl', {'H+': 1, 'Cl-': 1}), 'NaOH': ('NaOH', {'Na+': 1, 'H+': -1, 'H2O': 1}), 'NaCl': ('NaCl', {'Na+': 1, 'Cl-': 1}),
    'H2SO4': ('H2SO4', {'H+': 2, 'SO4-2': 1}), 'CH3COOH': ('HAcetat', {'H+': 1, 'CH3COO-': 1}), 'NaCH3COO': ('NaAcetat', {'Na+': 1, 'CH3COO-': 1}),
    'NH3': ('Amm', {'NH4+': 1, 'H+': -1}), 'NH4Cl': ('AmmHCl', {'NH4+': 1, 'Cl-': 1}), 'Na2CO3': ('Na2CO3', {'Na+': 2, 'CO3-2': 1}),
    'NaHCO3': ('NaHCO3', {'Na+': 1, 'H+': 1, 'CO3-2': 1}), 'CO2': ('CO2', {'CO3-2': 1, 'H+': 2, 'H2O': -1}), 'H3PO4': ('H3PO4', {'H+': 3, 'PO4-3': 1}),
    'NaH2PO4': ('NaH2PO4', {'Na+': 1, 'H+': 2, 'PO4-3': 1}), 'Na2HPO4': ('Na2HPO4', {'Na+': 2, 'H+': 1, 'PO4-3': 1}), 'Na3PO4': ('Na3PO4', {'Na+': 3, 'PO4-3': 1}),
    'CuSO4': ('CuSO4', {'Cu+2': 1, 'SO4-2': 1}), 'AlCl3': ('AlCl3', {'Al+3': 1, 'Cl-': 3}), 'AgNO3': ('AgNit', {'Ag+': 1, 'NO3-': 1}),
    'BaCl2': ('BaCl2', {'Ba+2': 1, 'Cl-': 2}), 'Na2SO4': ('Na2SO4', {'Na+': 2, 'SO4-2': 1}), 'CaCl2': ('CaCl2', {'Ca+2': 1, 'Cl-': 2}),
    'MgCl2': ('MgCl2', {'Mg+2': 1, 'Cl-': 2}), 'FeCl3': ('FeCl3', {'Fe+3': 1, 'Cl-': 3}), 'KSCN': ('KTio', {'K+': 1, 'SCN-': 1}), 'KNO3': ('KNit', {'K+': 1, 'NO3-': 1}),
    'CaCO3': ('CaCO3', {'Ca+2': 1, 'CO3-2': 1}), 'HNO3': ('HNit', {'H+': 1, 'NO3-': 1}),
}
S = []
def sys(navn, r, faste=(), T=25, pCO2=None): S.append(dict(navn=navn, reag=r, faste=list(faste), T=T, pCO2=pCO2))
sys('rent vann', {}); sys('rent vann 60 °C', {}, T=60)
for c in (1e-6, 1e-4, 1e-2, .1, .3): sys(f'HCl {c}', {'HCl': c})
for c in (1e-6, 1e-3, .1, .3): sys(f'NaOH {c}', {'NaOH': c})
sys('H2SO4 0,1', {'H2SO4': .1}); sys('H2SO4 0,001', {'H2SO4': .001})
for c in (1e-4, .01, .1): sys(f'etansyre {c}', {'CH3COOH': c})
sys('acetatbuffer', {'CH3COOH': .1, 'NaCH3COO': .1}); sys('natriumacetat', {'NaCH3COO': .1})
sys('titrering 50 %', {'CH3COOH': .1, 'NaOH': .05}); sys('titrering ekvivalens', {'CH3COOH': .1, 'NaOH': .1}); sys('titrering over', {'CH3COOH': .1, 'NaOH': .11})
sys('ammoniakk', {'NH3': .1}); sys('ammoniakkbuffer', {'NH3': .1, 'NH4Cl': .1}); sys('ammoniumklorid', {'NH4Cl': .1}); sys('ammoniakkbuffer 5 °C', {'NH3': .1, 'NH4Cl': .1}, T=5)
sys('soda', {'Na2CO3': .1}); sys('natron', {'NaHCO3': .1}); sys('kullsyre', {'CO2': .03}); sys('luftmettet vann', {}, pCO2=-3.38); sys('natron i luft', {'NaHCO3': .01}, pCO2=-3.38)
sys('kalkvann og CO2', {'CaCO3': .01}, ['CaCO3'], pCO2=0.0)
sys('fosforsyre', {'H3PO4': .1}); sys('dihydrogenfosfat', {'NaH2PO4': .05}); sys('fosfatbuffer', {'NaH2PO4': .05, 'Na2HPO4': .05}); sys('trinatriumfosfat', {'Na3PO4': .05})
sys('CuSO4', {'CuSO4': .05}); sys('Cu + litt NaOH', {'CuSO4': .05, 'NaOH': .05}, ['Cu(OH)2']); sys('Cu + mye NH3', {'CuSO4': .05, 'NH3': 1.0}, ['Cu(OH)2']); sys('Cu + litt NH3', {'CuSO4': .05, 'NH3': .08}, ['Cu(OH)2'])
sys('Al + 3 OH', {'AlCl3': .05, 'NaOH': .15}, ['Al(OH)3']); sys('Al + 5 OH', {'AlCl3': .05, 'NaOH': .25}, ['Al(OH)3']); sys('AlCl3', {'AlCl3': .05}, ['Al(OH)3'])
sys('AgCl', {'AgNO3': .05, 'NaCl': .05}, ['AgCl']); sys('AgCl i NH3', {'AgNO3': .02, 'NaCl': .02, 'NH3': .3}, ['AgCl']); sys('AgCl i mye NH3', {'AgNO3': .02, 'NaCl': .02, 'NH3': 2.0}, ['AgCl'])
sys('BaSO4', {'BaCl2': .05, 'Na2SO4': .05}, ['BaSO4']); sys('BaSO4 80 °C', {'BaCl2': .05, 'Na2SO4': .04}, ['BaSO4'], T=80)
sys('CaCO3 i vann', {'CaCO3': .01}, ['CaCO3']); sys('CaCO3 i HCl', {'CaCO3': .05, 'HCl': .05}, ['CaCO3']); sys('gips', {'CaCl2': .1, 'Na2SO4': .1}, ['CaSO4_2H2O'])
sys('Mg(OH)2', {'MgCl2': .05, 'NaOH': .05}, ['Mg(OH)2']); sys('kalkvann', {'CaCl2': .1, 'NaOH': .2}, ['Ca(OH)2']); sys('Fe(OH)3', {'FeCl3': .01, 'NaOH': .02}, ['Fe(OH)3']); sys('jerntiocyanat', {'FeCl3': .002, 'KSCN': .002, 'HNO3': .1})
sys('to bunnfall', {'CuSO4': .05, 'BaCl2': .05, 'NaOH': .1}, ['Cu(OH)2', 'BaSO4', 'AgCl', 'Mg(OH)2'])
for c in (.003, .03, .1, .3): sys(f'etansyre i KNO3 {c}', {'CH3COOH': .01, 'KNO3': c})

def main():
    d = Path(tempfile.mkdtemp()); (d / 'mini.dat').write_text(DB)
    pp = PhreeqPython(database='mini.dat', database_directory=d)
    ut = []
    for s in S:
        ph = ['EQUILIBRIUM_PHASES 1'] + [f'{FNAVN[f]} 0 0' for f in s['faste']] + ([f'CO2(g) {s["pCO2"]} 10'] if s['pCO2'] is not None else [])
        i = 'SOLUTION 1\ntemp %g\npH 7 charge\nwater 1\n' % s['T']
        if s['reag']: i += 'REACTION 1\n' + '\n'.join(f'{SALT[k][0]} {v:.12g}' for k, v in s['reag'].items()) + '\n1 moles\n'
        i += f'REACTION_TEMPERATURE 1\n{s["T"]}\n'
        if len(ph) > 1: i += '\n'.join(ph) + '\n'
        els = [m[0] for m in M.values()]
        i += 'SELECTED_OUTPUT 1\n-reset false\n-high_precision true\nUSER_PUNCH 1\n-headings pH I aw ' + ' '.join('SI_' + f for f in s['faste']) + ' ' + ' '.join('N_' + f for f in s['faste']) + ' ' + ' '.join('T_' + e for e in els) + '\n'
        i += '10 PUNCH -LA("H+"), MU, ACT("H2O")\n' + ''.join(f'{20 + j} PUNCH SI("{FNAVN[f]}")\n' for j, f in enumerate(s['faste'])) + ''.join(f'{40 + j} PUNCH EQUI("{FNAVN[f]}")\n' for j, f in enumerate(s['faste']))
        i += ''.join(f'{60 + j} PUNCH TOT("{e}")\n' for j, e in enumerate(els)) + 'END\n'
        pp.ip.run_string(i)
        a = pp.ip.get_selected_output_array()
        r = dict(zip(a[0], a[-1]))
        T = {}
        nw = 0
        for k, v in s['reag'].items():
            for c, n in SALT[k][1].items():
                if c == 'H2O': nw += n * v
                else: T[c] = T.get(c, 0) + n * v
        ut.append(dict(navn=s['navn'], C=s['T'], pCO2=s['pCO2'], T=T, h2o=nw, faste=s['faste'], pH=r['pH'], I=r['I'], aw=r['aw'],
                       SI={f: r['SI_' + f] for f in s['faste']}, n={f: r['N_' + f] for f in s['faste']}, CT=r['T_C']))
    p = HER.parent.parent / 'tests' / 'fixtures' / 'phreeqc.json'
    p.write_text('[\n' + ',\n'.join(json.dumps(u, ensure_ascii=False) for u in ut) + '\n]\n')
    for u in ut: print(f'{u["navn"]:28s} pH {u["pH"]:.3f} I {u["I"]:.3f}', {k: round(v, 5) for k, v in u['n'].items()}, {k: round(v, 3) for k, v in u['SI'].items()})
    print(len(ut), 'systemer →', p)

if __name__ == '__main__': main()
