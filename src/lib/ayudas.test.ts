import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AYUDAS, GRUPOS, PRECIO_MAXIMO, PROGRAMAS, type Tipo } from '../datos/ayudas.ts';
import { estadoPlazo, impuestoRebajado, mejorRebaja, motivos, sirvePara, type Perfil } from './ayudas.ts';
import { COMUNIDADES, comunidad, impuestoCompra } from './impuestos.ts';

const JOVEN: Perfil = { edad: 30, precio: 180_000, nueva: false, primera: true, grupos: [] };
const mejor = (id: string, p: Partial<Perfil> = {}) => {
  const m = mejorRebaja(comunidad(id), AYUDAS[id], { ...JOVEN, ...p });
  return m && Math.round(m.impuesto);
};

test('cada casilla dice para qué sirve', () => {
  const de = (zona: string) => PROGRAMAS.filter((p) => (p.zona === 'ES' || p.zona === zona) && !p.estado);
  const s = sirvePara('numerosa', { ...JOVEN, grupos: ['numerosa'] }, 'MD', de('MD'));
  assert.deepEqual([s.programas.includes('Mi Primera Vivienda'), s.impuestos, s.renta], [true, true, true]);
  assert.equal(sirvePara('discapacidad', { ...JOVEN, grupos: ['discapacidad'] }, 'MD', de('MD')).alguna, false);
  const cara = sirvePara('pueblo', { ...JOVEN, precio: 900_000, grupos: ['pueblo'] }, 'MD', []);
  assert.deepEqual([cara.impuestos, cara.alguna], [false, true]);
});

test('rebajas de 2027: cifras calculadas a mano con cada ley', () => {
  assert.equal(mejor('AN'), 6300); // 3,5 %
  assert.equal(mejor('AN', { edad: 40 }), 10_800); // 6 %
  assert.equal(mejor('AN', { precio: 210_000 }), undefined); // más de 200.000: general
  assert.equal(mejor('AN', { precio: 210_000, edad: 50, grupos: ['numerosa'] }), 7350);
  assert.equal(mejor('AS'), 1800); // 30.000 € al 6 %
  assert.equal(mejor('AS', { edad: 45 }), 2400); // 30.000 € al 8 %
  assert.equal(mejor('AS', { edad: 45, precio: 140_000 }), 0);
  assert.equal(mejor('AS', { primera: false }), 10_800); // 6 % de todo
  assert.equal(mejor('CL'), 6750);
  assert.equal(mejor('CL', { edad: 60, grupos: ['pueblo'] }), 18);
  assert.equal(mejor('MD', { edad: 39, precio: 400_000 }), 16_000);
  assert.equal(mejor('MD', { edad: 40, precio: 400_000 }), undefined);
  assert.equal(mejor('MD', { edad: 40, precio: 200_000 }), 10_800); // 6 % menos el 10 %
  assert.equal(mejor('MD', { nueva: true, precio: 400_000 }), 41_600); // 10 % + 0,4 %
  assert.equal(mejor('NC', { edad: 60 }), 5400);
  assert.equal(mejor('AR', { grupos: ['numerosa'], precio: 300_000 }), 12_000);
  assert.equal(mejor('GA', { nueva: true }), 18_900); // 10 % + 0,5 %
  assert.equal(mejor('IB', { precio: 300_000, edad: 33 }), Math.round(270_151.2 * 0.02 + (300_000 - 270_151.2) * 0.08));
  assert.equal(mejor('IB', { edad: 28 }), 0);
  assert.equal(mejor('CB', { edad: 50, precio: 350_000 }), 25_500);
  assert.equal(mejor('VC', { precio: 200_000 }), 16_000); // 8 % de todo
  assert.equal(mejor('CE'), undefined);
});

test('en Galicia el AJD general sube al pasar de 350.000 €', () => {
  assert.equal(Math.round(impuestoCompra(comunidad('GA'), 350_000, true)), 39_200);
  assert.equal(Math.round(impuestoCompra(comunidad('GA'), 360_000, true)), 41_400);
});

test('ninguna rebaja cuesta más que el impuesto general, a ningún precio que admita', () => {
  for (const c of COMUNIDADES) for (const r of AYUDAS[c.id].rebajas) for (const nueva of [false, true]) {
    const t: Tipo | undefined = nueva ? r.nueva : r.usada;
    if (t === undefined) continue;
    for (const precio of [80_000, 150_000, 200_000, 260_000, 340_000, 600_000]) {
      if (typeof r.regla.precio === 'number' && precio > r.regla.precio) continue;
      assert.ok(impuestoRebajado(c, t, precio, nueva) <= impuestoCompra(c, precio, nueva) + 0.01, `${c.id} ${r.quien} ${precio} ${nueva}`);
    }
  }
});

test('motivos por los que una ayuda no encaja', () => {
  const ico = PROGRAMAS.find((x) => x.id === 'ico')!;
  assert.deepEqual(motivos(ico.regla, JOVEN, 'AN'), []);
  assert.deepEqual(motivos(ico.regla, { ...JOVEN, edad: 36 }, 'AN'), ['es hasta los 35 años']);
  assert.deepEqual(motivos(ico.regla, { ...JOVEN, edad: 48, grupos: ['hijos'] }, 'AN'), []);
  assert.equal(motivos(ico.regla, { ...JOVEN, precio: 230_000 }, 'AN').length, 1);
  assert.equal(motivos(ico.regla, { ...JOVEN, precio: 230_000 }, 'MD').length, 0);
  assert.equal(motivos(ico.regla, { ...JOVEN, primera: false }, 'MD').length, 1);
  const plan = PROGRAMAS.find((x) => x.id === 'plan')!;
  assert.deepEqual(motivos(plan.regla, JOVEN, 'AN'), ['es para casas en pueblos pequeños']);
});

test('todas las comunidades tienen sus datos y enlaces', () => {
  const ids = COMUNIDADES.map((c) => c.id).sort();
  assert.deepEqual(Object.keys(AYUDAS).sort(), ids);
  assert.deepEqual(Object.keys(PRECIO_MAXIMO).sort(), ids);
  assert.equal(new Set(PROGRAMAS.map((p) => p.id)).size, PROGRAMAS.length);
  for (const p of PROGRAMAS) {
    assert.ok(p.zona === 'ES' || ids.includes(p.zona), p.id);
    assert.match(p.url, /^https:\/\//);
    assert.ok(p.para.length && p.que && p.donde, p.id);
    for (const g of [...(p.regla.o ?? []), ...(p.regla.es ?? [])]) assert.ok(g in GRUPOS);
  }
  for (const [id, a] of Object.entries(AYUDAS)) {
    assert.match(a.ley.url, /^https:\/\//, id);
    if (a.revisada) assert.match(a.revisada, /^\d{4}-\d\d-\d\d$/, id);
    for (const r of a.rebajas) assert.ok(r.usada !== undefined || r.nueva !== undefined, `${id} ${r.quien}`);
  }
});

test('estado de una convocatoria según sus fechas', () => {
  const c = { publicada: '2026-12-01' };
  assert.equal(estadoPlazo({ ...c, desde: '2027-01-01', hasta: '2027-06-30' }, '2026-12-31'), 'pronto');
  assert.equal(estadoPlazo({ ...c, desde: '2027-01-01', hasta: '2027-06-30' }, '2027-06-30'), 'abierta');
  assert.equal(estadoPlazo({ ...c, hasta: '2026-12-30' }, '2026-12-31'), 'cerrada');
  assert.equal(estadoPlazo({ ...c, plazo: 'Veinte días desde la publicación' }, '2026-12-31'), 'sin-fecha');
  assert.equal(estadoPlazo({ publicada: '2026-10-01', plazo: 'Veinte días desde la publicación' }, '2026-12-31'), 'cerrada');
  assert.equal(estadoPlazo({ publicada: '2026-10-01', plazo: 'Un año desde la publicación' }, '2026-12-31'), 'sin-fecha');
  assert.equal(estadoPlazo({ publicada: '2026-04-07' }, '2026-12-31'), 'cerrada');
});
