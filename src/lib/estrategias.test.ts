import assert from 'node:assert/strict';
import { test } from 'node:test';
import { amortizarOAhorrar, amortizarSegunAnio, euriborDeEquilibrio, presupuestoParaTerminar, valorarCambio } from './estrategias.ts';
import { euriborConstante, simular, type Hipoteca } from './motor.ts';

const base: Hipoteca = {
  tipo: 'fija', capital: 200_000, meses: 360, tin: 2.45, mesesIniciales: 0, diferencial: 0.6, revisionMeses: 12,
  vinculaciones: [], amortizaciones: [], comisionApertura: 0, comisionAmortFijo: 0, comisionAmortVariable: 0,
  mesesComisionVariable: 0, tasacion: 0,
};
const mixta: Hipoteca = { ...base, tipo: 'mixta', tin: 1.9, mesesIniciales: 60 };
const E = euriborConstante;
const cerca = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol, `esperado ${b} ± ${tol}, sale ${a}`);

test('la estrategia de los 7 años: pago mensual e intereses', () => {
  const f = presupuestoParaTerminar(base, E(3.33), 84)!;
  cerca(f.mensual, 2593, 2);
  cerca(f.resultado.intereses, 17_844, 15);
  assert.equal(f.resultado.meses, 84);
  const m = presupuestoParaTerminar(mixta, E(3.33), 84)!;
  cerca(m.mensual, 2559, 2);
  cerca(m.resultado.intereses, 14_963, 15);
});

test('si la hipoteca ya termina antes, no hace falta presupuesto extra', () => {
  assert.equal(presupuestoParaTerminar(base, E(3), 360), undefined);
});

test('el presupuesto mensual incluye seguros y comisión', () => {
  const h: Hipoteca = { ...base, comisionAmortFijo: 2, vinculaciones: [{ id: 'v', nombre: 'Vida', bonificacion: 0, costeAnual: 600, activa: true }] };
  const r = simular(h, E(3), { presupuesto: 2000 });
  for (const f of r.filas.slice(0, -1)) cerca(f.cuota + f.productos + f.amortizado + f.comision, 2000, 0.03);
});

test('Euríbor de equilibrio entre fija y mixta', () => {
  const e = euriborDeEquilibrio(base, mixta)!;
  cerca(simular(base, E(e)).coste, simular(mixta, E(e)).coste, 5);
  assert.ok(e > 1.9 && e < 2.4, String(e));
  // Pagando mucho cada mes, la mixta aguanta un Euríbor bastante más alto
  const rapido = euriborDeEquilibrio(base, mixta, 2600);
  assert.ok(rapido === undefined || rapido > e + 2, String(rapido));
});

test('amortizar antes ahorra más, y siempre ahorra algo', () => {
  const t = amortizarSegunAnio(base, E(3), 10_000, [1, 5, 15, 25]);
  for (let i = 1; i < t.length; i++) assert.ok(t[i].ahorroPlazo < t[i - 1].ahorroPlazo);
  cerca(t[2].ahorroPlazo, 4186, 20);
  assert.ok(t[3].ahorroPlazo > 1000);
  for (const f of t) assert.ok(f.ahorroPlazo > f.ahorroCuota);
});

test('amortizar o ahorrar empatan cuando el ahorro rinde lo mismo que cuesta la hipoteca', () => {
  // Un 2,45 % que se cobra mes a mes equivale al 2,4776 % anual; antes de impuestos, el 3,0588 %
  const anual = ((1 + 2.45 / 1200) ** 12 - 1) * 100;
  const r = amortizarOAhorrar({ hipoteca: base, euribor: E(3), extra: 500, rentabilidad: anual / 0.81, impuesto: 19, anios: 10 });
  cerca(r.equilibrio!, anual / 0.81, 0.002);
  cerca(r.amortizar.neto.at(-1)!, r.guardar.neto.at(-1)!, 5);
  // Con comisión, amortizar compensa menos: en 10 años, el 2 % pesa unas décimas
  const con = amortizarOAhorrar({ hipoteca: { ...base, comisionAmortFijo: 2 }, euribor: E(3), extra: 500, rentabilidad: 2, impuesto: 19, anios: 10 });
  assert.ok(con.equilibrio! < r.equilibrio! - 0.3 && con.equilibrio! > r.equilibrio! - 0.8, String(con.equilibrio));
  // Y en ese punto exacto las dos opciones empatan
  const justo = amortizarOAhorrar({ hipoteca: { ...base, comisionAmortFijo: 2 }, euribor: E(3), extra: 500, rentabilidad: con.equilibrio!, impuesto: 19, anios: 10 });
  cerca(justo.amortizar.neto.at(-1)!, justo.guardar.neto.at(-1)!, 0.01);
  const mejor = amortizarOAhorrar({ hipoteca: base, euribor: E(3), extra: 500, rentabilidad: 1, impuesto: 19, anios: 10 });
  assert.ok(mejor.amortizar.neto.at(-1)! > mejor.guardar.neto.at(-1)!);
});

test('deducción por vivienda anterior a 2013: 15 % hasta 9.040 € por persona', () => {
  const c = { hipoteca: { ...base, capital: 80_000, meses: 180 }, euribor: E(3), extra: 200, rentabilidad: 2, impuesto: 19, anios: 5 };
  const r = amortizarOAhorrar({ ...c, deduccion: 1 });
  const cuota = simular(c.hipoteca, E(3)).cuotaInicial;
  assert.ok((cuota + 200) * 12 < 9040);
  cerca(r.guardar.devuelto, cuota * 12 * 0.15 * 5, 0.01);
  cerca(r.amortizar.devuelto, (cuota + 200) * 12 * 0.15 * 5, 0.2);
  // Pasado el tope no devuelven más
  cerca(amortizarOAhorrar({ ...c, extra: 5000, anios: 1, deduccion: 1 }).amortizar.devuelto, 1356, 0.01);
  // Deducir hace más atractivo amortizar
  assert.ok(r.equilibrio! > amortizarOAhorrar(c).equilibrio! + 2);
});

test('cambiar de hipoteca: ahorro neto y mes en el que recuperas el gasto', () => {
  const actual: Hipoteca = { ...base, capital: 150_000, meses: 300, tin: 4 };
  const nueva: Hipoteca = { ...base, meses: 300, tin: 3 };
  const c = valorarCambio({ actual, nueva, euribor: E(3), comision: 2, gastos: 350 });
  assert.equal(c.gastos, 3350);
  cerca(c.seguir.cuotaInicial - c.cambiar.cuotaInicial, 80.44, 0.01);
  cerca(c.ahorro, c.seguir.intereses - c.cambiar.intereses - 3350, 0.01);
  // Un punto menos sobre 150.000 € son unos 125 € al mes de interés: 3.350 € en algo más de dos años
  assert.ok(c.recuperas! >= 27 && c.recuperas! <= 29, String(c.recuperas));
  // La misma hipoteca no compensa: se pierden los gastos
  const igual = valorarCambio({ actual, nueva: actual, euribor: E(3), comision: 0, gastos: 350 });
  assert.equal(igual.ahorro, -350);
  assert.equal(igual.recuperas, undefined);
});

test('esperar al final del tramo fijo: gana si el ahorro rinde más que la hipoteca', () => {
  const c = { hipoteca: mixta, euribor: E(3.33), extra: 1870.72, impuesto: 19, anios: 7 };
  const alta = amortizarOAhorrar({ ...c, rentabilidad: 3.07 });
  const baja = amortizarOAhorrar({ ...c, rentabilidad: 0 });
  assert.ok(alta.esperar!.neto.at(-1)! > alta.amortizar.neto.at(-1)!);
  assert.ok(baja.esperar!.neto.at(-1)! < baja.amortizar.neto.at(-1)!);
  // Contrastado con un cálculo aparte: guardar 60 meses al 3,07 % anual gana unos 1.655 €
  cerca(alta.esperar!.neto[59] - alta.amortizar.neto[59], 1655, 5);
});

test('todas las opciones gastan lo mismo: sin intereses, el resultado es idéntico', () => {
  const r = amortizarOAhorrar({ hipoteca: { ...mixta, tin: 0, diferencial: 0 }, euribor: E(0), extra: 700, rentabilidad: 0, impuesto: 19, anios: 30 });
  cerca(r.amortizar.neto.at(-1)!, r.guardar.neto.at(-1)!, 0.5);
  cerca(r.esperar!.neto.at(-1)!, r.guardar.neto.at(-1)!, 0.5);
});

test('cambiar de hipoteca: el pago único de la nueva es un gasto; el de la vieja ya está pagado', () => {
  const con = (pagoUnico: number): Hipoteca => ({ ...base, capital: 150_000, meses: 300, vinculaciones: [{ id: 'p', nombre: 'Prima', bonificacion: 0, costeAnual: 0, pagoUnico, activa: true }] });
  const c = valorarCambio({ actual: con(5000), nueva: con(3000), euribor: E(3), comision: 0, gastos: 350 });
  assert.deepEqual([c.gastos, c.ahorro], [3350, -3350]);
});
