// CartoCiudad, el callejero oficial de España (Instituto Geográfico Nacional). Es la única
// parte de la web que envía algo fuera: el texto que se busca o el punto que se toca.
// https://www.cartociudad.es/
import type { Punto } from './mapa.ts';

const API = 'https://www.cartociudad.es/geocoder/api/geocoder/';

export interface Lugar {
  id: string;
  tipo: 'calle' | 'portal';
  /** «Calle Granada» o «Calle de Alcalá, 45» */
  nombre: string;
  /** Código del INE */
  municipio: string;
  nombreMunicipio: string;
  provincia: string;
  punto?: Punto;
  refCatastral?: string;
}

interface Respuesta {
  id: string; type: string; address: string | null; muni: string; muniCode: string; province: string; provinceCode: string;
  lat: number; lng: number; geom: string | null; refCatastral: string | null; portalNumber: number | null; extension: string | null; tip_via: string | null;
}

const MENORES = new Set(['a', 'al', 'd', 'da', 'das', 'de', 'del', 'dels', 'do', 'dos', 'el', 'els', 'en', 'i', 'la', 'las', 'les', 'lo', 'los', 'o', 'os', 'y', 'e', 'l']);

/** «CALLE DE ALCALA» → «Calle de Alcala» (el callejero no guarda las tildes) */
export function escribirCalle(t: string): string {
  return t.trim().toLowerCase().replace(/[\p{L}\p{N}]+/gu, (p, i: number) => (i > 0 && MENORES.has(p) ? p : p[0].toUpperCase() + p.slice(1)));
}

async function pedir<T>(ruta: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(API + ruta, { signal: signal ?? AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`CartoCiudad: HTTP ${r.status}`);
  return r.json() as Promise<T>;
}

function leerLugar(x: Respuesta): Lugar {
  // «CALLE GRANADA, Almería»: el municipio ya va aparte
  const calle = (x.address ?? '').split(',')[0].trim();
  // Al buscar por un punto, «CALLE» viene aparte del nombre
  const tipo = x.tip_via && !calle.toUpperCase().startsWith(x.tip_via.toUpperCase()) ? `${x.tip_via} ` : '';
  const via = escribirCalle(tipo + calle);
  const numero = x.type === 'portal' && x.portalNumber ? x.portalNumber : undefined;
  return {
    id: x.id, tipo: x.type === 'portal' ? 'portal' : 'calle',
    nombre: numero ? `${via.replace(new RegExp(`\\s+${numero}\\S*$`), '')}, ${numero}` : via,
    municipio: x.muniCode, nombreMunicipio: x.muni, provincia: x.province,
    ...(x.lat && x.lng && { punto: [x.lat, x.lng] as Punto }), ...(x.refCatastral && { refCatastral: x.refCatastral }),
  };
}

export interface Municipio { codigo: string; nombre: string }

/** Sin tildes, mayúsculas ni signos: «L'Hospitalet» → «l hospitalet» */
export const llano = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const TIPOS = new Set(['calle', 'c', 'cl', 'avenida', 'av', 'avda', 'avd', 'plaza', 'pl', 'plza', 'pza', 'paseo', 'ps', 'carretera', 'ctra', 'camino', 'ronda', 'rua', 'carrer', 'avinguda', 'placa', 'praza', 'kalea', 'pasaje', 'glorieta', 'rambla', 'urbanizacion', 'urb', 'poligono', 'barrio', 'travesia', 'cuesta', 'puerta']);

/**
 * «Gran Vía 32, Madrid» → la calle por un lado y el municipio por otro. Si al quitarlo no queda
 * una calle («Calle Madrid», «Paseo de Almería»), es que era parte del nombre.
 */
export function separarMunicipio(texto: string, municipios: ReadonlyMap<string, Municipio | null>): { calle: string; municipio: Municipio } | undefined {
  const trozos = [...texto.matchAll(/[\p{L}\p{M}\p{N}]+/gu)];
  for (let n = Math.min(8, trozos.length - 1); n > 0; n--) {
    const corte = trozos.length - n;
    const municipio = municipios.get(llano(texto.slice(trozos[corte].index)));
    const resto = trozos.slice(0, corte).map((x) => llano(x[0]));
    if (municipio && !MENORES.has(resto.at(-1)!) && resto.some((x) => !TIPOS.has(x) && !MENORES.has(x) && !/^\d+$/.test(x))) {
      return { calle: texto.slice(0, trozos[corte].index).replace(/[\s,.-]+$/, ''), municipio };
    }
  }
  return undefined;
}

const candidatos = (q: string, signal?: AbortSignal, municipio?: Municipio) => pedir<Respuesta[]>(`candidates?limit=12&q=${encodeURIComponent(q)}${municipio ? `&municipio_filter=${encodeURIComponent(municipio.nombre.replaceAll(' / ', '/'))}` : ''}`, signal);

/** Calles y portales que se parecen a lo escrito: primero los del municipio que se mira y después los de toda España. */
export async function buscarCalles(texto: string, municipio?: Municipio, signal?: AbortSignal): Promise<Lugar[]> {
  const listas = await Promise.all([...(municipio ? [candidatos(texto, signal, municipio)] : []), candidatos(texto, signal)]);
  return elegirLugares(listas.flat(), texto, municipio);
}
/** Calles y portales de un solo municipio, el que se ha escrito. */
export async function buscarCallesEn(calle: string, municipio: Municipio, signal?: AbortSignal): Promise<Lugar[]> {
  return elegirLugares((await candidatos(calle, signal, municipio)).filter((x) => x.muniCode === municipio.codigo), calle, municipio);
}
function elegirLugares(lista: Respuesta[], texto: string, municipio?: Municipio): Lugar[] {
  const vistos = new Set<string>();
  const q = llano(texto);
  // El callejero devuelve nombres parecidos: los que coinciden del todo, delante
  const lejos = (l: Lugar) => { const n = llano(l.nombre); return n === q ? 0 : ` ${n} `.includes(` ${q} `) ? 1 : 2; };
  return lista.filter((x) => (x.type === 'callejero' || x.type === 'portal') && !vistos.has(x.id) && vistos.add(x.id)).map(leerLugar)
    .sort((a, b) => Number(b.municipio === municipio?.codigo) - Number(a.municipio === municipio?.codigo) || lejos(a) - lejos(b));
}

/** «MULTILINESTRING((-2.45 36.84,…),(…))» → puntos */
export function leerLineas(geom: string | null | undefined): Punto[][] {
  return [...(geom ?? '').matchAll(/\(([^()]+)\)/g)].map((m) => m[1].split(',').map((p) => { const [lon, lat] = p.trim().split(/\s+/).map(Number); return [lat, lon] as Punto; }));
}

/** Por dónde va una calle entera. */
export async function trazadoDe(calle: Lugar): Promise<Punto[][]> {
  const r = await pedir<Respuesta | Respuesta[]>(`find?type=callejero&id=${encodeURIComponent(calle.id)}`);
  const lineas = (Array.isArray(r) ? r : [r]).flatMap((x) => leerLineas(x.geom)).filter((l) => l.length > 1);
  if (!lineas.length) throw new Error('El callejero no tiene dibujada esta calle');
  return lineas;
}

/** El portal más cercano a un punto; undefined si no hay ninguno cerca. */
export async function portalEn([lat, lon]: Punto, signal?: AbortSignal): Promise<Lugar | undefined> {
  // 5 decimales son un metro: no hace falta enviar más
  const r = await fetch(`${API}reverseGeocode?lon=${lon.toFixed(5)}&lat=${lat.toFixed(5)}`, { signal: signal ?? AbortSignal.timeout(15_000) });
  if (!r.ok || r.status === 204) return undefined;
  const x = await r.json().catch(() => undefined) as Respuesta | undefined;
  return x?.muniCode ? leerLugar({ ...x, type: 'portal' }) : undefined;
}

/**
 * Mapa oficial de precios por zonas de unas calles, del Catastro. Sus condiciones no permiten
 * copiar los datos, así que solo se enlaza, centrado en la parcela. No cubre País Vasco ni Navarra.
 */
export function enlaceCatastro(refCatastral: string, hoy = new Date()): string {
  // Los valores del año siguiente se publican en otoño
  const anio = hoy.getFullYear() + (hoy.getMonth() >= 9 ? 1 : 0);
  return `https://www1.sedecatastro.gob.es/Cartografia/mapa.aspx?refcat=${refCatastral.slice(0, 14)}&final=IAMIU&ZV=SI&ANYOZV=${anio}`;
}
export const conCatastro = (provincia: string) => !['01', '20', '31', '48'].includes(provincia);
