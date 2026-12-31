// Lo que se paga en los contratos de alquiler NUEVOS. SERPAVI cuenta todos los alquileres en
// vigor, también los de hace años, y va dos años por detrás: se queda corto para quien busca hoy.
//
// Solo algunas comunidades publican lo que se firma, a partir de las fianzas (por ley, un mes de
// alquiler) o de su registro de contratos. En el resto se estima: el cuarto caro de los alquileres
// en vigor se parece a lo que pagaban los contratos nuevos de ese mismo año, y el INE dice cuánto
// suben. La cuenta se compara en cada actualización con los municipios donde sí se publica.
import { COMUNIDADES, comunidadDe, PROVINCIAS, zonaComunidad } from '../../src/lib/zonas.ts';
import { crearBuscador, normalizar } from './nombres.mjs';
import { abrirXlsx } from './xlsx.mjs';

/** Con menos contratos, el precio de un municipio baila demasiado */
export const MINIMO = 30;
/** Y con menos de estos, lo que cambia de un año a otro es casi todo azar */
const MINIMO_CAMBIO = 100;
/** Sitio de los contratos nuevos respecto al cuarto caro de los que están en vigor, ajustado con los municipios que publican los dos datos */
export const AJUSTE = 0.95;
const VALIDO = (x) => x >= 100 && x <= 6000;

/** Comunidades que solo publican un informe en PDF. Se cambian a mano: [€/mes, contratos, €/mes del año anterior] */
export const A_MANO = {
  euskadi: {
    periodo: 'enero a marzo de 2026', anio: 2026, media: true,
    zonas: { P01: [783], P48: [899], P20: [870], C16: [867], '01059': [814], 48020: [1006], 20069: [1097] },
  },
  navarra: { periodo: 'enero a junio de 2026', anio: 2026, media: true, zonas: { P31: [770, null, 806] } },
};

async function pedir(url, que, ms = 60_000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; actualizador-de-datos)' } });
  if (!r.ok) throw Object.assign(new Error(`${que}: HTTP ${r.status}`), { status: r.status });
  return r;
}

const cuantil = (orden, p) => {
  const i = (orden.length - 1) * p;
  const bajo = Math.floor(i);
  return orden[bajo] + ((orden[bajo + 1] ?? orden[bajo]) - orden[bajo]) * (i - bajo);
};
const entero = (x) => (x === undefined ? null : Math.round(x));

/** De un contrato por línea a [mitad, contratos, el del año anterior, cuarto barato, cuarto caro] en cada zona */
export function resumir(hoy, antes) {
  const juntar = (lista) => {
    const zonas = new Map();
    for (const [municipio, renta] of lista) {
      if (!VALIDO(renta)) continue;
      const p = municipio.slice(0, 2);
      for (const z of new Set([municipio, `P${p}`, zonaComunidad(comunidadDe(p))])) (zonas.get(z) ?? zonas.set(z, []).get(z)).push(renta);
    }
    for (const v of zonas.values()) v.sort((a, b) => a - b);
    return zonas;
  };
  const viejos = juntar(antes);
  return Object.fromEntries([...juntar(hoy)].filter(([z, v]) => v.length >= MINIMO && /^([PC]?\d\d|\d{5})$/.test(z)).map(([z, v]) => {
    const previo = viejos.get(z);
    return [z, [entero(cuantil(v, 0.5)), v.length, Math.min(v.length, previo?.length ?? 0) >= MINIMO_CAMBIO ? entero(cuantil(previo, 0.5)) : null, entero(cuantil(v, 0.25)), entero(cuantil(v, 0.75))]];
  }));
}

/** El año en curso, en cuanto tiene la mitad de contratos que el anterior */
export const elegirAnio = (cuantos) => {
  const [ultimo, previo] = Object.keys(cuantos).map(Number).sort((a, b) => b - a);
  return previo && cuantos[ultimo] < cuantos[previo] / 2 ? previo : ultimo;
};

// ── Comunitat Valenciana: una línea por fianza ────────────────────────────────
const FICHA_GVA = (a) => `https://dadesobertes.gva.es/api/3/action/package_show?id=viv-reg-fia-${a}`;

export function leerGva(texto) {
  const [cabecera, ...lineas] = texto.trim().split(/\r?\n/);
  const col = Object.fromEntries(cabecera.replace(/^\uFEFF/, '').split(';').map((n, i) => [n.replaceAll('"', '').trim(), i]));
  for (const c of ['cod_provincia', 'cod_municipio', 'importe_fianza']) if (!(c in col)) throw new Error(`Generalitat Valenciana: falta la columna ${c}`);
  return lineas.map((l) => { const c = l.split(';').map((x) => x.replaceAll('"', '').trim()); return [c[col.cod_provincia] + c[col.cod_municipio], Number(c[col.importe_fianza])]; });
}

async function gva(previo) {
  const este = new Date().getFullYear();
  const fichas = {};
  await Promise.all([este, este - 1, este - 2].map(async (a) => {
    try { fichas[a] = (await (await pedir(FICHA_GVA(a), 'Generalitat Valenciana')).json()).result; } catch (e) { if (e.status !== 404) throw e; }
  }));
  const version = Object.entries(fichas).map(([a, f]) => `${a} ${f.metadata_modified}`).join(' · ');
  if (previo?.version === version) return undefined;
  const contratos = {};
  await Promise.all(Object.entries(fichas).map(async ([a, f]) => {
    const csv = f.resources.find((r) => r.format === 'CSV');
    if (csv) contratos[a] = leerGva(await (await pedir(csv.url, 'Generalitat Valenciana')).text());
  }));
  const anio = elegirAnio(Object.fromEntries(Object.entries(contratos).map(([a, c]) => [a, c.length])));
  return { version, anio, periodo: String(anio), zonas: resumir(contratos[anio], contratos[anio - 1] ?? []) };
}

// ── Cataluña: media de cada municipio ─────────────────────────────────────────
const TABLA_CT = 'https://analisi.transparenciacatalunya.cat';
const PERIODOS_CT = { 'gener-desembre': '', 'gener-setembre': 'enero a septiembre de ', 'gener-juny': 'enero a junio de ' };

export function leerCataluna(filas) {
  const de = (anio, periodo) => filas.filter((f) => Number(f.any) === anio && f.periode === periodo && Number(f.renda) && Number(f.habitatges));
  const anios = [...new Set(filas.map((f) => Number(f.any)))].sort((a, b) => b - a);
  const [anio, periodo] = anios.flatMap((a) => Object.keys(PERIODOS_CT).map((p) => [a, p])).find(([a, p]) => de(a, p).length > 300) ?? [];
  if (!anio) throw new Error('Cataluña: no hay ningún periodo completo');
  const sumar = (lista) => {
    const zonas = {};
    for (const f of lista) for (const z of [f.codi_territorial, `P${f.codi_territorial.slice(0, 2)}`, 'C09']) {
      const x = (zonas[z] ??= [0, 0]);
      x[0] += Number(f.habitatges) * Number(f.renda);
      x[1] += Number(f.habitatges);
    }
    return zonas;
  };
  const antes = sumar(de(anio - 1, periodo));
  const zonas = Object.fromEntries(Object.entries(sumar(de(anio, periodo))).filter(([, [, n]]) => n >= MINIMO)
    .map(([z, [s, n]]) => [z, [entero(s / n), n, Math.min(n, antes[z]?.[1] ?? 0) >= MINIMO_CAMBIO ? entero(antes[z][0] / antes[z][1]) : null]]));
  return { anio, periodo: PERIODOS_CT[periodo] + anio, media: true, zonas };
}

async function cataluna(previo) {
  const version = String((await (await pedir(`${TABLA_CT}/api/views/qww9-bvhh.json`, 'Cataluña')).json()).rowsUpdatedAt);
  if (previo?.version === version) return undefined;
  const donde = encodeURIComponent(`any >= '${new Date().getFullYear() - 3}'`);
  const filas = await (await pedir(`${TABLA_CT}/resource/qww9-bvhh.json?$limit=50000&$where=${donde}`, 'Cataluña')).json();
  return { version, ...leerCataluna(filas) };
}

// ── Aragón: una línea por contrato, desde 1996 (40 MB) ────────────────────────
const FICHERO_AR = 'https://opendata.aragon.es/GA_OD_Core/download?resource_id=100&formato=csv';
/** No dice cuándo cambia: se vuelve a bajar entero una vez al mes */
const DIAS_AR = 30;

export function leerAragon(texto, buscar) {
  const [cabecera, ...lineas] = texto.trim().split(/\r?\n/);
  const partir = (l) => [...l.matchAll(/("[^"]*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replaceAll('"', ''));
  const col = Object.fromEntries(partir(cabecera.replace(/^\uFEFF/, '')).map((n, i) => [n, i]));
  for (const c of ['anyo', 'codigo_provincia', 'nombre_municipio', 'tipo', 'total_rentas']) if (!(c in col)) throw new Error(`Aragón: falta la columna ${c}`);
  const desde = new Date().getFullYear() - 3;
  const codigos = new Map();
  const contratos = {};
  for (const l of lineas) {
    if (Number(l.slice(0, 4)) < desde) continue;
    const c = partir(l);
    if (c[col.tipo] !== 'Vivienda') continue;
    const [p, nombre] = [c[col.codigo_provincia], c[col.nombre_municipio]];
    // «LA MUELA» aparece como «MUELA,LA»
    if (!codigos.has(p + nombre)) codigos.set(p + nombre, buscar(p, nombre.replace(/,(?=\S)/, ', ')));
    // Sin código de municipio, cuenta igual para la provincia
    (contratos[c[col.anyo]] ??= []).push([codigos.get(p + nombre) ?? `${p}---`, Number(c[col.total_rentas])]);
  }
  const anio = elegirAnio(Object.fromEntries(Object.entries(contratos).map(([a, x]) => [a, x.length])));
  return { anio, periodo: String(anio), zonas: resumir(contratos[anio] ?? [], contratos[anio - 1] ?? []) };
}

async function aragon(previo, municipios) {
  const hoy = new Date().toISOString().slice(0, 10);
  if (previo && Date.parse(hoy) - Date.parse(previo.version) < DIAS_AR * 86_400_000) return undefined;
  const texto = new TextDecoder().decode(await (await pedir(FICHERO_AR, 'Aragón', 180_000)).arrayBuffer());
  return { version: hoy, ...leerAragon(texto, crearBuscador(municipios.filter(([c]) => /^(22|44|50)/.test(c)))) };
}

// ── Illes Balears: media de cada municipio, una vez al año ────────────────────
export const PAGINA_IB = 'https://www.caib.es/sites/ohib/es/od02_dades_de_lloguer_fiances_ibavi/';

export async function leerBaleares(buf) {
  const libro = abrirXlsx(buf);
  const tabla = async (patron) => {
    const hoja = libro.hojas.find((h) => patron.test(h.nombre));
    if (!hoja) throw new Error(`Baleares: falta la hoja ${patron}`);
    const filas = [];
    await libro.filas(hoja.ruta, (r) => filas.push(r));
    return filas;
  };
  const [precios, cuantos] = [await tabla(/PRECIO/i), await tabla(/FIANZAS REG/i)];
  const anio = Number(precios.flat().map((x) => /^MEDIA (\d{4})$/.exec(String(x))?.[1]).filter(Boolean).sort().at(-1));
  const cab = precios.find((r) => r.includes(`MEDIA ${anio}`));
  const i = cab?.indexOf(`MEDIA ${anio}`);
  // Hasta 2024 contaban también contratos de años anteriores: no se puede comparar con lo de después
  const antes = anio > 2025 ? cab?.indexOf(`MEDIA ${anio - 1}`) : -1;
  const j = cuantos.find((r) => r.includes(anio))?.indexOf(anio);
  if (!(i > 0) || !(j > 0)) throw new Error('Baleares: las hojas han cambiado');
  const zona = (r) => (/^07\d{3}$/.test(r[1]) ? r[1] : /ILLES BALEARS$/i.test(String(r[2] ?? '').trim()) ? 'P07' : undefined);
  const n = Object.fromEntries(cuantos.flatMap((r) => (zona(r) ? [[zona(r), r[j]]] : [])));
  const zonas = Object.fromEntries(precios.flatMap((r) => {
    const z = zona(r);
    return z && n[z] >= MINIMO && VALIDO(r[i]) ? [[z, [entero(r[i]), n[z], n[z] >= MINIMO_CAMBIO && VALIDO(r[antes]) ? entero(r[antes]) : null]]] : [];
  }));
  return { anio, periodo: String(anio), media: true, zonas };
}

async function baleares(previo) {
  const html = await (await pedir(PAGINA_IB, 'Baleares')).text();
  const enlace = [...html.matchAll(/href="([^"]*archivopub[^"]*)"[^>]*>\s*(?:DADES|DATOS)/gi)].map((m) => new URL(m[1].replaceAll('&amp;', '&'), PAGINA_IB).href)[0];
  if (!enlace) throw new Error('Baleares: no encuentro el fichero en la página');
  if (previo?.version === enlace) return undefined;
  return { version: enlace, ...await leerBaleares(Buffer.from(await (await pedir(enlace, 'Baleares')).arrayBuffer())) };
}

// ── INE: cuánto suben los contratos nuevos ────────────────────────────────────
const OTROS_INE = { 'Balears, Illes': '07', 'Alicante/Alacant': '03', 'Castellón/Castelló': '12', 'Valencia/València': '46' };

/** Provincia → subida de los contratos nuevos desde «base» hasta «anio». Los años sin publicar se suponen como el último. */
export function leerSubidas(series, base, anio) {
  const codigos = new Map(Object.entries(PROVINCIAS).map(([p, n]) => [normalizar(n), p]));
  const subidas = {};
  for (const s of series) {
    const nombre = /^(.*?)\. Índice\. Nuevo contrato\.\s*$/.exec(s.Nombre)?.[1];
    const p = nombre && (OTROS_INE[nombre] ?? codigos.get(normalizar(nombre)));
    if (!p) continue;
    const v = Object.fromEntries(s.Data.map((d) => [d.Anyo, d.Valor]));
    const ultimo = Math.min(anio, Math.max(...Object.keys(v).map(Number)));
    subidas[`P${p}`] = (v[ultimo] / v[base]) * (v[ultimo] / v[ultimo - 1]) ** (anio - ultimo);
  }
  return subidas;
}

const FUENTES = { gva, cataluna, aragon, baleares };

/** Cada comunidad por su lado: si una falla, se queda con lo que ya había de ella. */
export async function bajarNuevos(previo, municipios) {
  const fuentes = {};
  const fallos = [];
  let cambio = false;
  await Promise.all(Object.entries(FUENTES).map(async ([clave, bajar]) => {
    const antes = previo?.fuentes?.[clave];
    const conZonas = antes && { ...antes, zonas: Object.fromEntries(Object.entries(previo.publicados).filter(([, [f]]) => f === clave).map(([z, [, ...x]]) => [z, x])) };
    try {
      const nuevo = await bajar(antes, municipios);
      if (nuevo) { validarFuente(clave, nuevo, conZonas); cambio = true; }
      fuentes[clave] = nuevo ?? conZonas;
    } catch (e) {
      if (!conZonas) throw e;
      fallos.push(e.message);
      fuentes[clave] = conZonas;
    }
  }));
  for (const [clave, x] of Object.entries(A_MANO)) fuentes[clave] = x;
  return { fuentes: Object.fromEntries([...Object.keys(FUENTES), ...Object.keys(A_MANO)].map((c) => [c, fuentes[c]])), cambio, fallos };
}

export const bajarSubidas = async () => (await pedir('https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/59005?nult=5', 'INE')).json();

/**
 * Junta lo publicado con SERPAVI. «factores» dice por cuánto multiplicar el cuarto caro de los
 * alquileres en vigor de una zona para llegar a lo que cuesta un contrato nuevo.
 * «filas» son las de SERPAVI: provincias, comunidades y municipios.
 */
export function prepararNuevos({ fuentes, series, filas, base }) {
  const publicados = {};
  for (const [clave, f] of Object.entries(fuentes)) for (const [z, x] of Object.entries(f.zonas)) publicados[z] = [clave, ...x];
  const anio = fuentes.gva.anio;
  const caro = (z) => filas[z]?.[0]?.[6];
  const factor = (z) => { const f = publicados[z] && caro(z) ? publicados[z][1] / caro(z) : undefined; return f > 0.6 && f < 2.5 ? f : undefined; };
  const subidas = leerSubidas(series, base, anio);
  const factores = {};
  for (const p of Object.keys(PROVINCIAS)) factores[`P${p}`] = factor(`P${p}`) ?? AJUSTE * subidas[`P${p}`];
  // Comunidades y país: la media de sus provincias, según los alquileres de cada una
  const media = (provincias) => {
    const suma = (f) => provincias.reduce((s, p) => s + (filas[`P${p}`][0][0] ?? 0) * caro(`P${p}`) * f(`P${p}`), 0);
    return suma((p) => factores[p]) / suma(() => 1);
  };
  for (const [c, { provincias }] of Object.entries(COMUNIDADES)) if (provincias.length > 1) factores[`C${c}`] = factor(`C${c}`) ?? media(provincias);
  factores.ES = media(Object.keys(PROVINCIAS));
  for (const z of Object.keys(publicados)) if (/^\d{5}$/.test(z) && factor(z)) factores[z] = factor(z);
  // Cuánto se equivoca la cuenta donde se puede comprobar
  const porAnio = Object.fromEntries([...new Set(Object.values(fuentes).map((f) => f.anio))].map((a) => [a, leerSubidas(series, base, a)]));
  const real = Object.entries(publicados).flatMap(([z, [f, valor]]) => {
    const s = porAnio[fuentes[f].anio][`P${z.slice(0, 2)}`];
    return /^\d{5}$/.test(z) && caro(z) && s ? [valor / (caro(z) * AJUSTE * s)] : [];
  }).sort((a, b) => a - b);
  const fallo = cuantil(real.map((x) => Math.abs(1 / x - 1)).sort((a, b) => a - b), 0.5);
  const dos = (x) => Math.round(x * 100) / 100;
  return {
    anio, base, comprobados: real.length, fallo: Math.round(fallo * 100), centro: dos(cuantil(real, 0.5)), margen: [dos(cuantil(real, 0.1)), dos(cuantil(real, 0.9))],
    fuentes: Object.fromEntries(Object.entries(fuentes).map(([c, { zonas, ...f }]) => [c, f])),
    factores: Object.fromEntries(Object.entries(factores).map(([z, f]) => [z, Math.round(f * 1000) / 1000])), publicados,
  };
}

function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(`dato sospechoso: ${mensaje}`);
}

const ZONAS_MINIMAS = { gva: 90, cataluna: 120, aragon: 25, baleares: 15 };
export function validarFuente(clave, nuevo, previo) {
  const zonas = Object.entries(nuevo.zonas);
  exigir(zonas.length >= ZONAS_MINIMAS[clave], `solo ${zonas.length} zonas con contratos nuevos (${clave})`);
  exigir(zonas.every(([z, [valor, n]]) => valor >= 150 && valor <= 4500 && n >= MINIMO && /^(P\d\d|C\d\d|\d{5})$/.test(z)), `alquiler de alguna zona (${clave})`);
  if (!previo) return;
  exigir(nuevo.anio >= previo.anio, `los contratos nuevos son más antiguos (${clave})`);
  for (const [z, [valor]] of zonas) if (/^[PC]/.test(z) && previo.zonas[z]) exigir(Math.abs(valor / previo.zonas[z][0] - 1) < 0.5, `el alquiler de ${z} ha cambiado demasiado`);
}

export function validarNuevos(d) {
  exigir(Object.keys(PROVINCIAS).every((p) => d.factores[`P${p}`] > 0.7 && d.factores[`P${p}`] < 1.9), 'factor de alguna provincia');
  exigir(d.comprobados > 200, `solo ${d.comprobados} municipios para comprobar la estimación`);
  exigir(d.centro > 0.85 && d.centro < 1.15 && d.fallo < 20, `la estimación se desvía (centro ${d.centro}, fallo ${d.fallo} %)`);
}
