// Renueva los datos de «Mercado». Primero pregunta si hay algo nuevo; si no, no descarga nada.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PROVINCIAS } from '../../src/lib/zonas.ts';
import { datosMinisterio, versionesMinisterio } from './ministerio.mjs';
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
