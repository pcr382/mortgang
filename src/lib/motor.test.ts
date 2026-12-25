import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bonificacionActiva, centimos, comisionDelMes, cuotaFrancesa, euriborConstante, euriborHistorico, limiteLegalComision,
  porAnios, simular, tae, valorarVinculacion, type Hipoteca,
} from './motor.ts';

export const base: Hipoteca = {
  tipo: 'fija', capital: 200_000, meses: 360, tin: 3, mesesIniciales: 0, diferencial: 0.6, revisionMeses: 12,
  vinculaciones: [], amortizaciones: [], comisionApertura: 0, comisionAmortFijo: 0, comisionAmortVariable: 0,
  mesesComisionVariable: 0, tasacion: 0,
};
const E = euriborConstante;
const cerca = (a: number, b: number, tol: number, msg?: string) =>
  assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} esperado ${b} ± ${tol}, sale ${a}`);
const suma = (r: ReturnType<typeof simular>) => centimos(r.filas.reduce((s, f) => s + f.principal + f.amortizado, 0));

test('la cuota coincide con la fórmula francesa y con otros simuladores', () => {
  assert.equal(centimos(cuotaFrancesa(200_000, 3.3, 360)), 875.91);
  assert.equal(centimos(cuotaFrancesa(200_000, 3, 360)), 843.21);
  assert.equal(centimos(cuotaFrancesa(200_000, 0, 360)), 555.56);
});

test('el medio céntimo se redondea hacia arriba, como en un banco', () => {
  assert.deepEqual([545.675, 4.265, 1.005, 2.344999, 0, -1.005].map(centimos), [545.68, 4.27, 1.01, 2.34, 0, -1.01]);
});

test('se devuelve exactamente el capital y se termina a cero', () => {
  for (const h of [
    base,
    { ...base, tin: 0 },
    { ...base, meses: 60, tin: 7.35 },
    { ...base, tipo: 'mixta', mesesIniciales: 60, tin: 1.9 },
    { ...base, tipo: 'variable', mesesIniciales: 12, tin: 1.55, capital: 123_456.78 },
    { ...base, amortizaciones: [{ id: 'a', importe: 5000, mes: 12, cadaMeses: 12, modo: 'plazo' }] },
    { ...base, amortizaciones: [{ id: 'a', importe: 300, mes: 1, cadaMeses: 1, modo: 'cuota' }] },
  ] as Hipoteca[]) {
    const r = simular(h, E(3.33));
    assert.equal(suma(r), h.capital);
    assert.equal(r.filas.at(-1)!.saldo, 0);
    assert.ok(r.meses <= h.meses);
  }
});

test('el interés de cada mes es el saldo pendiente por el tipo mensual', () => {
  const r = simular(base, E(3));
  assert.equal(r.filas[0].interes, 500);
  assert.equal(r.filas[1].interes, centimos((r.filas[0].saldo * 3) / 1200));
});

test('el Euríbor cambia la cuota de la variable (la web de referencia lo ignoraba)', () => {
  const h: Hipoteca = { ...base, tipo: 'variable', diferencial: 0.8 };
  assert.equal(simular(h, E(2.5)).cuotaInicial, 875.91);
  assert.equal(simular(h, E(6)).cuotaInicial, 1303.85);
});

test('mixta: fija al principio, Euríbor más diferencial después', () => {
  const h: Hipoteca = { ...base, tipo: 'mixta', mesesIniciales: 60, tin: 1.9 };
  const r = simular(h, E(3.33));
  assert.equal(r.filas[59].tin, 1.9);
  cerca(r.filas[60].tin, 3.93, 1e-9);
  cerca(r.intereses, 117_354, 5, 'intereses');
  assert.equal(r.primerCambio!.mes, 61);
  cerca(r.primerCambio!.cuota, 912, 0.6);
});

test('las revisiones usan el Euríbor del mes de la revisión', () => {
  const h: Hipoteca = { ...base, tipo: 'mixta', mesesIniciales: 12, tin: 2, diferencial: 1 };
  const r = simular(h, (m) => m / 100);
  cerca(r.filas[12].tin, 1.13, 1e-9);
  cerca(r.filas[23].tin, 1.13, 1e-9);
  cerca(r.filas[24].tin, 1.25, 1e-9);
});

test('reducir plazo acorta de verdad, también en una variable con revisiones', () => {
  for (const tipo of ['fija', 'variable'] as const) {
    const h: Hipoteca = { ...base, tipo, tin: 3.3, diferencial: 0.8 };
    const am = (modo: 'plazo' | 'cuota') => simular({ ...h, amortizaciones: [{ id: 'a', importe: 50_000, mes: 12, cadaMeses: 0, modo }] }, E(2.5));
    const plazo = am('plazo');
    const cuota = am('cuota');
    assert.ok(plazo.meses < 245, `${tipo}: ${plazo.meses}`);
    assert.equal(cuota.meses, 360);
    assert.ok(plazo.intereses < cuota.intereses);
    cerca(plazo.filas[30].cuota, 875.91, 3);
    assert.ok(cuota.filas[30].cuota < 660);
  }
});

test('tras reducir plazo, una subida del Euríbor sube la cuota y mantiene la fecha final', () => {
  const h: Hipoteca = { ...base, tipo: 'variable', diferencial: 0.8, amortizaciones: [{ id: 'a', importe: 50_000, mes: 12, cadaMeses: 0, modo: 'plazo' }] };
  const igual = simular(h, E(2.5));
  const sube = simular(h, (m) => (m > 24 ? 4 : 2.5));
  assert.ok(sube.cuotaMaxima > igual.cuotaMaxima + 80);
  assert.ok(Math.abs(sube.meses - igual.meses) <= 1);
});

test('comisiones por amortizar y máximos legales', () => {
  const h: Hipoteca = {
    ...base, tipo: 'mixta', mesesIniciales: 60, comisionAmortFijo: 2, comisionAmortVariable: 0.25, mesesComisionVariable: 36,
    amortizaciones: [{ id: 'a', importe: 10_000, mes: 24, cadaMeses: 0, modo: 'plazo' }, { id: 'b', importe: 10_000, mes: 72, cadaMeses: 0, modo: 'plazo' }],
  };
  assert.equal(simular(h, E(3)).comisiones, 200);
  assert.equal(comisionDelMes(h, 61), 0);
  assert.equal(limiteLegalComision(base, 120), 2);
  assert.equal(limiteLegalComision(base, 121), 1.5);
  // Una fija al 2 % baja sola al 1,5 % desde el año 11; si es menor, no cambia
  assert.deepEqual([120, 121].map((m) => comisionDelMes({ ...base, comisionAmortFijo: 2 }, m)), [2, 1.5]);
  assert.equal(comisionDelMes({ ...base, comisionAmortFijo: 0.5 }, 200), 0.5);
  const v: Hipoteca = { ...base, tipo: 'variable' };
  assert.deepEqual([36, 37, 61].map((m) => limiteLegalComision(v, m)), [0.25, 0.15, 0]);
});

test('TAE: sin gastos es la capitalización del TIN y sube con seguros y apertura', () => {
  cerca(tae(base, E(3))!, 3.0416, 0.002);
  const conTodo: Hipoteca = {
    ...base, comisionApertura: 1, tasacion: 400,
    vinculaciones: [{ id: 'v', nombre: 'Vida', bonificacion: 0, costeAnual: 400, activa: true }],
  };
  assert.ok(tae(conTodo, E(3))! > 3.35);
  // Si los gastos se comen el préstamo no hay TAE que valga
  assert.equal(tae({ ...base, capital: 1000, tasacion: 1200 }, E(3)), undefined);
  // La amortización anticipada no debe cambiar la TAE
  assert.equal(tae({ ...base, amortizaciones: [{ id: 'a', importe: 9000, mes: 5, cadaMeses: 12, modo: 'plazo' }] }, E(3)), tae(base, E(3)));
});

test('«pongo en total X al mes»: cada mes sale lo mismo y termina antes', () => {
  const h: Hipoteca = {
    ...base, comisionAmortFijo: 2, vinculaciones: [{ id: 'v', nombre: 'Vida', bonificacion: 0, costeAnual: 600, activa: true }],
    amortizaciones: [{ id: 't', importe: 1500, mes: 1, cadaMeses: 1, modo: 'plazo', total: true }],
  };
  const r = simular(h, E(3));
  for (const f of r.filas.slice(0, -1)) cerca(f.cuota + f.productos + f.amortizado + f.comision, 1500, 0.03);
  // Es lo mismo que fijar un presupuesto, y reducir cuota pagando igual acaba a la vez
  assert.deepEqual(r, simular({ ...h, amortizaciones: [] }, E(3), { presupuesto: 1500 }));
  const cuota = simular({ ...h, amortizaciones: [{ ...h.amortizaciones[0], modo: 'cuota' }] }, E(3));
  assert.ok(Math.abs(cuota.meses - r.meses) <= 1);
  // Si no llega ni para la cuota, no se amortiza nada
  assert.equal(simular({ ...h, amortizaciones: [{ ...h.amortizaciones[0], importe: 500 }] }, E(3)).amortizado, 0);
});

test('carencia: primero solo intereses, y se termina en la misma fecha', () => {
  const r = simular({ ...base, mesesCarencia: 24 }, E(3));
  assert.equal(r.cuotaInicial, 500);
  assert.equal(r.filas[23].saldo, 200_000);
  assert.deepEqual(r.primerCambio, { mes: 25, cuota: centimos(cuotaFrancesa(200_000, 3, 336)) });
  assert.equal(r.meses, 360);
  assert.equal(suma(r), 200_000);
  assert.ok(r.intereses > simular(base, E(3)).intereses + 4000);
  // Amortizar durante la carencia también acorta
  const am = (modo: 'plazo' | 'cuota') => simular({ ...base, mesesCarencia: 24, amortizaciones: [{ id: 'a', importe: 50_000, mes: 12, cadaMeses: 0, modo }] }, E(3));
  assert.equal(am('cuota').meses, 360);
  assert.ok(am('plazo').meses < 260, String(am('plazo').meses));
  cerca(am('plazo').filas[30].cuota, centimos(cuotaFrancesa(200_000, 3, 336)), 5);
  // Una carencia absurda no rompe nada
  assert.equal(simular({ ...base, meses: 12, mesesCarencia: 40 }, E(3)).filas.at(-1)!.saldo, 0);
});

test('vinculaciones: bajan el tipo y se valora si compensan', () => {
  const h: Hipoteca = {
    ...base,
    vinculaciones: [
      { id: 'n', nombre: 'Nómina', bonificacion: 0.3, costeAnual: 0, activa: true },
      { id: 'v', nombre: 'Vida', bonificacion: 0.2, costeAnual: 400, activa: true },
    ],
  };
  cerca(bonificacionActiva(h), 0.5, 1e-9);
  cerca(simular(h, E(3)).filas[0].tin, 2.5, 1e-9);
  assert.ok(valorarVinculacion(h, 'n', E(3)).neto > 10_000);
  assert.ok(valorarVinculacion(h, 'v', E(3)).neto < 0);
  cerca(valorarVinculacion(h, 'v', E(3)).coste, 12_000, 0.01);
  assert.equal(valorarVinculacion(h, 'n', E(3)).recuperas, 1);
  assert.equal(valorarVinculacion(h, 'v', E(3)).recuperas, undefined);
  // Con amortizaciones cambia el plazo, pero llevar la nómina sigue costando 0
  const am: Hipoteca = { ...h, amortizaciones: [{ id: 'a', importe: 3000, mes: 12, cadaMeses: 12, modo: 'plazo' }] };
  const n = valorarVinculacion(am, 'n', E(3));
  assert.equal(n.coste, 0);
  assert.equal(n.neto, n.ahorro);
});

test('el tipo aplicado nunca es negativo', () => {
  const r = simular({ ...base, tipo: 'variable', diferencial: 0.3 }, E(-0.5));
  assert.equal(r.intereses, 0);
  assert.equal(r.meses, 360);
});

test('el camino histórico avanza mes a mes y mantiene el último dato', () => {
  const e = euriborHistorico([{ mes: '2021-12', valor: -0.5 }, { mes: '2022-01', valor: -0.48 }, { mes: '2022-02', valor: -0.34 }], '2022-01');
  assert.deepEqual([e(1), e(2), e(99)], [-0.48, -0.34, -0.34]);
});

test('el resumen anual suma lo mismo que el cuadro mensual', () => {
  const r = simular(base, E(3));
  const anios = porAnios(r.filas);
  assert.equal(anios.length, 30);
  cerca(anios.reduce((s, a) => s + a.interes, 0), r.intereses, 0.01);
  assert.equal(anios.at(-1)!.saldo, 0);
});

test('un producto de pago único cuenta al firmar, no cada mes', () => {
  const pago = (pagoUnico: number, bonificacion = 0): Hipoteca => ({ ...base, vinculaciones: [{ id: 'p', nombre: 'Prima única', bonificacion, costeAnual: 0, pagoUnico, activa: true }] });
  const r = simular(pago(2000), E(0));
  assert.deepEqual([r.iniciales, r.productos, r.cuotaInicial], [2000, 0, simular(base, E(0)).cuotaInicial]);
  cerca(r.coste, simular(base, E(0)).coste + 2000, 0.01);
  // Calculada aparte con decimales exactos
  cerca(tae(pago(2000), E(0))!, 3.122561, 1e-5);
  // Si no se contrata, no cuesta nada
  assert.equal(simular({ ...base, vinculaciones: [{ ...pago(2000).vinculaciones[0], activa: false }] }, E(0)).iniciales, 0);
  // 150.000 € a 30 años: del 3 % al 2,70 % pagando 3.000 € al firmar. El ejemplo del glosario
  const v = valorarVinculacion({ ...pago(3000, 0.3), capital: 150_000 }, 'p', E(0));
  assert.deepEqual([v.coste, v.ahorro, v.neto, v.recuperas], [3000, 8643.33, 5643.33, 84]);
});
