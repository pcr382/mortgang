// Ministerio de Vivienda y Ministerio de Transportes: Boletín Estadístico, cada trimestre.
// Precio tasado por metro, precio de las viviendas vendidas y número de ventas.
// https://boletinestadistico.transportes.gob.es/
import { crearBuscador } from './nombres.mjs';
import { PROVINCIAS } from '../../src/lib/zonas.ts';
import { zonaMinisterio } from './zonas.mjs';
import { leerXls } from './xls.mjs';

const BASE = 'https://cdn.transportes.gob.es/estadistica/BoletinOnline2/';

export const TABLAS = {
  // Valor tasado medio, €/m²: libre, libre de hasta 5 años, libre de más de 5 años y protegida
  m2: { total: 35101000, nueva: 35101500, usada: 35102000, protegida: 35102500 },
  // Valor medio de las viviendas vendidas, €
  precio: { total: 34020150, nueva: 34020160, usada: 34020170 },
  // Número de ventas
  ventas: { total: 34010110, nueva: 34010180, usada: 34010190, protegida: 34010150 },
};
/** Valor tasado medio en los municipios de más de 25.000 habitantes. */
export const TABLA_MUNICIPIOS = 35103500;
/** Número de ventas en todos los municipios. */
export const VENTAS_MUNICIPIOS = { total: 34010210, nueva: 34010240, usada: 34010250, protegida: 34010230 };

const esNumero = (x) => typeof x === 'number' && Number.isFinite(x);
const texto = (x) => (typeof x === 'string' ? x.trim() : '');

/** Los trimestres se cuentan seguidos para poder ordenarlos: 2026-2 → 8105 */
export const aTrimestre = (anio, t) => anio * 4 + t - 1;
export const escribirTrimestre = (q) => `${Math.floor(q / 4)}-${(q % 4) + 1}`;

/** Dónde está cada trimestre: [columna, trimestre]. La cabecera tiene una fila de años y otra de trimestres. */
function columnasDe(filas) {
  const f = filas.findIndex((r) => r?.slice(2).some((c) => /^Año\s+\d{4}/i.test(texto(c))));
  if (f < 0) return undefined;
  const t = filas.findIndex((r, i) => i > f && i < f + 5 && r?.some((c) => /^1\s*º/.test(texto(c))));
  if (t < 0) return undefined;
  const columnas = [];
  let anio;
  for (let c = 2; c < Math.max(filas[f].length, filas[t].length); c++) {
    const a = /^Año\s+(\d{4})/i.exec(texto(filas[f][c]));
    if (a) anio = Number(a[1]);
    const q = /^([1-4])\s*º/.exec(texto(filas[t][c]));
    if (anio && q) columnas.push([c, aTrimestre(anio, Number(q[1]))]);
  }
  return { columnas, desde: t + 1 };
}

/** Tablas con una fila por zona y una columna por trimestre, repartidas en varias hojas → {zona: Map(trimestre → valor)} */
export function leerZonas(hojas) {
  const zonas = {};
  for (const { filas } of hojas) {
    const cabecera = columnasDe(filas);
    if (!cabecera) continue;
    for (const r of filas.slice(cabecera.desde)) {
      const zona = texto(r?.[1]) && zonaMinisterio(r[1]);
      if (!zona) continue;
      zonas[zona] ??= new Map();
      // Un 0 en un precio o en las ventas de una provincia es un hueco
      for (const [c, q] of cabecera.columnas) if (esNumero(r[c]) && r[c] > 0) zonas[zona].set(q, r[c]);
    }
  }
  return zonas;
}

/** Valor tasado por municipio: una hoja por trimestre («T2A2026») → {código: {total, nueva, usada}} con Map(trimestre → valor) */
export function leerMunicipios(hojas, buscar, sinCodigo = []) {
  const salida = {};
  for (const { nombre, filas } of hojas) {
    const cual = /T\s*([1-4])\s*A\s*(\d{4})/i.exec(nombre);
    const f = filas.findIndex((r) => texto(r?.[1]) === 'Provincia');
    if (!cual || f < 0) continue;
    const q = aTrimestre(Number(cual[2]), Number(cual[1]));
    // Hasta 2009 solo se publicaba el total
    const columnas = /^Hasta/i.test(texto(filas[f + 1]?.[3])) ? { nueva: 3, usada: 4, total: 5 } : { total: 3 };
    let provincia;
    for (const r of filas.slice(f + 2)) {
      if (texto(r?.[1])) provincia = zonaMinisterio(r[1])?.slice(1) ?? provincia;
      if (!texto(r?.[2])) continue;
      const codigo = buscar(provincia, r[2]);
      if (!codigo) { sinCodigo.push(`${provincia} ${r[2].trim()}`); continue; }
      salida[codigo] ??= { total: new Map(), nueva: new Map(), usada: new Map() };
      // «n.r» (no representativo) no es un número y se queda sin dato
      for (const [tipo, c] of Object.entries(columnas)) if (esNumero(r[c]) && r[c] > 0) salida[codigo][tipo].set(q, r[c]);
    }
  }
  return salida;
}

/** Ventas por municipio → {código: [últimos 12 meses, 12 meses anteriores]} y el último trimestre publicado. */
export function leerVentas(hojas, buscar, sinCodigo = []) {
  const { filas } = hojas[0];
  const cabecera = columnasDe(filas);
  if (!cabecera || cabecera.columnas.length < 8) throw new Error('Ministerio: no encuentro los trimestres de las ventas por municipio');
  const ultimas = cabecera.columnas.slice(-8);
  const primera = cabecera.columnas[0][0];
  const suma = (r, cs) => cs.reduce((s, [c]) => s + (esNumero(r[c]) ? r[c] : 0), 0);
  const ventas = {};
  let provincia;
  for (const r of filas.slice(cabecera.desde)) {
    const nombre = texto(r?.[1]);
    if (!nombre || nombre.startsWith('*')) continue;
    const zona = zonaMinisterio(nombre);
    const mayusculas = nombre === nombre.toUpperCase();
    // Las cabeceras van en mayúsculas (comunidades) o no tienen datos en el primer trimestre (provincias)
    if (mayusculas || (!esNumero(r[primera]) && zona?.startsWith('P') && esCabecera(nombre, zona))) {
      if (zona?.startsWith('P')) provincia = zona.slice(1);
      // Ceuta y Melilla son a la vez comunidad y municipio
      if (!(provincia >= '51' && mayusculas)) continue;
    }
    const codigo = provincia && buscar(provincia, nombre);
    if (!codigo) { sinCodigo.push(`${provincia} ${nombre}`); continue; }
    ventas[codigo] = [suma(r, ultimas.slice(4)), suma(r, ultimas.slice(0, 4))];
  }
  return { trimestre: ultimas.at(-1)[1], ventas };
}

/** ¿La fila es la cabecera de la provincia y no un pueblo con un nombre parecido («Palmar de Troya», «Villanueva de Córdoba»)? */
function esCabecera(nombre, zona) {
  const n = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(el|la|las|los|a|illes)\b/g, '').replace(/[^a-z/]+/g, ' ').trim();
  const oficial = n(PROVINCIAS[zona.slice(1)]);
  return n(nombre).split('/').some((x) => x.trim() === oficial) || (zona === 'P01' && n(nombre).startsWith('araba'));
}

async function bajar(codigo) {
  const r = await fetch(`${BASE}${codigo}.xls`, { signal: AbortSignal.timeout(120_000) });
  if (!r.ok) throw new Error(`Ministerio: HTTP ${r.status} en la tabla ${codigo}`);
  return Buffer.from(await r.arrayBuffer());
}

/** Fecha de publicación de cada tabla, sin descargarla: sirve para no pedir lo que ya se tiene. */
export async function versionesMinisterio() {
  const codigos = [...Object.values(TABLAS).flatMap((t) => Object.values(t)), TABLA_MUNICIPIOS, ...Object.values(VENTAS_MUNICIPIOS)];
  const pares = await Promise.all(codigos.map(async (c) => {
    const r = await fetch(`${BASE}${c}.xls`, { method: 'HEAD', signal: AbortSignal.timeout(60_000) });
    if (!r.ok) throw new Error(`Ministerio: HTTP ${r.status} en la tabla ${c}`);
    return [c, r.headers.get('etag') ?? r.headers.get('last-modified') ?? ''];
  }));
  return Object.fromEntries(pares);
}

/** Todo lo del Ministerio. «leer» permite usar copias ya descargadas. */
export async function datosMinisterio(municipios, leer = bajar) {
  const buscar = crearBuscador(municipios);
  const sinCodigo = [];
  const deZonas = async (tablas) => Object.fromEntries(await Promise.all(Object.entries(tablas).map(async ([tipo, c]) => [tipo, leerZonas(leerXls(await leer(c)))])));
  const [m2, precio, ventas] = await Promise.all([deZonas(TABLAS.m2), deZonas(TABLAS.precio), deZonas(TABLAS.ventas)]);
  const m2Municipios = leerMunicipios(leerXls(await leer(TABLA_MUNICIPIOS)), buscar, sinCodigo);
  const ventasMunicipios = {};
  for (const [tipo, c] of Object.entries(VENTAS_MUNICIPIOS)) ventasMunicipios[tipo] = leerVentas(leerXls(await leer(c)), buscar, sinCodigo);
  return { m2, precio, ventas, m2Municipios, ventasMunicipios, sinCodigo: [...new Set(sinCodigo)] };
}
