import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DETALLES, GRUPOS_PAPELES, papelesPara, SITUACIONES, type Detalle, type Situacion } from './papeles.ts';

const ids = (t: Situacion, d: Detalle[] = []) => papelesPara(t, d).flatMap((g) => g.papeles.map((p) => p.id));

test('cada persona ve los papeles de su caso', () => {
  assert.ok(ids('contrato').includes('nominas') && !ids('contrato').includes('trimestres'));
  assert.ok(ids('autonomo').includes('trimestres') && !ids('autonomo').includes('nominas'));
  assert.ok(ids('pension').includes('pension') && !ids('pension').includes('contrato'));
  assert.ok(!ids('contrato').includes('donacion') && ids('contrato', ['familia']).includes('donacion'));
  for (const t of Object.keys(SITUACIONES) as Situacion[]) for (const x of ['dni', 'renta', 'vida', 'extractos', 'ahorros', 'cirbe', 'nota']) assert.ok(ids(t).includes(x), `${t} ${x}`);
});

test('no hay papeles repetidos ni condiciones que nadie pueda marcar', () => {
  const todos = GRUPOS_PAPELES.flatMap((g) => g.papeles);
  assert.equal(new Set(todos.map((p) => p.id)).size, todos.length);
  const posibles = { ...SITUACIONES, ...DETALLES };
  for (const p of todos) {
    for (const s of p.si ?? []) assert.ok(s in posibles, `${p.id}: ${s}`);
    if (p.enlace) assert.match(p.enlace.url, /^https:\/\//);
  }
  // Cada casilla tiene que enseñar algo nuevo
  for (const d of Object.keys(DETALLES) as Detalle[]) assert.ok(ids('contrato', [d]).length > ids('contrato').length, d);
});
