import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { leerCsv } from './bce.mjs';
import { leerComparativa, numero } from './bde.mjs';
import { validarBce, validarEntidades, validarIne } from './validar.mjs';

const datos = (f) => JSON.parse(readFileSync(new URL(`../../src/datos/${f}.json`, import.meta.url), 'utf8'));

test('números del Banco de España', () => {
  assert.equal(numero('2,41'), 2.41);
  assert.equal(numero('1.234,5'), 1234.5);
  assert.equal(numero('*'), null);
  assert.equal(numero(undefined), null);
});

test('CSV del BCE', () => {
  assert.deepEqual(leerCsv('KEY,TIME_PERIOD,OBS_VALUE\nA,2026-10,3.23\nA,2026-11,\n'), [{ clave: 'A', periodo: '2026-10', valor: 3.23 }]);
  assert.throws(() => leerCsv('<html>error</html>'), /formato/);
});

test('tabla de entidades, con celdas combinadas y productos no ofrecidos', () => {
  const filas = [
    [], [, , , , , , , , , '0049', , '2100'], [, , , , , , , , , 'BANCO UNO', , 'BANCO DOS'],
    ['Préstamo hipotecario a tipo de interés fijo', , , , , 'Tipo de interés anual modal(%)', , , , '2,41', , '*'],
    [, , , , , 'TAE(%)', , , , '2,43', , '*'],
    ['Préstamo hipotecario a tipo de interés variable', , , , , 'Diferencial sobre el Euribor oficial(%)', , , , '*', , '0,60'],
    [, , , , , 'TAE(%)', , , , '*', , '3,90'],
    ['Otro servicio', , , , , 'TAE(%)', , , , '9', , '9'],
  ];
  assert.deepEqual(leerComparativa(filas, 'banco'), [
    { codigo: '0049', nombre: 'BANCO UNO', clase: 'banco', fija: { tipo: 2.41, tae: 2.43 }, variable: null },
    { codigo: '2100', nombre: 'BANCO DOS', clase: 'banco', fija: null, variable: { diferencial: 0.6, tae: 3.9 } },
  ]);
  assert.throws(() => leerComparativa([['nada']], 'banco'), /formato/);
});

test('los datos publicados pasan la validación', () => {
  validarBce(datos('mercado'));
  validarIne(datos('regiones'));
  validarEntidades(datos('entidades'));
});

test('un dato disparatado o antiguo se rechaza', () => {
  const m = datos('mercado');
  const roto = structuredClone(m);
  roto.euribor.at(-1).valor = 33;
  assert.throws(() => validarBce(roto), /sospechoso/);
  const viejo = structuredClone(m);
  viejo.euribor.pop();
  assert.throws(() => validarBce(viejo, m), /antiguo/);
  const e = structuredClone(datos('entidades'));
  e.entidades.length = 5;
  assert.throws(() => validarEntidades(e), /entidades/);
});
