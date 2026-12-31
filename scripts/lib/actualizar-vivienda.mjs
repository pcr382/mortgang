// Renueva los datos de «Mercado». Primero pregunta si hay algo nuevo; si no, no descarga nada.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PROVINCIAS } from '../../src/lib/zonas.ts';
import { apuntarCertificados, bajarEnergia, contar, ficherosEnergia, juntar, repartir, validarEnergia } from './energia.mjs';
import { anioGastos, datosGastos, validarGastos } from './gastos.mjs';
import { datosMinisterio, versionesMinisterio } from './ministerio.mjs';
import { bajarNuevos, bajarSubidas, prepararNuevos, validarNuevos } from './nuevos.mjs';
import { bajarSerpavi, enlaceSerpavi, leerSerpavi } from './serpavi.mjs';
import { datosUrbanos, versionUrbanos } from './urbanos.mjs';
import { prepararAlquiler, prepararCompra, validarAlquiler, validarCompra } from './vivienda.mjs';

const CARPETA = new URL('../../public/vivienda/', import.meta.url);
const leer = (f) => { try { return JSON.parse(readFileSync(new URL(f, CARPETA), 'utf8')); } catch { return undefined; } };
function guardar(f, datos) {
  mkdirSync(new URL('./', new URL(f, CARPETA)), { recursive: true });
  writeFileSync(new URL(f, CARPETA), `${JSON.stringify(datos)}\n`);
}
const hoy = () => new Date().toISOString().slice(0, 10);

/** Apunta qué versión de cada fuente se ha usado, para no volver a bajarla. */
function apuntar(clave, version) {
  guardar('versiones.json', { ...leer('versiones.json'), [clave]: version });
}

/** Ministerio e INE: precios de compra, ventas y alquiler por barrios. */
export async function actualizarCompra() {
  const [ministerio, ine] = await Promise.all([versionesMinisterio(), versionUrbanos()]);
  const version = { ministerio, ine };
  if (JSON.stringify(leer('versiones.json')?.compra) === JSON.stringify(version)) return 'sin cambios';
  const { municipios, barrios } = leer('buscador.json');
  const [min, urbanos] = await Promise.all([datosMinisterio(Object.entries(municipios)), datosUrbanos(Object.entries(municipios))]);
  const d = prepararCompra(min, urbanos);
  d.barrios(Object.entries(barrios).map(([c, [, municipio]]) => [c, municipio.slice(0, 2)]));
  validarCompra(d, min, leer('resumen.json'));
  guardar('resumen.json', { actualizado: hoy(), ...d.resumen });
  guardar('compra/ES.json', d.espana);
  for (const [p, x] of Object.entries(d.provincias)) guardar(`compra/${p}.json`, x);
  apuntar('compra', version);
  return `actualizado (${Object.values(d.resumen.fechas).join(', ')})`;
}

/** SERPAVI: alquileres por municipio, distrito y sección censal. */
export async function actualizarAlquiler() {
  const enlace = await enlaceSerpavi();
  if (leer('versiones.json')?.alquiler === enlace) return 'sin cambios';
  const ficheros = prepararAlquiler(await leerSerpavi(await bajarSerpavi(enlace)));
  const conMapa = new Set(Object.keys(PROVINCIAS).flatMap((p) => Object.keys(leer(`mapa/${p}-s.json`).g)));
  validarAlquiler(ficheros, conMapa, leer('alquiler/resumen.json'));
  for (const [f, x] of Object.entries(ficheros)) guardar(`alquiler/${f}.json`, x);
  apuntar('alquiler', enlace);
  return `actualizado (${ficheros.resumen.anios.at(-1)})`;
}

/** Contratos nuevos: lo que publican las comunidades y, donde no se publica, una estimación. Necesita los de SERPAVI. */
export async function actualizarNuevos() {
  const FICHERO = 'alquiler/nuevos.json';
  const previo = leer(FICHERO);
  const { anios, zonas } = leer('alquiler/resumen.json');
  const { fuentes, fallos } = await bajarNuevos(previo, Object.entries(leer('buscador.json').municipios));
  const filas = Object.assign({}, zonas, ...Object.keys(PROVINCIAS).map((p) => leer(`alquiler/${p}.json`).zonas));
  const d = prepararNuevos({ fuentes, series: await bajarSubidas(), filas, base: anios.at(-1) });
  validarNuevos(d);
  const { actualizado, ...antes } = previo ?? {};
  const igual = JSON.stringify(antes) === JSON.stringify(d);
  if (!igual) guardar(FICHERO, { actualizado: hoy(), ...d });
  if (fallos.length) throw new Error(fallos.join('; '));
  return igual ? 'sin cambios' : `actualizado (${d.comprobados} municipios comprobados, fallo habitual del ${d.fallo} %)`;
}

/** Comunidad de Madrid: letra energética de cada vivienda. Solo baja los ficheros que han cambiado. */
export async function actualizarEnergia() {
  const ficheros = await ficherosEnergia();
  const antes = leer('versiones.json')?.energia ?? {};
  const nuevos = ficheros.filter((f) => antes[f.id] !== f.version);
  if (!nuevos.length) return 'sin cambios';
  const registro = new Map();
  const carpeta = new URL('energia/', CARPETA);
  mkdirSync(carpeta, { recursive: true });
  for (const f of readdirSync(carpeta)) juntar(leer(`energia/${f}`), registro);
  const habia = contar(registro);
  for (const f of nuevos) for await (const texto of bajarEnergia(f)) apuntarCertificados(texto, registro);
  validarEnergia(registro, habia);
  for (const [n, x] of Object.entries(repartir(registro))) {
    // Un edificio por línea: así, en el repositorio solo cambian las líneas con algo nuevo
    writeFileSync(new URL(`${n}.json`, carpeta), `${JSON.stringify(x, null, 0).replaceAll('","', '",\n"')}\n`);
  }
  apuntar('energia', Object.fromEntries(ficheros.map((f) => [f.id, f.version])));
  return `actualizado (${contar(registro)} viviendas)`;
}

/** Agencia Tributaria: gastos medios de comunidad, tributos y seguros. Una vez al año. */
export async function actualizarGastos() {
  const previo = leer('gastos.json');
  const anio = await anioGastos(previo?.anio);
  if (previo?.anio === anio) return 'sin cambios';
  const d = await datosGastos(anio);
  validarGastos(d, previo);
  guardar('gastos.json', d);
  return `actualizado (${anio})`;
}
