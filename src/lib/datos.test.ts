import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bde, condicionesTipicas, euribor, ine, ofertas } from '../datos/index.ts';
import { aplicarOferta, casoInicial, codificar, crearCamino, decodificar, describir, describirAmortizacion, describirEscenario, HISTORIAS, hipotecaNueva, revisarCaso, tieneSinProductos } from './caso.ts';
import { duracion, euros, mesLargo, sumarMeses } from './formato.ts';
import { COMUNIDADES, comunidad, gastosEscritura, impuestoCompra } from './impuestos.ts';
import { simular } from './motor.ts';

test('impuestos: tipo general, por tramos y tipo único', () => {
  assert.equal(impuestoCompra(comunidad('MD'), 200_000, false), 12_000);
  assert.equal(impuestoCompra(comunidad('MD'), 200_000, true), 21_500);
  assert.equal(impuestoCompra(comunidad('CL'), 300_000, false), 25_000);
  assert.equal(impuestoCompra(comunidad('CT'), 1_000_000, false), 60_000 + 33_000 + 12_000);
  assert.equal(impuestoCompra(comunidad('AS'), 400_000, false), 36_000);
  assert.equal(gastosEscritura(200_000), 1700);
});

test('hay impuestos y datos del INE para las mismas 19 comunidades y ciudades', () => {
  assert.equal(COMUNIDADES.length, 19);
  assert.deepEqual(COMUNIDADES.map((c) => c.id).sort(), Object.keys(ine.comunidades).sort());
});

test('los datos oficiales están completos', () => {
  assert.ok(euribor.length > 300);
  for (let i = 1; i < euribor.length; i++) assert.equal(euribor[i].mes, sumarMeses(euribor[i - 1].mes, 1));
  assert.ok(bde.entidades.length >= 40);
  assert.match(bde.periodo, /^[1-4]\.º trimestre de 20\d\d$/);
  for (const h of HISTORIAS) assert.ok(euribor.some((p) => p.mes === h.desde));
  // «sube hasta el 5,39 %» sigue siendo cierto
  assert.equal(Math.max(...euribor.map((p) => p.valor)), 5.393);
});

test('las ofertas son coherentes', () => {
  assert.equal(new Set(ofertas.ofertas.map((o) => o.id)).size, ofertas.ofertas.length);
  for (const o of ofertas.ofertas) {
    if (o.tipo === 'variable' && o.meses === 0) assert.equal(o.tin, 0, o.id);
    else assert.ok(o.tin > 1 && o.tin < 6, o.id);
    assert.ok(o.fuente in ofertas.fuentes, o.id);
    assert.ok(o.fuente !== 'banco' || o.url?.startsWith('https://'), o.id);
    if (o.tipo === 'fija') assert.ok(o.meses === 0 && o.dif === 0, o.id);
    else assert.ok(o.dif > 0.2 && o.dif < 2 && (o.tipo === 'mixta' ? o.meses >= 36 : o.meses <= 36), o.id);
    // Las rebajas de los bancos nunca pasan de 1,6 puntos
    if (o.tinSin !== undefined) assert.ok(o.tinSin >= o.tin && o.tinSin - o.tin <= 1.6, o.id);
    if (o.difSin !== undefined) assert.ok(o.difSin > o.dif && o.difSin - o.dif <= 1.6, o.id);
    if (!o.productos) assert.ok(o.tinSin === undefined && o.difSin === undefined, o.id);
    assert.ok((o.comision ?? 0) <= 2 && (o.comisionVariable ?? 0) <= 0.25, o.id);
    for (const z of o.zona ?? []) assert.ok(COMUNIDADES.some((c) => c.id === z), o.id);
  }
  // En cualquier comunidad hay donde elegir
  for (const c of COMUNIDADES) assert.ok(ofertas.ofertas.filter((o) => !o.zona || o.zona.includes(c.id)).length > 40, c.id);
  for (const t of ['fija', 'mixta', 'variable'] as const) assert.ok(condicionesTipicas(t).tin > 1);
});

test('una oferta se aplica con sus comisiones, con productos y sin ellos', () => {
  const de = (id: string) => ofertas.ofertas.find((o) => o.id === id)!;
  const h = hipotecaNueva('fija', 100_000);
  const bankinter = aplicarOferta(h, de('bankinter-fija'), { costeSeguros: 400 });
  assert.equal(bankinter.comisionApertura, 0.5); // 500 € de 100.000
  assert.equal(bankinter.comisionAmortFijo, 0.5);
  assert.equal(simular(bankinter, crearCamino({ tipo: 'constante', valor: 3 })).productos, 400 * 30);
  const sin = aplicarOferta(h, de('bankinter-fija'), { costeSeguros: 400, sinProductos: true });
  assert.equal(sin.tin, 4.8);
  assert.equal(sin.vinculaciones.length, 0);
  // Lo que no se publica se supone lo peor que permite la ley
  const kutxa = aplicarOferta(h, de('kutxabank-variable'));
  assert.deepEqual([kutxa.comisionAmortFijo, kutxa.comisionAmortVariable, kutxa.mesesComisionVariable], [2, 0.25, 36]);
  assert.equal(aplicarOferta(h, de('abanca-variable')).mesesComisionVariable, 60);
  // Euríbor desde el primer mes
  const sur = aplicarOferta(h, de('caja-rural-del-sur-variable'));
  assert.equal(Math.round(simular(sur, crearCamino({ tipo: 'constante', valor: 3 })).filas[0].tin * 100) / 100, 3.49);
  assert.match(describir(sur), /^Euríbor \+ 0,49.% desde el principio$/);
  assert.match(describir(aplicarOferta(h, de('santander-variable'))), /6 meses, luego/);
  assert.equal(tieneSinProductos(de('caja-rural-de-navarra-fija')), false);
});

test('un caso se comparte por enlace y vuelve igual', () => {
  const c = casoInicial();
  c.nombre = 'Piso de la niña 🏠';
  c.hipoteca.amortizaciones = [{ id: 'a0', importe: 5000, mes: 12, cadaMeses: 12, modo: 'plazo', hastaMes: 60 }, { id: 'a1', importe: 2000, mes: 1, cadaMeses: 1, modo: 'cuota', total: true }];
  c.hipoteca.mesesCarencia = 12;
  c.hipoteca.vinculaciones = [{ id: 'v0', nombre: 'Vida de Banco Ñ, prima única', bonificacion: 0.125, costeAnual: 0, pagoUnico: 3000, activa: true }, { id: 'v1', nombre: 'Nómina', bonificacion: 0.5, costeAnual: 0, activa: false }];
  assert.deepEqual(decodificar(codificar(c)), c);
  assert.equal(decodificar('esto no es un caso'), undefined);
});

test('un enlace manipulado no rompe la web', () => {
  const c = revisarCaso({
    nombre: 7, precio: 'mucho', comunidad: 'XX', inicio: '2026-99', escenario: { tipo: 'historia', desde: '<b>' },
    hipoteca: { tipo: 'rara', capital: -5, meses: 1e9, tin: NaN, vinculaciones: 'no', amortizaciones: [{ importe: 1e99, mes: -4, cadaMeses: 0.2, modo: 'x' }, null] },
  });
  assert.equal(c.hipoteca.tipo, 'fija');
  assert.equal(c.hipoteca.meses, 600);
  assert.equal(c.hipoteca.capital, 1000);
  const raro = revisarCaso({ hipoteca: { vinculaciones: [{ nombre: ' ', pagoUnico: -5 }, { nombre: 'x'.repeat(90), pagoUnico: 1e12, bonificacion: 99 }, { pagoUnico: 'mil' }] } }).hipoteca.vinculaciones;
  assert.deepEqual(raro.map((v) => [v.nombre.length, v.pagoUnico, v.bonificacion]), [[8, undefined, 0], [60, 200_000, 5], [8, undefined, 0]]);
  assert.equal(c.escenario.tipo, 'constante');
  assert.ok(simular(c.hipoteca, crearCamino(c.escenario)).meses <= 600);
});

test('escenarios de Euríbor', () => {
  const sube = crearCamino({ tipo: 'camino', valor: 2, hasta: 4, anios: 2 });
  assert.deepEqual([sube(1), sube(13), sube(25), sube(300)], [2, 3, 4, 4]);
  assert.equal(crearCamino({ tipo: 'historia', desde: '2008-07' })(1), 5.393);
});

test('formato en español', () => {
  assert.equal(euros(1234.4).replace(/\s/g, ' '), '1.234 €');
  assert.equal(euros(-0.2).replace(/\s/g, ' '), '0 €');
  assert.equal(duracion(209), '17 años y 5 meses');
  assert.equal(duracion(13), '1 año y 1 mes');
  assert.equal(sumarMeses('2026-11', 14), '2028-01');
  assert.equal(mesLargo('2026-10'), 'octubre de 2026');
});

test('las condiciones se cuentan en palabras para el papel', () => {
  const limpio = (x: string) => x.replace(/\u00a0/g, ' ');
  const rebajada = { ...hipotecaNueva('variable'), mesesIniciales: 0, diferencial: 0.6, vinculaciones: [{ id: 'v', nombre: 'Nómina', bonificacion: 0.8, costeAnual: 0, activa: true }] };
  assert.equal(limpio(describir(rebajada)), 'Euríbor − 0,20 % desde el principio');
  assert.equal(limpio(describirEscenario({ tipo: 'constante', valor: 2.5 })), 'Siempre al 2,50 %');
  assert.equal(limpio(describirEscenario({ tipo: 'camino', valor: 2.5, hasta: 4, anios: 1 })), 'Del 2,50 % al 4,00 % en 1 año');
  assert.equal(describirEscenario({ tipo: 'historia', desde: HISTORIAS[1].desde }), HISTORIAS[1].nombre);
  assert.equal(describirEscenario({ tipo: 'historia', desde: '2010-03' }), 'Como desde marzo de 2010');
  const a = { id: 'a', importe: 200, mes: 1, cadaMeses: 1, modo: 'plazo' } as const;
  const de = (c: object) => limpio(describirAmortizacion({ ...a, ...c }, '2027-01'));
  assert.equal(de({}), '200 € cada mes desde enero de 2027, para reducir el plazo');
  assert.equal(de({ mes: 13, hastaMes: 24, modo: 'cuota' }), '200 € cada mes desde enero de 2028 hasta diciembre de 2028, para reducir la cuota');
  assert.equal(de({ importe: 10_000, mes: 24, cadaMeses: 0 }), '10.000 € en diciembre de 2028, para reducir el plazo');
  assert.equal(de({ importe: 3000, mes: 12, cadaMeses: 12 }), '3.000 € cada año desde diciembre de 2027, para reducir el plazo');
  assert.equal(de({ cadaMeses: 6 }), '200 € cada 6 meses desde enero de 2027, para reducir el plazo');
  assert.equal(de({ importe: 1200, total: true }), 'Lo que falte para pagar 1.200 € en total cada mes desde enero de 2027, para reducir el plazo');
});
