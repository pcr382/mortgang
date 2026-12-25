import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capacidad, type EntradaCapacidad } from './capacidad.ts';
import { comunidad } from './impuestos.ts';

const base: EntradaCapacidad = {
  ingresos: 3000, deudas: 0, ahorro: 60_000, meses: 360, tin: 3, esfuerzo: 35, ltv: 80, comunidad: comunidad('MD'), obraNueva: false, tasacion: 350,
};

test('con poco ahorro, manda el ahorro y se pide el máximo', () => {
  const r = capacidad(base);
  assert.equal(r.limite, 'ahorro');
  assert.ok(Math.abs(r.capital / r.precio - 0.8) < 1e-9);
  assert.ok(r.entrada + r.gastos <= 60_000 && r.entrada + r.gastos > 59_900);
});

test('con mucho ahorro, mandan los ingresos y la cuota llega justo al límite', () => {
  const r = capacidad({ ...base, ahorro: 200_000 });
  assert.equal(r.limite, 'ingresos');
  assert.ok(Math.abs(r.cuota - 1050) < 0.01);
  assert.ok(r.entrada + r.gastos <= 200_000);
});

test('las deudas restan y sin ingresos solo cuenta el ahorro', () => {
  assert.ok(capacidad({ ...base, ahorro: 200_000, deudas: 300 }).precio < capacidad({ ...base, ahorro: 200_000 }).precio);
  const sin = capacidad({ ...base, ingresos: 0 });
  assert.equal(sin.capital, 0);
  assert.ok(sin.precio > 50_000 && sin.precio < 60_000);
  assert.equal(capacidad({ ...base, ahorro: 0 }).precio, 0);
});
