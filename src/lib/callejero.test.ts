import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import { buscarZonas, prepararMunicipios, prepararZonas } from './busqueda.ts';
import { buscarCalles, buscarCallesEn, conCatastro, enlaceCatastro, escribirCalle, leerLineas, llano, portalEn, separarMunicipio, trazadoDe } from './callejero.ts';
import type { Buscador } from './vivienda.ts';

const buscador = JSON.parse(readFileSync(new URL('../../public/vivienda/buscador.json', import.meta.url), 'utf8')) as Buscador;
const municipios = prepararMunicipios(buscador);

const deVerdad = globalThis.fetch;
afterEach(() => { globalThis.fetch = deVerdad; });
/** El callejero, de mentira: responde con lo que se le diga y apunta qué se le ha pedido */
function callejero(responder: (url: URL) => unknown): string[] {
  const pedidos: string[] = [];
  globalThis.fetch = (async (url: string) => {
    pedidos.push(decodeURIComponent(url));
    const r = responder(new URL(url));
    return r === undefined ? new Response(null, { status: 204 }) : r instanceof Response ? r : Response.json(r);
  }) as typeof fetch;
  return pedidos;
}
const fila = (id: string, address: string, muniCode: string, mas = {}) => ({ id, type: 'callejero', address, muni: buscador.municipios[muniCode], muniCode, province: 'X', provinceCode: muniCode.slice(0, 2), lat: 0, lng: 0, geom: null, refCatastral: null, portalNumber: null, extension: null, tip_via: null, ...mas });

test('nombres de calles y de sitios', () => {
  assert.equal(escribirCalle('CALLE DE ALCALA'), 'Calle de Alcala');
  assert.equal(escribirCalle('  GRAN VIA DE LES CORTS CATALANES '), 'Gran Via de les Corts Catalanes');
  assert.equal(llano("L'Hospitalet de Llobregat"), 'l hospitalet de llobregat');
  assert.equal(llano('Peñíscola / Peníscola'), 'peniscola peniscola');
});

test('separa el municipio de la calle solo cuando de verdad es un municipio', () => {
  const de = (t: string) => { const r = separarMunicipio(t, municipios); return r && [r.calle, r.municipio.codigo]; };
  assert.deepEqual(de('Gran Vía 32, Madrid'), ['Gran Vía 32', '28079']);
  assert.deepEqual(de('gran via 32 madrid'), ['gran via 32', '28079']);
  assert.deepEqual(de('calle real 10 el ejido'), ['calle real 10', '04902']);
  assert.deepEqual(de('calle mayor alicante'), ['calle mayor', '03014']);
  assert.deepEqual(de("carrer major l'hospitalet de llobregat"), ['carrer major', '08101']);
  assert.deepEqual(de('calle real la coruña'), ['calle real', '15030']);
  // Son nombres de calle enteros
  for (const t of ['calle madrid', 'calle granada', 'paseo de almeria', 'calle alhambra de granada', 'avenida de la constitucion', 'madrid', 'gran via 32']) assert.equal(de(t), undefined, t);
});

test('busca zonas por cualquiera de sus nombres', () => {
  const zonas = prepararZonas(buscador);
  const ids = (t: string) => buscarZonas(zonas, t).map((z) => z.id);
  assert.deepEqual(ids('almeria').slice(0, 2), ['04013', 'P04']);
  assert.deepEqual(ids('ALMERÍA').slice(0, 2), ['04013', 'P04']);
  assert.equal(ids('la coruña')[0], '15030');
  assert.equal(ids('hospitalet')[0], '08101');
  assert.equal(ids('elche')[0], '03065');
  assert.equal(ids('andalucia')[0], 'C01');
  assert.equal(ids('espana')[0], 'ES');
  assert.ok(ids('goya').some((id) => buscador.barrios[id]?.[1] === '28079'));
  assert.ok(ids('ejido').includes('04902'));
  assert.deepEqual(ids('a'), []);
  assert.deepEqual(ids('zzzzz'), []);
  assert.ok(ids('san').length <= 6);
});

test('calles: primero las del municipio que se mira, sin repetidas ni otras cosas', async () => {
  const pedidos = callejero((u) => (u.searchParams.has('municipio_filter')
    ? [fila('1', 'CALLE GRANADA NUEVA, Almería', '04013'), fila('2', 'CALLE GRANADA, Almería', '04013')]
    : [fila('9', 'Granada', '18087', { type: 'Municipio' }), fila('3', 'CALLE GRANADA, Madrid', '28079'), fila('2', 'CALLE GRANADA, Almería', '04013')]));
  const lista = await buscarCalles('calle granada', { codigo: '04013', nombre: 'Almería' });
  assert.deepEqual(lista.map((l) => [l.id, l.nombre, l.nombreMunicipio]), [['2', 'Calle Granada', 'Almería'], ['1', 'Calle Granada Nueva', 'Almería'], ['3', 'Calle Granada', 'Madrid']]);
  assert.equal(pedidos.length, 2);
  // Al callejero solo se le manda lo escrito y el municipio
  assert.ok(pedidos.every((p) => /^https:\/\/www\.cartociudad\.es\/geocoder\/api\/geocoder\/candidates\?limit=12&q=calle granada(&municipio_filter=Almería)?$/.test(p)));

  callejero(() => [fila('4', 'CALLE GRAN VIA 32, Madrid', '28079', { type: 'portal', portalNumber: 32, lat: 40.4, lng: -3.7, refCatastral: '0545503VK4704F' }), fila('5', 'CALLE GRAN VIA, Mula', '30029')]);
  const [portal, ...otras] = await buscarCallesEn('gran via 32', { codigo: '28079', nombre: 'Madrid' });
  assert.deepEqual(otras, []);
  assert.deepEqual([portal.nombre, portal.tipo, portal.punto, portal.refCatastral], ['Calle Gran Via, 32', 'portal', [40.4, -3.7], '0545503VK4704F']);
});

test('trazado de una calle y portal más cercano', async () => {
  assert.deepEqual(leerLineas('MULTILINESTRING((-2.45 36.84,-2.46 36.85),(-2.4 36.8, -2.41 36.81))'), [[[36.84, -2.45], [36.85, -2.46]], [[36.8, -2.4], [36.81, -2.41]]]);
  assert.deepEqual(leerLineas(null), []);
  const calle = { id: '040130001', tipo: 'calle', nombre: 'Calle Granada', municipio: '04013', nombreMunicipio: 'Almería', provincia: 'Almería' } as const;
  callejero(() => ({ geom: 'LINESTRING(-2.45 36.84,-2.46 36.85)' }));
  assert.equal((await trazadoDe(calle))[0].length, 2);
  callejero(() => ({ geom: null }));
  await assert.rejects(trazadoDe(calle), /dibujada/);

  const pedidos = callejero(() => fila('7', 'GRANADA', '04013', { tip_via: 'CALLE', portalNumber: 12, lat: 36.84, lng: -2.45 }));
  assert.equal((await portalEn([36.8412345678, -2.4567891234]))?.nombre, 'Calle Granada, 12');
  assert.match(pedidos[0], /lon=-2\.45679&lat=36\.84123$/);
  callejero(() => undefined);
  assert.equal(await portalEn([0, 0]), undefined);
  callejero(() => new Response('error', { status: 500 }));
  await assert.rejects(buscarCalles('calle granada'), /500/);
});

test('enlace al Catastro: el año nuevo, desde octubre, y sin País Vasco ni Navarra', () => {
  assert.match(enlaceCatastro('0545503VK4704F0001XX', new Date(2026, 8, 30)), /refcat=0545503VK4704F&.*ANYOZV=2026$/);
  assert.match(enlaceCatastro('0545503VK4704F', new Date(2026, 9, 1)), /ANYOZV=2027$/);
  assert.deepEqual(['01', '20', '31', '48', '04'].map(conCatastro), [false, false, false, false, true]);
});
