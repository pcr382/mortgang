import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { apuntarCertificados, contar, filasCsv, juntar, repartir, validarEnergia } from './energia.mjs';
import { leerGastos, validarGastos } from './gastos.mjs';
import { abrirZip } from './zip.mjs';

const CAB = '\ufeffedif_direc;edif_refcat;edif_tipo;edif_fecha;cal_norenovglobal;cal_co2global\r\n';

test('CSV con comillas, puntos y comas y saltos de línea dentro', () => {
  assert.deepEqual([...filasCsv('a;b;c\r\n"x;1";"di ""hola""";\n"dos\nlíneas";2;3')], [['a', 'b', 'c'], ['x;1', 'di "hola"', ''], ['dos\nlíneas', '2', '3']]);
});

test('de cada vivienda queda el certificado más nuevo', () => {
  const r = new Map();
  const hoy = new Date(2026, 11, 26);
  apuntarCertificados(`${CAB}${[
    'CL A 1;0870621VK4707B0002BL;ViviendaIndividualEnBloque;15/06/2023;E;F',
    'CL A 1;0870621VK4707B0002BL;Vivendas;01/02/2014;;G',
    '"CL A; 1";0870621VK4707B;BloqueDeViviendaCompleto;01/01/2024;D;D',
    // Dos referencias juntas, una tienda, una fecha del futuro, sin letra y sin referencia
    'CL B;0120503WF5802S0001KR, 0120503WF5802S0002LT;ViviendaUnifamiliar;03/03/2020;B;A',
    'CL A 1;0870621VK4707B0001LK;LocalUsoTerciario;15/06/2023;A;A',
    'CL A 1;0870621VK4707B0003ZB;Vivendas;15/06/2028;A;A',
    'CL A 1;0870621VK4707B0004XN;Vivendas;15/06/2020;;',
    'CL A 1;NO TIENE;Vivendas;15/06/2020;C;C',
  ].join('\r\n')}`, r, hoy);
  const f = repartir(r);
  assert.deepEqual(f, { '012': { '0120503WF5802S': '0001BA20030002BA2003' }, '087': { '0870621VK4707B': '0000DD24010002EF2306' } });
  // Lo guardado se vuelve a leer igual, y lo nuevo se añade encima
  const otro = new Map();
  for (const x of Object.values(f)) juntar(x, otro);
  assert.equal(contar(otro), 4);
  apuntarCertificados(`${CAB}CL A 1;0870621VK4707B0002BL;Vivendas;15/06/2026;A;B\n`, otro, hoy);
  assert.equal(repartir(otro)['087']['0870621VK4707B'], '0000DD24010002AB2606');
  assert.throws(() => apuntarCertificados('a;b\n1;2\n', new Map()), /falta la columna/);
  assert.throws(() => validarEnergia(otro, 0), /sospechoso/);
});

test('lector de .zip', () => {
  const datos = Buffer.from('hola '.repeat(50));
  const c = deflateRawSync(datos);
  const n = Buffer.from('x.csv');
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt16LE(n.length, 26);
  const dir = Buffer.alloc(46); dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(8, 10); dir.writeUInt32LE(c.length, 20); dir.writeUInt16LE(n.length, 28);
  const fin = Buffer.alloc(22); fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(1, 10); fin.writeUInt32LE(30 + n.length + c.length, 16);
  const zip = abrirZip(Buffer.concat([local, n, c, dir, n, fin]));
  assert.deepEqual(zip.nombres, ['x.csv']);
  assert.deepEqual(zip.sacar('x.csv'), datos);
  assert.throws(() => abrirZip(Buffer.alloc(40)), /zip/);
});

test('gastos medios de la Agencia Tributaria', () => {
  const fila = (...c) => `<tr>${c.map((x) => `<td>${x}</td>`).join('')}</tr>`;
  const html = `Vivienda habitual: Total<table>${fila('Gastos de comunidad', '1', '2', '<b>1.046</b>')}${fila('Primas de contratos de seguro', '1', '2', '311')}${fila('Tributos, recargos y tasas', '1', '2', '419')}</table>`;
  assert.deepEqual(leerGastos(html), { comunidad: 1046, tributos: 419, seguros: 311 });
  assert.throws(() => leerGastos(html.replace('Total', 'No')), /total de alquileres/);
  const publicado = JSON.parse(readFileSync(new URL('../../public/vivienda/gastos.json', import.meta.url), 'utf8'));
  validarGastos(publicado);
  assert.throws(() => validarGastos({ ...publicado, zonas: { ES: publicado.zonas.ES } }), /comunidades/);
  assert.throws(() => validarGastos({ ...publicado, anio: 2020 }, publicado), /antiguos/);
});

test('ascensor, garaje y edad de las viviendas por ciudad', () => {
  const { ciudades } = JSON.parse(readFileSync(new URL('../../public/vivienda/ciudades.json', import.meta.url), 'utf8'));
  const { municipios } = JSON.parse(readFileSync(new URL('../../public/vivienda/buscador.json', import.meta.url), 'utf8'));
  assert.ok(Object.keys(ciudades).length > 140);
  for (const [c, x] of Object.entries(ciudades)) {
    assert.ok(c in municipios, c);
    assert.ok(Math.abs(x.edad.reduce((a, b) => a + b, 0) - 100) <= 2, `${c}: ${x.edad}`);
    assert.ok(x.ascensor > 0 && x.ascensor <= 100 && x.garaje > 0 && x.garaje <= 100, c);
  }
});
