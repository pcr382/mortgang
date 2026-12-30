import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DONACIONES, donacionLejana, impuestoDonacion, type Regalo } from './donaciones.ts';
import { COMUNIDADES } from './impuestos.ts';

const doy = (comunidad: string, x: Partial<Regalo> = {}) => {
  const { bien, mal } = impuestoDonacion({ comunidad, importe: 50_000, casa: true, edad: 45, donantes: 1, ...x });
  return [Math.round(bien), Math.round(mal)];
};

test('tarifa estatal: coincide con las cuotas que publica la ley', () => {
  for (const [base, cuota] of [[7993.46, 611.5], [31_955.81, 2851.98], [79_880.52, 9166.06], [159_634.83, 23_063.25], [239_389.13, 40_011.04]]) {
    assert.ok(Math.abs(impuestoDonacion({ comunidad: 'CE', importe: base, casa: false, edad: 40, donantes: 1 }).mal - cuota) < 0.1, `${base}`);
  }
});

test('de padres a hijos: cifras calculadas a mano con cada ley', () => {
  assert.deepEqual(doy('MD'), [0, 4949]);
  assert.deepEqual(doy('MD', { casa: false }), [49, 4949]); // «el 1 %» es del impuesto, no del dinero
  assert.deepEqual(doy('AN'), [50, 5020]);
  assert.deepEqual(doy('CE'), [2474, 4949]);
  assert.deepEqual(doy('PV'), [750, 750]);
  assert.deepEqual(doy('NC'), [0, 400]);
  assert.deepEqual(doy('NC', { importe: 100_000 }), [400, 800]);
  assert.deepEqual(doy('CT'), [2500, 3500]);
  assert.deepEqual(doy('CT', { edad: 30 }), [125, 3500]); // 2.500 € al 5 %
  assert.deepEqual(doy('GA', { edad: 35 }), [2500, 4949]);
  assert.deepEqual(doy('AS'), [0, 4949]);
  assert.deepEqual(doy('AS', { casa: false }), [1000, 4949]);
  assert.deepEqual(doy('CM'), [247, 4949]);
  assert.deepEqual(doy('CM', { edad: 30 }), [0, 4949]);
  assert.deepEqual(doy('VC', { importe: 100_000 })[0], 0);
  assert.deepEqual(doy('AR', { importe: 150_000 })[0], 49);
  assert.deepEqual(doy('IB')[0], 0);
});

test('si lo dan dos personas se paga igual o menos', () => {
  for (const c of COMUNIDADES) for (const importe of [10_000, 60_000, 150_000, 250_000]) for (const edad of [30, 50]) for (const casa of [true, false]) {
    const uno = impuestoDonacion({ comunidad: c.id, importe, casa, edad, donantes: 1 });
    const dos = impuestoDonacion({ comunidad: c.id, importe, casa, edad, donantes: 2 });
    assert.ok(dos.bien <= uno.bien + 0.01 && dos.mal <= uno.mal + 0.01, `${c.id} ${importe}`);
    assert.ok(uno.bien <= uno.mal + 0.01, `${c.id}: cumplir no puede salir más caro`);
  }
  assert.deepEqual(Object.keys(DONACIONES).sort(), COMUNIDADES.map((c) => c.id).sort());
});

test('hermanos y amigos pagan mucho más con la ley estatal', () => {
  assert.equal(Math.round(donacionLejana(50_000, 'hermano')), 7860);
  assert.equal(Math.round(donacionLejana(50_000, 'amigo')), 9898);
});
