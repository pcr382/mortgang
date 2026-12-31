import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { crc32, deflateRawSync } from 'node:zlib';
import { aTrimestre, escribirTrimestre, leerMunicipios, leerVentas, leerZonas } from './ministerio.mjs';
import { crearBuscador, normalizar, ponerArticulo } from './nombres.mjs';
import { leerBaleares } from './nuevos.mjs';
import { leerSerpavi } from './serpavi.mjs';
import { datosUrbanos, leerSeries, TABLAS_INE } from './urbanos.mjs';
import { prepararAlquiler, validarAlquiler, validarCompra } from './vivienda.mjs';
import { abrirXlsx } from './xlsx.mjs';
import { zonaMinisterio } from './zonas.mjs';

const PUBLICADO = new URL('../../public/vivienda/', import.meta.url);
const leer = (f) => JSON.parse(readFileSync(new URL(`${f}.json`, PUBLICADO), 'utf8'));
const q = (t) => aTrimestre(...t.split('-').map(Number));

test('nombres de municipios, los escriba como los escriba el Ministerio', () => {
  assert.equal(ponerArticulo('Ejido, El'), 'El Ejido');
  assert.equal(ponerArticulo("Hospitalet de Llobregat, L'"), "L'Hospitalet de Llobregat");
  assert.equal(ponerArticulo('Coruña, A'), 'A Coruña');
  assert.equal(normalizar('Ejido (El)'), normalizar('El Ejido'));
  const buscar = crearBuscador([
    ['04902', 'El Ejido'], ['04066', 'Níjar'], ['08101', "L'Hospitalet de Llobregat"], ['03065', 'Elx / Elche'], ['15030', 'A Coruña'], ['01059', 'Vitoria-Gasteiz'],
    ['28001', 'Villanueva'], ['28002', 'Villanueva del Pardillo'], ['50001', 'Mieres'], ['33037', 'Mieres'],
  ]);
  for (const [p, nombre, codigo] of [
    ['04', 'Ejido (El)', '04902'], ['04', 'Nijar', '04066'], ['08', "Hospitalet de Llobregat (L')", '08101'], ['03', 'Elche/Elx', '03065'], ['03', 'Elche', '03065'],
    ['15', 'Coruña (A)', '15030'], ['01', 'Vitoria', '01059'], ['28', 'Villanueva', '28001'], ['28', 'Villanueva del Pardillo', '28002'],
    // Sin provincia, solo si no hay duda
    [undefined, 'Níjar', '04066'], [undefined, 'Mieres', undefined], ['04', 'Atlántida', undefined],
  ]) assert.equal(buscar(p, nombre), codigo, `${p} ${nombre}`);
});

test('comunidades y provincias del Ministerio', () => {
  for (const [nombre, zona] of [
    ['TOTAL NACIONAL', 'ES'], ['Andalucía', 'C01'], ['Asturias (Principado de )', 'P33'], ['Araba/Alava', 'P01'], ['Balears (Illes)', 'P07'], ['Coruña (A)', 'P15'],
    ['Comunitat Valenciana', 'C10'], ['Valencia/València', 'P46'], ['Madrid (Comunidad de)', 'P28'], ['Rioja (La)', 'P26'], ['Castilla-La Mancha', 'C08'], ['Palmas (Las)', 'P35'],
    ['Ceuta y Melilla', undefined], ['Melilla', 'P52'], ['Fuente: Ministerio', undefined],
  ]) assert.equal(zonaMinisterio(nombre), zona, nombre);
});

const CABECERA = [[, , 'Año 2025', , , , 'Año 2026'], [, , '1º', '2º', '3º', '4º', '1º', '2º']];
test('tablas del Ministerio: por zonas, por municipios y ventas', () => {
  assert.equal(escribirTrimestre(q('2026-2')), '2026-2');
  const zonas = leerZonas([{ nombre: 'A', filas: [['título'], ...CABECERA, [, 'TOTAL NACIONAL', 1, 2, 3, 4, 5, 6], [, 'Almería', 0, 'n.r', 1300.5], [, 'Fuente', 9]] }, { nombre: 'sin datos', filas: [['nada']] }]);
  assert.deepEqual(Object.keys(zonas), ['ES', 'P04']);
  assert.equal(zonas.ES.get(q('2026-2')), 6);
  // Ni el cero ni «n.r» son un precio
  assert.deepEqual([...zonas.P04], [[q('2025-3'), 1300.5]]);

  const buscar = crearBuscador([['04902', 'El Ejido'], ['04013', 'Almería'], ['14021', 'Córdoba'], ['14999', 'Villanueva de Córdoba'], ['51001', 'Ceuta']]);
  const perdidos = [];
  const m = leerMunicipios([
    { nombre: 'T2A2026', filas: [[], [, 'Provincia', 'Municipio'], [, , , 'Hasta cinco años', 'Más de cinco', 'Total'], [, 'Almería', 'Almería', 2000, 1500, 1550], [, , 'Ejido (El)', 'n.r', 1200, 1210], [, , 'Atlántida', 1, 1, 1]] },
    { nombre: 'T4A2008', filas: [[, 'Provincia', 'Municipio', 'Total'], [], [, 'Almería', 'Almería', 1900]] },
    { nombre: 'Índice', filas: [[, 'Provincia']] },
  ], buscar, perdidos);
  assert.deepEqual([...m['04013'].nueva], [[q('2026-2'), 2000]]);
  assert.deepEqual([...m['04013'].total], [[q('2026-2'), 1550], [q('2008-4'), 1900]]);
  assert.equal(m['04902'].nueva.size, 0);
  assert.deepEqual(perdidos, ['04 Atlántida']);

  const filas = [
    [, , 'Año 2024', , , , 'Año 2025', , , , 'Año 2026'], [, , '1º', '2º', '3º', '4º', '1º', '2º', '3º', '4º', '1º', '2º'],
    [, 'ANDALUCÍA', 9, 9, 9, 9, 9, 9, 9, 9, 9, 9], [, 'Almería'], [, 'Almería', 0, 0, 1, 2, 3, 4, 5, 6, 7, 8], [, 'Córdoba'], [, 'Villanueva de Córdoba', 0, 0, 1, 1, 1, 1, '-', 1, 1, 1], [, 'Córdoba', 0, 0, 1, 1, 1, 1, 2, 2, 2, 2],
    [, 'CEUTA', 0, 0, 1, 1, 1, 1, 3, 3, 3, 3], [, '* nota'],
  ];
  const v = leerVentas([{ filas }], buscar);
  assert.equal(escribirTrimestre(v.trimestre), '2026-2');
  assert.deepEqual(v.ventas, { '04013': [26, 10], 14999: [3, 4], 14021: [8, 4], 51001: [12, 4] });
  assert.throws(() => leerVentas([{ filas: [['cambio']] }], buscar), /trimestres/);
});

/** Un .xlsx mínimo hecho a mano */
function xlsx(hojas) {
  const letra = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
  const cadenas = [...new Set(hojas.flatMap(([, filas]) => filas.flat().filter((x) => typeof x === 'string')))];
  const celda = (x, i, f) => (x === undefined ? '' : typeof x === 'string' ? `<c r="${letra(i)}${f}" s="1" t="s"><v>${cadenas.indexOf(x)}</v></c>` : `<c r="${letra(i)}${f}"><f>1+1</f><v>${x}</v></c>`);
  const partes = {
    'xl/workbook.xml': `<sheets>${hojas.map(([n], i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>`,
    'xl/_rels/workbook.xml.rels': hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join(''),
    'xl/sharedStrings.xml': cadenas.map((c) => `<si><t xml:space="preserve">${c.replaceAll('&', '&amp;')}</t></si>`).join(''),
    ...Object.fromEntries(hojas.map(([, filas], i) => [`xl/worksheets/sheet${i + 1}.xml`, filas.map((r, f) => `<row r="${f + 1}">${Array.from(r, (x, c) => celda(x, c, f + 1)).join('')}</row>`).join('')])),
  };
  const cuerpo = [];
  const indice = [];
  let sitio = 0;
  for (const [nombre, texto] of Object.entries(partes)) {
    const datos = deflateRawSync(Buffer.from(texto));
    const comun = Buffer.alloc(26);
    [[20, 0], [0, 2], [8, 4], [0, 6]].forEach(([v, o]) => comun.writeUInt16LE(v, o));
    comun.writeUInt32LE(crc32(texto), 10); comun.writeUInt32LE(datos.length, 14); comun.writeUInt32LE(Buffer.byteLength(texto), 18); comun.writeUInt16LE(nombre.length, 22);
    const local = Buffer.concat([Buffer.from('PK\x03\x04'), comun, Buffer.from(nombre), datos]);
    const fin = Buffer.alloc(14); fin.writeUInt32LE(sitio, 10);
    indice.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00'), comun, fin, Buffer.from(nombre)]));
    cuerpo.push(local);
    sitio += local.length;
  }
  const cola = Buffer.alloc(18);
  const directorio = Buffer.concat(indice);
  cola.writeUInt16LE(indice.length, 4); cola.writeUInt16LE(indice.length, 6); cola.writeUInt32LE(directorio.length, 8); cola.writeUInt32LE(sitio, 12);
  return Buffer.concat([...cuerpo, directorio, Buffer.from('PK\x05\x06'), cola]);
}

test('lector de .xlsx', async () => {
  const libro = abrirXlsx(xlsx([['Uno', [['Año & más', undefined, 3.5], [], [undefined, 7]]], ['Dos', [['x']]]]));
  assert.deepEqual(libro.hojas.map((h) => h.nombre), ['Uno', 'Dos']);
  const filas = [];
  await libro.filas(libro.hojas[0].ruta, (r) => filas.push([...r]));
  assert.deepEqual(filas, [['Año & más', undefined, 3.5], [], [undefined, 7]]);
  assert.throws(() => abrirXlsx(Buffer.from('<html>esto no es un xlsx</html>')), /xlsx/);
});

test('SERPAVI: pisos y casas de cada zona', async () => {
  const columnas = ['23', '24'].flatMap((a) => ['VC', 'VU'].flatMap((t) => [`BI_ALVHEPCO_T${t}_${a}`, `ALQM2_LV_M_${t}_${a}`, `ALQM2_LV_25_${t}_${a}`, `ALQM2_LV_75_${t}_${a}`, `ALQTBID12_M_${t}_${a}`, `ALQTBID12_25_${t}_${a}`, `ALQTBID12_75_${t}_${a}`, `SLVM2_M_${t}_${a}`]));
  const hoja = (nombre, clave, codigo, valores) => [nombre, [['Título'], [clave, 'NOMBRE', ...columnas], [codigo, 'x', ...valores]]];
  const nada = Array(8).fill(undefined);
  const todo = [...[40, 5.514, 4, 7, 400, 300, 500, 80], ...nada, ...[50, 6.006, 4.55, 8.1, 450.4, 350, 550, 82], ...nada];
  const s = await leerSerpavi(xlsx([hoja('CCAA', 'CCAA', '01', todo), hoja('Provincias', 'CPRO', '04', todo), hoja('Municipios', 'CUMUN', '04013', todo), hoja('Distritos', 'CUDIS', '0401301', todo), hoja('Secciones', 'CUSEC', '0401301001', [...todo.slice(0, 16), ...Array(16).fill(undefined)])]));
  assert.deepEqual(s.anios, [2023, 2024]);
  assert.deepEqual(Object.keys(s.zonas).sort(), ['04013', '0401301', '0401301001', 'C01', 'P04']);
  assert.deepEqual(s.zonas['04013'], { piso: { actual: [50, 601, 455, 810, 450, 350, 550, 82], serie: [551, 601] } });
  // Sin dato el último año: queda la evolución
  assert.deepEqual(s.zonas['0401301001'], { piso: { actual: null, serie: [551, null] } });
  const f = prepararAlquiler(s);
  assert.deepEqual(f['04'].zonas['04013'], [[50, 601, 455, 810, 450, 350, 550, 82], [551, 601]]);
  assert.deepEqual(Object.keys(f['04-s'].zonas), ['0401301', '0401301001']);
  assert.deepEqual(Object.keys(f.resumen.zonas).sort(), ['C01', 'P04']);
  await assert.rejects(leerSerpavi(xlsx([['Otra', [['x']]]])), /falta la hoja/);
});

test('Baleares: contratos nuevos de cada municipio', async () => {
  const precios = [['PRECIOS MEDIOS'], [undefined, 'Codigo', 'UBICACIÓN', 'MEDIA 2025', 'MEDIA 2026'], [undefined, undefined, 'MALLORCA', 1400, 1500], [undefined, '07040', 'Palma', 1406.2, 1500], [undefined, '07004', 'Algaida', 1219, 1300], [undefined, undefined, 'ILLES BALEARS', 1390, 1450]];
  const cuantos = [[undefined, undefined, undefined, 2025, 2026], [undefined, '07040', 'Palma', 2000, 2100], [undefined, '07004', 'Algaida', 13, 12], [undefined, undefined, 'TOTAL ILLES BALEARS', 4500, 4600]];
  const d = await leerBaleares(xlsx([['PORTADA', []], ['PRECIO DE NUEVOS ALQUILERES', precios], ['N.º FIANZAS REGISTRADAS', cuantos]]));
  // En Algaida hay muy pocos contratos
  assert.deepEqual([d.anio, d.zonas], [2026, { '07040': [1500, 2100, 1406], P07: [1450, 4600, 1390] }]);
});

test('INE: municipios, barrios y alquiler por mes', async () => {
  const serie = (variable, Codigo, datos, Nombre = '') => ({ MetaData: [{ T3_Variable: 'Indicadores', Codigo: '1' }, { T3_Variable: variable, Codigo, Nombre }], Data: datos.map(([Anyo, Valor]) => ({ Anyo, Valor })) });
  const municipios = [['04013', 'Almería'], ['41091', 'Sevilla'], ['12040', 'Castellón de la Plana / Castelló de la Plana']];
  const perdidas = [];
  assert.deepEqual(leerSeries([
    serie('Municipios', '04013', [[2025, 1500], [2024, null], [2023, 0]]), serie('Total Nacional', '00', [[2025, 2000]]), { Data: [] },
    // Las ciudades grandes traen el código europeo, no el de municipio
    serie('Municipios', 'ES004C', [[2025, 2500]], 'Sevilla'), serie('Municipios', 'ES069C', [[2025, 1400]], 'Castelló de la Plana'), serie('Municipios', 'ES999C', [[2025, 1]], 'Atlántida'),
  ], crearBuscador(municipios), perdidas), { '04013': new Map([[2025, 1500]]), ES: new Map([[2025, 2000]]), 41091: new Map([[2025, 2500]]), 12040: new Map([[2025, 1400]]) });
  assert.deepEqual(perdidas, ['Atlántida']);
  const pedidas = [];
  const zonas = await datosUrbanos(municipios, async (tabla, indicador) => {
    pedidas.push(indicador);
    return tabla === TABLAS_INE.municipios ? [serie('Municipios', '04013', [[2025, 1500]])] : [serie('Municipios', '04013', [[2025, 1]]), serie('Subciudad', 'ES013D01001', [[2024, 120]]), serie('Total Nacional', '00', [[2024, 120]])];
  });
  assert.equal(pedidas.length, 18);
  assert.equal(zonas['04013'].m2.total.get(2025), 1500);
  // El €/m² del alquiler viene por año
  assert.equal(zonas.ES013D01001.alquiler.m2.get(2024), 10);
  assert.equal(zonas.ES013D01001.alquiler.mes.get(2024), 120);
  await assert.rejects(datosUrbanos(municipios, async () => [serie('Municipios', 'ES999C', [[2025, 1]], 'Atlántida')]), /sin reconocer: Atlántida/);
});

test('los precios publicados pasan la validación, y uno disparatado no', () => {
  const provincias = Object.fromEntries(readdirSync(new URL('compra/', PUBLICADO)).filter((f) => /^\d\d\.json$/.test(f)).map((f) => [f.slice(0, 2), leer(`compra/${f.slice(0, 2)}`)]));
  const compra = { resumen: leer('resumen'), provincias };
  const bien = { sinCodigo: [] };
  validarCompra(compra, bien, compra.resumen);
  const con = (cambio) => { const c = { resumen: structuredClone(compra.resumen), provincias }; cambio(c.resumen); return c; };
  assert.throws(() => validarCompra(con((r) => { r.zonas.P04.m2.total[0] *= 100; }), bien), /precio por metro de alguna provincia/);
  assert.throws(() => validarCompra(con((r) => { r.zonas.ES.m2.total[0] *= 2; }), bien), /variación anual/);
  assert.throws(() => validarCompra(con((r) => { r.zonas.ES.ventas.nueva[0] *= 1.5; }), bien), /no suman/);
  assert.throws(() => validarCompra(con((r) => { r.fechas.m2 = '2020-1'; }), bien, compra.resumen), /más antiguo/);
  assert.throws(() => validarCompra(compra, { sinCodigo: Array(60).fill('04 X') }), /sin reconocer/);

  const ficheros = Object.fromEntries(readdirSync(new URL('alquiler/', PUBLICADO)).map((f) => [f.replace('.json', ''), leer(`alquiler/${f.replace('.json', '')}`)]));
  const conMapa = new Set(readdirSync(new URL('mapa/', PUBLICADO)).filter((f) => f.endsWith('-s.json')).flatMap((f) => Object.keys(leer(`mapa/${f.replace('.json', '')}`).g)));
  validarAlquiler(ficheros, conMapa, ficheros.resumen);
  assert.throws(() => validarAlquiler(ficheros, new Set(), ficheros.resumen), /mapas\.mjs/);
  assert.throws(() => validarAlquiler({ ...ficheros, resumen: { ...ficheros.resumen, anios: [2024] } }, conMapa), /años/);
});
