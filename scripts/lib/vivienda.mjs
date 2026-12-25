// Prepara los ficheros de «Mercado» (public/vivienda/) a partir de las fuentes oficiales:
//
//   resumen.json         lo último de España, comunidades y provincias
//   compra/{ES,pp}.json  series de compra de la provincia, sus municipios y sus barrios
//   alquiler/resumen.json, alquiler/{pp}.json y alquiler/{pp}-s.json
//                        alquileres de provincias, municipios y (-s) distritos y secciones
//
// Las series van como {desde, v}: el primer periodo («2004-1» o un año) y los valores seguidos.
import { comunidadDe, PROVINCIAS, zonaComunidad } from '../../src/lib/zonas.ts';
import { escribirTrimestre } from './ministerio.mjs';

const TIPOS = ['total', 'nueva', 'usada', 'protegida'];
const decimales = (d) => (x) => Math.round(x * 10 ** d) / 10 ** d;
const entero = decimales(0);

/** Map(periodo → valor) → {desde, v}; los huecos de en medio quedan como null */
function serie(mapa, redondear, nombrar) {
  if (!mapa?.size) return undefined;
  const claves = [...mapa.keys()];
  const [a, b] = [Math.min(...claves), Math.max(...claves)];
  return { desde: nombrar(a), v: Array.from({ length: b - a + 1 }, (_, i) => { const x = mapa.get(a + i); return x === undefined ? null : redondear(x); }) };
}
const trimestral = (m, r) => serie(m, r, escribirTrimestre);
const anual = (m, r) => serie(m, r, (a) => a);

/** Quita los apartados vacíos */
const limpio = (o) => {
  const e = Object.entries(o).filter(([, v]) => v !== undefined && (typeof v !== 'object' || v === null || Object.keys(v).length));
  return e.length ? Object.fromEntries(e) : undefined;
};
const cada = (o, f) => limpio(Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k, f(v, k)])));

const REDONDEO = { m2: decimales(1), precio: entero, ventas: entero, alquiler: decimales(2) };

/** Dato del trimestre y del mismo trimestre del año anterior. Si falta, el último de los tres anteriores, con su fecha. */
function conAnterior(mapa, ultimo, redondear) {
  const q = [0, 1, 2, 3].map((i) => ultimo - i).find((x) => mapa?.has(x));
  return q && [redondear(mapa.get(q)), mapa.has(q - 4) ? redondear(mapa.get(q - 4)) : null, ...(q === ultimo ? [] : [escribirTrimestre(q)])];
}
/** Suma de los últimos 12 meses y de los 12 anteriores */
function docemeses(mapa, q) {
  const suma = (hasta) => [0, 1, 2, 3].reduce((s, i) => s + (mapa.get(hasta - i) ?? 0), 0);
  return mapa ? [suma(q), suma(q - 4)] : undefined;
}

export function prepararCompra(min, ine) {
  const ultimo = (tablas) => Math.max(...tablas.ES.keys());
  const q = { m2: ultimo(min.m2.total), precio: ultimo(min.precio.total), ventas: ultimo(min.ventas.total) };
  const anioDe = (apartado) => Math.max(...ine.ES[apartado].m2?.keys?.() ?? ine.ES[apartado].total.keys());
  const urbano = (z) => ine[z] && limpio({
    precio: cada(ine[z].precio, (m) => anual(m, entero)), m2: cada(ine[z].m2, (m) => anual(m, entero)),
  });
  const alquilerIne = (z) => cada(ine[z]?.alquiler, (m, dato) => anual(m, dato.startsWith('m2') ? REDONDEO.alquiler : entero));

  const zonas = {};
  const series = {};
  for (const zona of Object.keys(min.m2.total)) {
    zonas[zona] = limpio({
      m2: cada(min.m2, (t) => conAnterior(t[zona], q.m2, REDONDEO.m2)),
      precio: cada(min.precio, (t) => conAnterior(t[zona], q.precio, REDONDEO.precio)),
      ventas: cada(min.ventas, (t) => docemeses(t[zona], q.ventas)),
    });
    series[zona] = limpio(Object.fromEntries(['m2', 'precio', 'ventas'].map((k) => [k, cada(min[k], (t) => trimestral(t[zona], REDONDEO[k]))])));
  }

  const provincias = Object.fromEntries(Object.keys(PROVINCIAS).map((p) => {
    const municipios = {};
    const de = (c) => (municipios[c] ??= {});
    for (const [c, t] of Object.entries(min.m2Municipios)) if (c.startsWith(p)) de(c).m2 = cada(t, (m) => trimestral(m, REDONDEO.m2));
    for (const c of Object.keys(ine)) if (/^\d{5}$/.test(c) && c.startsWith(p)) de(c).ine = urbano(c);
    // Ventas de los últimos 12 meses y de los 12 anteriores, en el orden de TIPOS
    for (const c of Object.keys(min.ventasMunicipios.total.ventas)) {
      if (c.startsWith(p)) de(c).ventas = [0, 1].map((i) => TIPOS.map((t) => min.ventasMunicipios[t].ventas[c]?.[i] ?? 0));
    }
    const comunidad = zonaComunidad(comunidadDe(p));
    return [p, { series: limpio({ [`P${p}`]: series[`P${p}`], [comunidad]: series[comunidad] }), municipios, barrios: {} }];
  }));
  const barrios = (deProvincia) => {
    for (const [c, p] of deProvincia) if (ine[c]) provincias[p].barrios[c] = limpio({ ine: urbano(c), alquiler: alquilerIne(c) });
  };

  return {
    resumen: {
      fechas: { m2: escribirTrimestre(q.m2), precio: escribirTrimestre(q.precio), ventas: escribirTrimestre(q.ventas), ine: anioDe('m2'), ineAlquiler: anioDe('alquiler') },
      zonas,
    },
    espana: { series: { ES: series.ES }, ine: urbano('ES'), alquiler: alquilerIne('ES') },
    provincias, barrios,
  };
}

/** Cada zona, en una lista corta: [pisos: último año, pisos: serie, casas: último año, casas: serie] */
const lista = ({ piso, casa }) => [piso?.actual ?? 0, piso?.serie ?? 0, ...(casa ? [casa.actual ?? 0, casa.serie] : [])];

export function prepararAlquiler({ anios, zonas }) {
  const ficheros = { resumen: { anios, zonas: {} } };
  for (const p of Object.keys(PROVINCIAS)) {
    ficheros[p] = { zonas: {} };
    ficheros[`${p}-s`] = { zonas: {} };
  }
  for (const [codigo, z] of Object.entries(zonas)) {
    if (/^\d{5}$/.test(codigo)) ficheros[codigo.slice(0, 2)].zonas[codigo] = lista(z);
    else if (/^\d+$/.test(codigo)) ficheros[`${codigo.slice(0, 2)}-s`].zonas[codigo] = lista(z);
    // Las comunidades de una sola provincia se guardan una vez, como provincia
    else if (codigo[0] === 'P' || zonaComunidad(codigo.slice(1)) === codigo) ficheros.resumen.zonas[codigo] = lista(z);
  }
  return ficheros;
}

// ── Comprobaciones antes de publicar ──────────────────────────────────────────
function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(`dato sospechoso: ${mensaje}`);
}
const entre = (x, min, max) => typeof x === 'number' && x >= min && x <= max;

export function validarCompra(d, min, previo) {
  const { zonas, fechas } = d.resumen;
  const provincias = Object.keys(PROVINCIAS).map((p) => `P${p}`);
  exigir(provincias.every((p) => entre(zonas[p]?.m2?.total?.[0], 300, 15_000)), 'precio por metro de alguna provincia');
  exigir(provincias.every((p) => entre(zonas[p]?.precio?.total?.[0], 20_000, 2_000_000)), 'precio medio de alguna provincia');
  exigir(TIPOS.every((t) => entre(zonas.ES.m2[t]?.[0], 500, 10_000)), 'precio por metro de España');
  for (const k of ['m2', 'precio']) for (const [t, [hoy, antes]] of Object.entries(zonas.ES[k])) exigir(Math.abs(hoy / antes - 1) < 0.4, `variación anual de España (${k}, ${t})`);
  // Las ventas de los municipios tienen que sumar las del país
  const suma = TIPOS.map((_, i) => Object.values(d.provincias).flatMap((p) => Object.values(p.municipios)).reduce((s, m) => s + (m.ventas?.[0][i] ?? 0), 0));
  TIPOS.forEach((t, i) => exigir(Math.abs(suma[i] / zonas.ES.ventas[t][0] - 1) < 0.02, `las ventas de los municipios no suman las de España (${t})`));
  exigir(min.sinCodigo.length < 40, `${min.sinCodigo.length} municipios sin reconocer: ${min.sinCodigo.slice(0, 5).join(', ')}`);
  const con = (campo, prueba = (x) => x) => Object.values(d.provincias).flatMap((p) => Object.values(p[campo])).filter(prueba).length;
  exigir(con('municipios', (m) => m.m2) > 230, 'faltan municipios con precio tasado');
  exigir(con('municipios', (m) => m.ine) > 420, 'faltan municipios del INE');
  exigir(con('barrios') > 450, 'faltan barrios del INE');
  if (previo?.fechas) for (const k of Object.keys(fechas)) exigir(fechas[k] >= previo.fechas[k], `el dato nuevo es más antiguo (${k})`);
}

export function validarAlquiler(ficheros, conMapa, previo) {
  const { anios, zonas } = ficheros.resumen;
  exigir(anios.length >= 14 && anios.every((a, i) => !i || a === anios[i - 1] + 1), 'años de los alquileres');
  exigir(Object.keys(PROVINCIAS).every((p) => entre(zonas[`P${p}`]?.[0]?.[1], 150, 5000)), 'alquiler de alguna provincia');
  const codigos = Object.entries(ficheros).filter(([f]) => f.endsWith('-s')).flatMap(([, f]) => Object.keys(f.zonas)).filter((c) => c.length === 10);
  exigir(codigos.length > 25_000, `solo ${codigos.length} secciones con alquiler`);
  const perdidas = codigos.filter((c) => !conMapa.has(c)).length;
  exigir(perdidas / codigos.length < 0.03, `${perdidas} secciones no están en el mapa: hay que repetir scripts/mapas.mjs`);
  if (previo) exigir(anios.at(-1) >= previo.anios.at(-1), 'el dato nuevo es más antiguo');
}
