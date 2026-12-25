"""Contraste independiente de Mortgang. No usa nada del código de la web: rehace las cuentas
en aritmética decimal exacta (28 cifras) y con otros métodos (deuda por fórmula cerrada,
TAE por Newton, comprobación de que el plan es el mínimo que cumple)."""
import json, os, sys
from decimal import Decimal as D, ROUND_HALF_UP, getcontext
getcontext().prec = 40
sys.stdout.reconfigure(encoding='utf-8')
datos = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'casos.json'), encoding='utf8'), parse_float=D, parse_int=D)
if len(sys.argv) > 2:  # «contraste.py 0 4» hace la primera de cuatro partes, para repartir el trabajo
    p, de = int(sys.argv[1]), int(sys.argv[2])
    for g in ('casos', 'planes', 'ahorro', 'cambios', 'productos', 'itp', 'cap'): datos[g] = datos[g][p::de]
eur = datos['eur']
C = D('0.01')
def cent(x): return x.quantize(C, ROUND_HALF_UP)
def cuota(P, tin, n):
    """Valor actual de una renta: P = c·Σ v^k"""
    if tin == 0: return P / n
    v = 1 / (1 + tin / 1200)
    return P * (1 - v) / (v * (1 - v ** n))
def activa(h, k): return sum((v.get(k, 0) for v in h['vinculaciones'] if v['activa']), D(0))
def al_firmar(h): return cent(h['capital'] * h['comisionApertura'] / 100 + h['tasacion'] + activa(h, 'pagoUnico'))
def tipo(h, mes):
    b = activa(h, 'bonificacion'); ini = int(h['mesesIniciales'])
    if h['tipo'] == 'fija' or mes <= ini: return max(D(0), h['tin'] - b)
    cada = int(h['revisionMeses']); rev = mes - (mes - ini - 1) % cada
    return max(D(0), eur[min(rev, 600) - 1] + h['diferencial'] - b)
def comision(h, mes):
    if h['tipo'] == 'fija' or (h['tipo'] == 'mixta' and mes <= h['mesesIniciales']):
        c = h['comisionAmortFijo']
        return min(c, D('1.5')) if mes > 120 and c <= 2 else c
    return h['comisionAmortVariable'] if mes <= h['mesesComisionVariable'] else D(0)
def toca(a, mes):
    ini, cada = int(a['mes']), int(a['cadaMeses'])
    if cada == 0: return mes == ini
    return mes >= ini and (mes - ini) % cada == 0 and mes <= int(a.get('hastaMes', 10**6))
def cuadro(h, presupuesto=None, reglas=True):
    """presupuesto(mes) -> dinero total de ese mes"""
    debe = cent(h['capital']); fin = int(h['meses']); car = min(int(h.get('mesesCarencia', 0)), fin - 1)
    seg = activa(h, 'costeAnual') / 12; ant = None; c = None; filas = []; mes = 0
    while debe > 0:
        mes += 1; t = tipo(h, mes); i = cent(debe * t / 1200)
        if mes <= car: c = i
        elif t != ant or mes == car + 1: c = cent(cuota(debe, t, fin - mes + 1))
        ant = t
        paga = debe + i if (mes >= fin or debe + i <= c) else c
        debe = debe + i - paga; pct = comision(h, mes); extra = com = D(0)
        ordenes = [(a['importe'], a['modo'], a.get('total', False)) for a in h['amortizaciones'] if toca(a, mes)] if reglas else []
        if presupuesto: ordenes.append((presupuesto(mes, filas), 'plazo', True))
        for imp, modo, total in ordenes:
            x = (imp - paga - seg) / (1 + pct / 100) if total else imp
            x = cent(min(x, debe))
            if x <= 0: continue
            antes = debe; debe -= x; extra += x; com += cent(x * pct / 100)
            if debe == 0: break
            quedan = fin - max(mes, car)
            ref = cuota(antes, t, quedan) if mes <= car else c
            if modo == 'plazo':
                # Busca el plazo más corto cuya cuota no pase de la que se pagaba
                lo, hi = 1, quedan
                while lo < hi:
                    k = (lo + hi) // 2
                    if cuota(debe, t, k) <= ref * (1 + D('1e-9')): hi = k
                    else: lo = k + 1
                fin = max(mes, car) + lo
            elif mes > car: c = cent(cuota(debe, t, quedan))
        filas.append(dict(mes=mes, tin=t, cuota=paga, interes=i, amortizado=extra, comision=com, saldo=debe, prod=seg))
        assert mes < 700
    return filas
def tot(f, k): return sum((x[k] for x in f), D(0))
def tae(h):
    f = cuadro({**h, 'amortizaciones': []}); r0 = float(h['capital'] - al_firmar(h))
    pagos = [float(x['cuota'] + x['prod']) for x in f]; r = 0.003
    for _ in range(100):
        v = d = 0.0
        for k, p in enumerate(pagos, 1): q = p / (1 + r) ** k; v += q; d -= k * q / (1 + r)
        paso = (v - r0) / d; r -= paso
        if abs(paso) < 1e-14: break
    return ((1 + r) ** 12 - 1) * 100
malos = {}
peor = {}
def mira(grupo, sale, debe, tol, info=''):
    d = abs(float(sale) - float(debe)); peor[grupo] = max(peor.get(grupo, 0), d)
    if d > tol: malos.setdefault(grupo, []).append((info, float(sale), float(debe)))
n = 0
for k, x in enumerate(datos['casos']):
    h, r = x['h'], x['r']; f = cuadro(h)
    mira('meses', r['meses'], len(f), 0, k)
    if len(f) != r['meses']: continue
    mira('intereses', r['intereses'], tot(f, 'interes'), 0.011, k); mira('amortizado', r['amortizado'], tot(f, 'amortizado'), 0.011, k)
    mira('comisiones', r['comisiones'], tot(f, 'comision'), 0.011, k); mira('productos', r['productos'], tot(f, 'prod'), 0.011, k)
    mira('cuota inicial', r['cuotaInicial'], f[0]['cuota'], 0.001, k)
    ini = al_firmar(h)
    mira('coste', r['coste'], tot(f, 'interes') + tot(f, 'comision') + tot(f, 'prod') + ini, 0.021, k)
    if k % 2 == 0: mira('TAE', x['tae'], tae(h), 1e-6, k)
    for a, b in zip(x.get('filas') or [], f):
        n += 1
        for c in ('tin', 'cuota', 'interes', 'amortizado', 'comision', 'saldo'): mira('mes a mes: ' + c, a[c], b[c], 0.001, (k, a['mes']))
# Deuda por fórmula cerrada en las fijas sin nada raro
for k, x in enumerate(datos['casos']):
    h = x['h']
    if x.get('filas') and h['tipo'] == 'fija' and not h['amortizaciones'] and not h.get('mesesCarencia'):
        i = tipo(h, 1) / 1200; c = cent(cuota(cent(h['capital']), tipo(h, 1), int(h['meses'])))
        for j in (12, int(h['meses']) // 2):
            q = (1 + i) ** j; mira('deuda por fórmula', x['filas'][j - 1]['saldo'], cent(h['capital']) * q - (c * (q - 1) / i if i else c * j), 0.6, k)
for k, x in enumerate(datos['planes']):
    f = cuadro(x['h'], lambda mes, _: x['mensual'], False); g = cuadro(x['h'], lambda mes, _: x['mensual'] - D('0.05'), False)
    mira('plan: llega a tiempo', max(0, len(f) - int(x['meta'])), 0, 0, k); mira('plan: es el mínimo', 0 if len(g) > x['meta'] else 1, 0, 0, k)
    ini = al_firmar(x['h'])
    mira('plan: coste', x['coste'], tot(f, 'interes') + tot(f, 'comision') + tot(f, 'prod') + ini, 0.021, k)
def ahorrar(x, rent=None):
    """Lleva una libreta: cada mes entra lo mismo y sale lo que se paga."""
    h = x['h']; base = cuadro(h); H = int(x['anios']) * 12
    r = float(1 + (x['rentabilidad'] if rent is None else D(rent)) * (100 - x['impuesto']) / 10000) ** (1 / 12)
    entra = [float((base[j]['cuota'] if j < len(base) else 0) + x['extra']) for j in range(max(H, 700))]
    def libreta(f):
        s = dev = 0.0; anio = 0.0
        for j in range(H):
            p = float(sum(f[j][c] for c in ('cuota', 'amortizado', 'comision'))) if j < len(f) else 0.0
            s = s * r + entra[j] - p; anio += p
            if j % 12 == 11:
                d = min(anio, 9040 * float(x['deduccion'])) * 0.15; s += d; dev += d; anio = 0.0
        return dict(ahorro=s, deuda=float(f[H - 1]['saldo']) if H <= len(f) else 0.0, devuelto=dev)
    am = cuadro(h, lambda mes, _: D(repr(entra[mes - 1])))
    res = dict(guardar=libreta(base), amortizar=libreta(am))
    fin = int(h['mesesIniciales']) + 1
    if h['tipo'] == 'mixta' and fin < H:
        hucha = [0.0]
        def plan(mes, filas):
            if mes < fin: hucha[0] = hucha[0] * r + float(x['extra']); return D(0)
            if mes == fin: return D(repr(entra[mes - 1] + hucha[0] * r))
            return D(repr(entra[mes - 1]))
        res['esperar'] = libreta(cuadro(h, plan))
    return res
for k, x in enumerate(datos['ahorro']):
    r = ahorrar(x)
    mira('ahorro: hay «esperar»', 1 if x.get('esperar') else 0, 1 if 'esperar' in r else 0, 0, k)
    for o in r:
        for c in ('ahorro', 'deuda', 'devuelto'):
            if x.get(o): mira(f'ahorro: {o} {c}', x[o][c], r[o][c], 0.6, k)
    if x.get('equilibrio') is not None:
        q = ahorrar(x, x['equilibrio']); mira('ahorro: equilibrio', q['amortizar']['ahorro'] - q['amortizar']['deuda'], q['guardar']['ahorro'] - q['guardar']['deuda'], 1, k)
for k, x in enumerate(datos['cambios']):
    a = cuadro({**x['actual'], 'amortizaciones': []}); b = cuadro({**x['nueva'], 'capital': x['actual']['capital'], 'amortizaciones': []})
    g = x['gastos'] + activa(x['nueva'], 'pagoUnico') + x['actual']['capital'] * (x['comision'] + x['nueva']['comisionApertura']) / 100
    ca = lambda f, j: tot(f[:j], 'interes') + tot(f[:j], 'prod')
    mira('cambio: gastos', x['gastosT'], g, 0.006, k); mira('cambio: ahorro', x['ahorro'], ca(a, 999) - ca(b, 999) - g, 0.03, k)
    # Mes a partir del cual ya siempre se va ganando
    N = max(len(a), len(b)); sa = sb = D(0); ult = 0
    for j in range(N):
        sa += (a[j]['interes'] + a[j]['prod']) if j < len(a) else 0; sb += (b[j]['interes'] + b[j]['prod']) if j < len(b) else 0
        if sa - sb - g < 0: ult = j + 1
    mira('cambio: mes en que recuperas', x.get('recuperas', -1), -1 if ult == N else ult + 1, 0, k)
for k, x in enumerate(datos['productos']):
    con, sin = ({**x['h'], 'vinculaciones': [{**v, 'activa': si if v['id'] == 'a' else v['activa']} for v in x['h']['vinculaciones']]} for si in (True, False))
    a, b = cuadro(con), cuadro(sin); v = x['h']['vinculaciones'][0]; coste = v['costeAnual'] * len(a) / 12 + v['pagoUnico']
    gasta = lambda f, j=999: tot(f[:j], 'interes') + tot(f[:j], 'comision') + tot(f[:j], 'prod')
    neto = gasta(b) + al_firmar(sin) - gasta(a) - al_firmar(con)
    mira('producto: coste', x['sale']['coste'], coste, 0.006, k); mira('producto: neto', x['sale']['neto'], neto, 0.03, k); mira('producto: ahorro', x['sale']['ahorro'], neto + coste, 0.04, k)
    ult = 0; acum = al_firmar(sin) - al_firmar(con); N = max(len(a), len(b))
    for j in range(N):
        for f, s in ((b, 1), (a, -1)):
            if j < len(f): acum += s * (f[j]['interes'] + f[j]['comision'] + f[j]['prod'])
        if acum < D('-0.005'): ult = j + 1
    mira('producto: mes en que recuperas', x['sale'].get('recuperas', -1), -1 if ult == N else ult + 1, 0, k)
# Tipos copiados a mano del PDF de Hacienda (Tributación Autonómica 2026), tarifa por tramos
S = 10**9
T = dict(AN=[(S,7)], AR=[(400000,8),(450000,8.5),(500000,9),(750000,9.5),(S,10)], IB=[(400000,8),(600000,9),(1000000,10),(2000000,12),(S,13)], CN=[(S,6.5)], CB=[(S,9)], CM=[(S,9)], CL=[(250000,8),(S,10)],
    CT=[(600000,10),(900000,11),(1500000,12),(S,13)], EX=[(360000,8),(600000,10),(S,11)], GA=[(S,8)], MD=[(S,6)], MC=[(S,7.75)], NC=[(S,6)], PV=[(S,4)], RI=[(S,7)], CE=[(S,3)], ML=[(S,3)])
U = dict(AS=[(300000,8),(500000,9),(S,10)], VC=[(1000000,9),(S,11)])
A = dict(AN=1.2,AR=1.5,AS=1.2,IB=1.5,CN=.75,CB=1.5,CM=1.5,CL=1.5,CT=1.5,EX=1.5,GA=1.5,MD=.75,MC=1.5,NC=.5,PV=.5,RI=1,VC=1.4,CE=.5,ML=.5)
def impuesto(id, p, obra):
    p = float(p)
    if obra: return p * ({'CN': 7, 'CE': 4, 'ML': 4}.get(id, 10) + A[id]) / 100
    if id in U: return p * next(t for lim, t in U[id] if p <= lim) / 100
    s = ant = 0
    for lim, t in T[id]: s += max(0, min(p, lim) - ant) * t / 100; ant = lim
    return s
for x in datos['itp']: mira('impuestos de la compra', x['sale'], impuesto(x['id'], x['precio'], x['obra']), 0.01, x['id'])
for k, x in enumerate(datos['cap']):
    r = x['sale']; esc = lambda p: round((1200 + float(p) * 0.0025) / 50 + 1e-9) * 50
    maximo = max(0, float(x['ingresos'] * x['esfuerzo'] / 100 - x['deudas'])) / float(cuota(D(1), x['tin'], int(x['meses'])))
    def cabe(p): return p - min(p * float(x['ltv']) / 100, maximo) + impuesto(x['comunidad'], p, x['obraNueva']) + esc(p) + 350 <= float(x['ahorro']) + 0.01
    p = float(r['precio'])
    if p: mira('capacidad: cabe', 0 if cabe(p) else 1, 0, 0, k)
    # Con 200 € más de precio ya no llega (el impuesto por escalones puede dar saltos)
    mira('capacidad: es el máximo', 1 if cabe(p + 200) and x['comunidad'] not in U else 0, 0, 0, k)
    mira('capacidad: préstamo', r['capital'], min(p * float(x['ltv']) / 100, maximo), 0.01, k); mira('capacidad: cuota', r['cuota'], float(cuota(D(1), x['tin'], int(x['meses']))) * float(r['capital']), 0.01, k)
for g in peor: print(f"{'MAL' if g in malos else 'ok ':4}{g:34} diferencia máxima {peor[g]:.6f}" + (f"  fallan {len(malos[g])}: {malos[g][:3]}" if g in malos else ''))
print(len(datos['casos']), 'hipotecas y', n, 'meses comparados uno a uno')
sys.exit(1 if malos else 0)
