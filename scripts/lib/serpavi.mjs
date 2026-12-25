// SERPAVI, el Sistema Estatal de Referencia del Precio del Alquiler (Ministerio de Vivienda).
// Alquileres declarados a Hacienda, por año, hasta el detalle de unas pocas calles
// (la sección censal). Se publica una vez al año en un .xlsx de unos 70 MB.
import { abrirXlsx } from './xlsx.mjs';

export const PAGINA_SERPAVI = 'https://www.mivau.gob.es/vivienda/alquila-bien-es-tu-derecho/serpavi';

/** Enlace al fichero más reciente, que cambia de nombre cada año. */
export async function enlaceSerpavi() {
  // Sin cabeceras de navegador la página responde «404»
  const r = await fetch(PAGINA_SERPAVI, {
    signal: AbortSignal.timeout(60_000),
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'Accept-Language': 'es-ES,es;q=0.9',
    },
  });
  if (!r.ok) throw new Error(`SERPAVI: HTTP ${r.status}`);
  const enlaces = [...(await r.text()).matchAll(/href="([^"]*bd_SERPAVI[^"]*\.xlsx)"/gi)].map((m) => new URL(m[1].replaceAll('&amp;', '&'), PAGINA_SERPAVI).href);
  if (!enlaces.length) throw new Error('SERPAVI: no encuentro el fichero en la página');
  return enlaces.sort().at(-1);
}

const HOJAS = [[/^CCAA/i, 'CCAA'], [/^Provincias/i, 'CPRO'], [/^Municipios/i, 'CUMUN'], [/^Distritos/i, 'CUDIS'], [/^Secciones/i, 'CUSEC']];
const num = (x) => (typeof x === 'number' && x > 0 ? x : null);
const redondo = (x, d = 0) => (x === null ? null : Math.round(x * 10 ** d) / 10 ** d);

/**
 * De una fila, lo que se guarda para pisos (VC) o casas (VU):
 * [nº de alquileres, €/m² al mes, su cuarto barato, su cuarto caro, € al mes, cuarto barato, cuarto caro, m²]
 * y la evolución del €/m² año a año. undefined si nunca ha habido dato.
 */
function leerTipo(r, col, tipo, anios) {
  const v = (nombre, a) => num(r[col.get(`${nombre}_${a}`)]);
  // Siempre céntimos por metro: enteros, que ocupan menos
  const serie = anios.map((a) => { const x = v(`ALQM2_LV_M_${tipo}`, a); return x === null ? null : Math.round(x * 100); });
  if (serie.every((x) => x === null)) return undefined;
  const a = anios.at(-1);
  const actual = serie.at(-1) === null ? null : [
    v(`BI_ALVHEPCO_T${tipo}`, a), serie.at(-1),
    ...['25', '75'].map((p) => redondo(v(`ALQM2_LV_${p}_${tipo}`, a), 2)).map((x) => (x === null ? null : Math.round(x * 100))),
    ...['M', '25', '75'].map((p) => redondo(v(`ALQTBID12_${p}_${tipo}`, a))), redondo(v(`SLVM2_M_${tipo}`, a)),
  ];
  return { actual, serie };
}

/** Lee el fichero entero → {anios, zonas: {código: {piso, casa}}} */
export async function leerSerpavi(buf) {
  const libro = abrirXlsx(buf);
  let anios = [];
  const partes = await Promise.all(HOJAS.map(async ([patron, clave]) => {
    const hoja = libro.hojas.find((h) => patron.test(h.nombre.trim()));
    if (!hoja) throw new Error(`SERPAVI: falta la hoja ${patron}`);
    const zonas = {};
    let col;
    let c;
    let suyos;
    await libro.filas(hoja.ruta, (r) => {
      if (!col) {
        if (!r.includes(clave)) return;
        col = new Map(r.map((n, i) => [String(n).trim(), i]));
        c = col.get(clave);
        suyos = [...col.keys()].map((n) => /^ALQM2_LV_M_VC_(\d\d)$/.exec(n)?.[1]).filter(Boolean).sort();
        if (suyos.length > anios.length) anios = suyos;
        return;
      }
      if (r[c] === undefined) return;
      const piso = leerTipo(r, col, 'VC', suyos);
      const casa = leerTipo(r, col, 'VU', suyos);
      const prefijo = clave === 'CCAA' ? 'C' : clave === 'CPRO' ? 'P' : '';
      if (piso || casa) zonas[prefijo + String(r[c]).trim()] = { ...(piso && { piso }), ...(casa && { casa }) };
    });
    return zonas;
  }));
  // Las hojas se leen a la vez, pero se juntan siempre en el mismo orden
  return { anios: anios.map((a) => 2000 + Number(a)), zonas: Object.assign({}, ...partes) };
}

export async function bajarSerpavi(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(300_000) });
  if (!r.ok) throw new Error(`SERPAVI: HTTP ${r.status} al bajar el fichero`);
  return Buffer.from(await r.arrayBuffer());
}
