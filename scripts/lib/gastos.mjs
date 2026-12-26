// Agencia Tributaria, Estadística de viviendas declaradas en el IRPF: cuánto pagan de media los
// dueños de viviendas alquiladas por comunidad, tributos (IBI y tasas) y seguros. Es el único dato
// oficial de gastos de comunidad por comunidad autónoma. No cubre País Vasco ni Navarra.
import { COMUNIDADES as CODIGOS } from './ine.mjs';

const BASE = 'https://sede.agenciatributaria.gob.es/AEAT/Contenidos_Comunes/La_Agencia_Tributaria/Estadisticas/Publicaciones/sites/irpfvivienda/';
const MIN_ANIO = 2024;

const limpio = (t) => t.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&([aeiou])acute;/gi, (_, l) => `${l}\u0301`).replace(/&ntilde;/g, 'ñ').normalize('NFC').replace(/\s+/g, ' ').trim();
/** Enlaces de una página: [texto, dirección] */
const enlaces = (html) => [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [limpio(m[2]), m[1]]);

async function pagina(anio, nombre) {
  const r = await fetch(`${BASE}${anio}/${nombre}`, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw Object.assign(new Error(`Agencia Tributaria: HTTP ${r.status}`), { status: r.status });
  return r.text();
}

/** «Gastos de comunidad | 1.955.382 | 2.046.263.879 | 1.046» → 1046 */
export function mediaDe(html, concepto) {
  for (const [, fila] of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
    const celdas = [...fila.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/g)].map((m) => limpio(m[1]));
    if (celdas[0] === concepto) return Number(celdas[3]?.replaceAll('.', ''));
  }
  return undefined;
}

export function leerGastos(html) {
  if (!/Vivienda habitual: Total/.test(html)) throw new Error('Agencia Tributaria: la tabla no es la del total de alquileres');
  return { comunidad: mediaDe(html, 'Gastos de comunidad'), tributos: mediaDe(html, 'Tributos, recargos y tasas'), seguros: mediaDe(html, 'Primas de contratos de seguro') };
}

/** Último año publicado, a partir del que ya tenemos */
export async function anioGastos(previo = MIN_ANIO) {
  const existe = async (a) => { try { await pagina(a, 'home.html'); return true; } catch (e) { if (e.status === 404) return false; throw e; } };
  return (await existe(previo + 1)) ? previo + 1 : previo;
}

export async function datosGastos(anio) {
  const portada = enlaces(await pagina(anio, 'home.html'));
  const cuenta = portada.find(([t]) => /^Cuenta de resultados .*arrendamiento por Comunidad aut/i.test(t));
  if (!cuenta) throw new Error('Agencia Tributaria: no encuentro la cuenta de resultados');
  const total = await pagina(anio, cuenta[1]);
  const zonas = { ES: leerGastos(total) };
  const paginas = enlaces(total).filter(([t]) => t in CODIGOS);
  for (const [nombre, direccion] of paginas) {
    const html = await pagina(anio, direccion);
    if (!html.includes(nombre)) throw new Error(`Agencia Tributaria: la página de ${nombre} es otra`);
    zonas[CODIGOS[nombre]] = leerGastos(html);
  }
  return { anio, zonas };
}

export function validarGastos({ anio, zonas }, previo) {
  const mal = (m) => { throw new Error(`dato sospechoso: ${m}`); };
  if (previo && anio < previo.anio) mal('gastos más antiguos');
  if (Object.keys(zonas).length < 15) mal('faltan comunidades en los gastos');
  for (const [z, g] of Object.entries(zonas)) {
    if (!(g.comunidad > 200 && g.comunidad < 6000 && g.tributos > 80 && g.tributos < 3000 && g.seguros > 50 && g.seguros < 2000)) mal(`gastos de ${z}`);
  }
}
