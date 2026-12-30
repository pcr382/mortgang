import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { comunidadesDe, fechaEnTexto, interesa, nombrePropio, preparar, tituloLegible } from './bdns.mjs';
import { NORMAS, ultimaReforma } from './boe.mjs';
import { validarConvocatorias, validarNormas } from './validar.mjs';

const leer = (f) => JSON.parse(readFileSync(new URL(`../../public/ayudas/${f}.json`, import.meta.url), 'utf8'));

test('BOE: la reforma más reciente, aunque haya varias en una anotación', () => {
  assert.deepEqual(ultimaReforma([
    { texto: 'SE MODIFICA los arts. 3 y 4, por Ley 5/2025, de 22 de diciembre' },
    { texto: 'determinados preceptos, por Ley 1/2026, de 9 de marzo, y por Decreto-ley 2/2026, de 12 de junio' },
    { texto: 'SE DEROGA el art. 9, por Orden VAU/1167/2026, de 4 de mayo' }, {},
  ]), { ley: 'Decreto-ley 2/2026', cambio: '2026-06-12' });
  assert.equal(ultimaReforma([{ texto: 'SE DICTA de conformidad' }]), undefined);
});

test('subvenciones: solo las que ayudan a una persona a comprar su casa', () => {
  assert.ok(interesa('AYUDAS PARA LA ADQUISICIÓN DE LA PRIMERA VIVIENDA. AÑO 2026'));
  assert.ok(interesa('Axudas para a adquisición de vivenda'));
  assert.ok(!interesa('Ayudas al alquiler de vivienda para jóvenes'));
  assert.ok(!interesa('Subvenciones para la rehabilitación de edificios'));
  assert.ok(!interesa('Subvención para la adquisición de libros'));
});

test('subvenciones: regiones, nombres, títulos y fechas', () => {
  assert.deepEqual(comunidadesDe([{ descripcion: 'ES707 - La Palma' }, { descripcion: 'ES61 - ANDALUCIA' }]), ['CN', 'AN']);
  assert.equal(nombrePropio('NUCIA, LA'), 'La Nucia');
  assert.equal(fechaEnTexto('15/12/2026'), '2026-12-15');
  assert.equal(fechaEnTexto('Hasta el 30 de septiembre de 2026'), '2026-09-30');
  assert.equal(fechaEnTexto('Veinte días desde la publicación'), undefined);
  assert.match(tituloLegible('CONVOCATORIA DE AYUDAS PARA LA COMPRA DE VIVIENDA EN LONGARES', 'LONGARES'), /ayudas para la compra de vivienda en Longares/i);
  const c = preparar({ numeroConvocatoria: '900001', nivel1: 'LOCAL', nivel2: 'LONGARES', fechaRecepcion: '2026-09-25' },
    { descripcion: 'Ayudas para la compra de vivienda joven', regiones: [{ descripcion: 'ES24 - ARAGON' }], fechaFinSolicitud: null, textFin: '15/12/2026', presupuestoTotal: 2000 });
  assert.deepEqual([c.quien, c.nivel, c.zonas, c.hasta, c.dinero], ['Longares', 'local', ['AR'], '2026-12-15', 2000]);
});

test('lo publicado pasa las mismas comprobaciones que lo nuevo', () => {
  const { convocatorias } = leer('convocatorias');
  validarConvocatorias(convocatorias, convocatorias);
  const normas = leer('normas');
  validarNormas(normas, normas);
  assert.deepEqual(Object.keys(normas).sort(), Object.keys(NORMAS).sort());
});

test('se rechaza lo que no cuadra', () => {
  const { convocatorias } = leer('convocatorias');
  assert.throws(() => validarConvocatorias([], convocatorias), /convocatorias/);
  assert.throws(() => validarConvocatorias(convocatorias.map((c) => ({ ...c, titulo: `${c.titulo} <script>` }))), /texto raro/);
  const normas = leer('normas');
  assert.throws(() => validarNormas({ ...normas, MD: { ...normas.MD, cambio: '2001-01-01' } }, normas), /MD ha vuelto atrás/);
  assert.throws(() => validarNormas({ MD: normas.MD }), /faltan/);
});
