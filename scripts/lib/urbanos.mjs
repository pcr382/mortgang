// INE, Indicadores Urbanos: precio de compra en las escrituras (datos del Notariado) y
// alquileres declarados a Hacienda, por año. Municipios de más de 20.000 habitantes y
// barrios de 17 ciudades. https://www.ine.es/dyngs/Prensa/UA2026.htm
import { crearBuscador } from './nombres.mjs';

const API = 'https://servicios.ine.es/wstempus/js/ES/';
const BASE = `${API}DATOS_TABLA/`;
export const TABLAS_INE = { municipios: 69330, barrios: 69337 };

/** Indicadores de la tabla: [apartado, dato, número del INE] */
const COMPRA = [
  ['precio', 'total', 438466], ['precio', 'piso', 438467], ['precio', 'casa', 438468],
  ['m2', 'total', 438469], ['m2', 'piso', 438470], ['m2', 'casa', 438471],
];
// Medianas y cuartos barato y caro. El €/m² viene por año y se guarda por mes
const ALQUILER = [['alquiler', 'm2', 417727], ['alquiler', 'm225', 417729], ['alquiler', 'm275', 417731], ['alquiler', 'mes', 417728], ['alquiler', 'mes25', 417730], ['alquiler', 'mes75', 417732]];

/** Último dato nacional de compra y de alquiler: si no cambia, no hay nada nuevo que bajar. */
export async function versionUrbanos() {
  const ultimos = await Promise.all(['UA221072', 'UA156796'].map(async (serie) => {
    const r = await fetch(`${API}DATOS_SERIE/${serie}?nult=3`, { signal: AbortSignal.timeout(60_000) });
    if (!r.ok) throw new Error(`INE: HTTP ${r.status} en la serie ${serie}`);
    const datos = (await r.json()).Data.filter((d) => typeof d.Valor === 'number').sort((a, b) => b.Anyo - a.Anyo);
    if (!datos.length) throw new Error(`INE: la serie ${serie} está vacía`);
    return `${datos[0].Anyo}: ${datos[0].Valor}`;
  }));
  return ultimos.join(' · ');
}

async function pedir(tabla, indicador) {
  const r = await fetch(`${BASE}${tabla}?nult=20&tip=AM&tv=479:${indicador}`, { signal: AbortSignal.timeout(90_000) });
  if (!r.ok) throw new Error(`INE: HTTP ${r.status} en la tabla ${tabla}`);
  const series = await r.json();
  if (!Array.isArray(series) || !series.length) throw new Error(`INE: tabla ${tabla} vacía (indicador ${indicador})`);
  return series;
}

/**
 * Series de la API → {código: Map(año → valor)}. El código «00» es el total nacional. Un centenar
 * de ciudades no lleva el código de municipio sino el europeo («ES004C», Sevilla): se
 * reconocen por el nombre.
 */
export function leerSeries(series, buscar, sinCodigo = []) {
  const salida = {};
  for (const s of series) {
    const zona = s.MetaData?.find((m) => /^(Municipios|Subciudad|Total Nacional)$/.test(m.T3_Variable));
    if (!zona?.Codigo) continue;
    const valores = new Map(s.Data.filter((d) => typeof d.Valor === 'number' && d.Valor > 0).map((d) => [d.Anyo, d.Valor]));
    if (!valores.size) continue;
    const ciudad = zona.T3_Variable === 'Municipios' && !/^\d{5}$/.test(zona.Codigo);
    const codigo = ciudad ? buscar(undefined, zona.Nombre) : zona.Codigo === '00' ? 'ES' : zona.Codigo;
    if (codigo) salida[codigo] = valores; else sinCodigo.push(zona.Nombre);
  }
  return salida;
}

/** → {código: {precio: {total, piso, casa}, m2: {…}, alquiler: {…}}}, cada dato como Map(año → valor) */
export async function datosUrbanos(municipios, traer = pedir) {
  const buscar = crearBuscador(municipios);
  const sinCodigo = [];
  const zonas = {};
  const tareas = [
    ...COMPRA.map((x) => [TABLAS_INE.municipios, ...x]),
    ...[...COMPRA, ...ALQUILER].map((x) => [TABLAS_INE.barrios, ...x]),
  ];
  const una = async ([tabla, apartado, dato, indicador]) => {
    for (const [codigo, valores] of Object.entries(leerSeries(await traer(tabla, indicador), buscar, tabla === TABLAS_INE.municipios ? sinCodigo : []))) {
      // De la tabla de barrios solo interesan los barrios y el total nacional
      if (tabla === TABLAS_INE.barrios && /^\d{5}$/.test(codigo)) continue;
      const v = apartado === 'alquiler' && dato.startsWith('m2') ? new Map([...valores].map(([a, x]) => [a, x / 12])) : valores;
      ((zonas[codigo] ??= {})[apartado] ??= {})[dato] = v;
    }
  };
  // De tres en tres, para no cargar el servidor del INE
  const cola = [...tareas];
  await Promise.all([1, 2, 3].map(async () => { for (let t = cola.shift(); t; t = cola.shift()) await una(t); }));
  if (sinCodigo.length) throw new Error(`INE: ciudades sin reconocer: ${[...new Set(sinCodigo)].join(', ')}`);
  return zonas;
}
