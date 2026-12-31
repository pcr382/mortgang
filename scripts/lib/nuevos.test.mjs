import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { crearBuscador } from './nombres.mjs';
import { A_MANO, AJUSTE, elegirAnio, leerAragon, leerCataluna, leerGva, leerSubidas, prepararNuevos, resumir, validarFuente, validarNuevos } from './nuevos.mjs';

const PUBLICADO = new URL('../../public/vivienda/', import.meta.url);
const leer = (f) => JSON.parse(readFileSync(new URL(`${f}.json`, PUBLICADO), 'utf8'));
const veces = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test('Comunitat Valenciana: de una fianza por línea al alquiler del medio', () => {
  const csv = `\uFEFFanyo_datos;cod_provincia;provincia;cod_municipio;municipio;cp;importe_fianza;devuelta\r\n${veces(41, (i) => `"2026";"46";"VALENCIA";"250";"VALÈNCIA";"46001";"${800 + i * 10}";"NO"`).join('\r\n')}\r\n"2026";"46";"VALENCIA";"001";"ADEMUZ";"46140";"300.5";"SÍ"\r\n"2026";"46";"VALENCIA";"250";"VALÈNCIA";"46001";"15";"NO"\r\n`;
  const contratos = leerGva(csv);
  assert.equal(contratos.length, 43);
  assert.deepEqual(contratos.at(-2), ['46001', 300.5]);
  const z = resumir(contratos, veces(200, () => ['46250', 900]));
  // La fianza de 15 € es un error y un solo contrato no da para un precio; 41 no dan para decir cuánto ha subido
  assert.deepEqual(z['46250'], [1000, 41, null, 900, 1100]);
  assert.equal(resumir([...contratos, ...veces(60, () => ['46250', 1000])], veces(200, () => ['46250', 900]))['46250'][2], 900);
  assert.equal(z['46001'], undefined);
  assert.equal(z.P46[1], 42);
  assert.deepEqual(z.C10, z.P46);
  assert.throws(() => leerGva('a;b\n1;2'), /falta la columna/);
});

test('el año en curso cuenta cuando ya tiene bastantes contratos', () => {
  assert.equal(elegirAnio({ 2025: 1000, 2026: 499 }), 2025);
  assert.equal(elegirAnio({ 2024: 900, 2025: 1000, 2026: 500 }), 2026);
  assert.equal(elegirAnio({ 2026: 5 }), 2026);
});

test('Cataluña: el último periodo completo, frente al mismo del año anterior', () => {
  const filas = (any, periode, renda) => veces(301, (i) => ({ any, periode, codi_territorial: `08${String(i).padStart(3, '0')}`, habitatges: '100', renda: String(renda) }));
  const d = leerCataluna([...filas('2026', 'gener-març', 9999), ...filas('2026', 'gener-juny', 1100), ...filas('2025', 'gener-juny', 1000), ...filas('2025', 'gener-desembre', 1050)]);
  assert.equal(d.periodo, 'enero a junio de 2026');
  assert.deepEqual([d.anio, d.media, d.zonas['08019'], d.zonas.P08, d.zonas.C09], [2026, true, [1100, 100, 1000], [1100, 30_100, 1000], [1100, 30_100, 1000]]);
  // A primeros de año solo hay un trimestre: se queda con el año anterior entero
  assert.equal(leerCataluna([...filas('2027', 'gener-març', 9999), ...filas('2026', 'gener-desembre', 1100)]).periodo, '2026');
  assert.throws(() => leerCataluna([]), /ningún periodo/);
});

test('Aragón: nombres con el artículo detrás y comas dentro de las comillas', () => {
  const a = new Date().getFullYear() - 1;
  const linea = (municipio, renta, tipo = 'Vivienda') => `${a},50,1,"GALVE, LUIS",${municipio},${tipo},${a},${renta},${renta},`;
  const csv = ['anyo,codigo_provincia,clave_calle,nombre_calle,nombre_municipio,tipo,anyo_devolucion,total_rentas,total_importes,total_devolucion',
    ...veces(30, () => linea('ZARAGOZA', 700)), ...veces(30, () => linea('"MUELA,LA"', 600)), linea('ZARAGOZA', 5000, 'Local'), linea('NO EXISTE', 500)].join('\n');
  const d = leerAragon(csv, crearBuscador([['50297', 'Zaragoza'], ['50182', 'La Muela']]));
  assert.deepEqual([d.anio, d.zonas['50297'][0], d.zonas['50182'][0], d.zonas.P50[1]], [a, 700, 600, 61]);
});

test('subida de los contratos nuevos: la publicada y, después, la del último año', () => {
  const serie = (n, v) => ({ Nombre: `${n}. Índice. Nuevo contrato.  `, Data: Object.entries(v).map(([Anyo, Valor]) => ({ Anyo: Number(Anyo), Valor })) });
  const s = [serie('Almería', { 2023: 100, 2024: 110 }), serie('Coruña, A', { 2023: 100, 2024: 105 }), serie('Valencia/València', { 2023: 100, 2024: 120 }), { Nombre: 'Almería. Total. Índice.', Data: [] }];
  const d = leerSubidas(s, 2024, 2026);
  assert.ok(Math.abs(d.P04 - 1.21) < 1e-9 && Math.abs(d.P15 - 1.1025) < 1e-9 && Math.abs(d.P46 - 1.44) < 1e-9);
  assert.equal(leerSubidas(s, 2024, 2024).P04, 1);
  // Con un año más publicado se usa el dato de verdad
  assert.ok(Math.abs(leerSubidas([serie('Almería', { 2023: 100, 2024: 110, 2025: 115.5 })], 2024, 2026).P04 - 1.05 ** 2) < 1e-9);
});

test('lo publicado: factores posibles, y la estimación acierta donde se puede comprobar', () => {
  const d = leer('alquiler/nuevos');
  const { zonas, anios } = leer('alquiler/resumen');
  validarNuevos(d);
  assert.equal(d.base, anios.at(-1));
  assert.ok(d.margen[0] > 0.7 && d.margen[0] < 1 && d.margen[1] > 1 && d.margen[1] < 1.4, String(d.margen));
  const { municipios } = leer('buscador');
  for (const [z, [fuente, valor]] of Object.entries(d.publicados)) {
    assert.ok(fuente in d.fuentes && valor >= 150 && valor <= 4500, z);
    assert.ok(/^[PC]\d\d$/.test(z) || z in municipios, z);
  }
  // Un contrato nuevo cuesta más que la mitad de los que ya hay, en todas las provincias
  for (const [z, [piso]] of Object.entries(zonas)) if (d.factores[z]) assert.ok(piso[6] * d.factores[z] > piso[4], `${z}: ${piso[6] * d.factores[z]} y ${piso[4]}`);
  for (const f of Object.values(A_MANO)) for (const z of Object.keys(f.zonas)) assert.ok(z in d.publicados, z);

  // Comprobaciones antes de publicar
  const gva = { anio: 2026, zonas: Object.fromEntries(Object.entries(d.publicados).filter(([, [f]]) => f === 'gva').map(([z, [, ...x]]) => [z, x])) };
  validarFuente('gva', gva, gva);
  assert.throws(() => validarFuente('gva', { ...gva, zonas: { P46: gva.zonas.P46 } }), /solo 1 zonas/);
  assert.throws(() => validarFuente('gva', { ...gva, anio: 2025 }, gva), /más antiguos/);
  assert.throws(() => validarFuente('gva', { ...gva, zonas: { ...gva.zonas, P46: [gva.zonas.P46[0] * 2, 100] } }, gva), /cambiado demasiado/);
  assert.throws(() => validarNuevos({ ...d, factores: { ...d.factores, P04: NaN } }), /factor/);
  assert.throws(() => validarNuevos({ ...d, centro: 1.3 }), /se desvía/);
});

test('sin datos publicados, una provincia se estima con su cuarto caro y su subida', () => {
  const filas = Object.assign({}, leer('alquiler/resumen').zonas, ...readdirSync(new URL('alquiler/', PUBLICADO)).filter((f) => /^\d\d\.json$/.test(f)).map((f) => leer(`alquiler/${f.slice(0, 2)}`).zonas));
  const { PROVINCIAS } = Object.fromEntries([['PROVINCIAS', Object.keys(leer('alquiler/resumen').zonas).filter((z) => z[0] === 'P')]]);
  const nombres = { P04: 'Almería' };
  const series = PROVINCIAS.map((z) => ({ Nombre: `${nombres[z] ?? z}. Índice. Nuevo contrato.`, Data: [{ Anyo: 2023, Valor: 100 }, { Anyo: 2024, Valor: 110 }] }));
  const d = prepararNuevos({ fuentes: { gva: { anio: 2026, zonas: { P46: [900, 100] } } }, series, filas, base: 2024 });
  assert.equal(d.factores.P04, Math.round(AJUSTE * 1.21 * 1000) / 1000);
  assert.equal(d.factores.P46, Math.round((900 / filas.P46[0][6]) * 1000) / 1000);
});
