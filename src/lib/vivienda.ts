// «Mercado»: qué dato oficial hay de cada zona, tipo de vivienda y medida. Los ficheros los
// prepara scripts/lib/vivienda.mjs y los carga src/datos/vivienda.ts.
import { COMUNIDADES, comunidadDe, PROVINCIAS, zonaComunidad } from './zonas.ts';

export type Operacion = 'compra' | 'alquiler';
/** Precio por metro o precio de la vivienda entera (al mes, si es alquiler) */
export type Medida = 'm2' | 'precio';
export type TipoCompra = 'total' | 'nueva' | 'usada' | 'protegida';
export type TipoAlquiler = 'piso' | 'casa';
/** «nuevo»: lo que cuesta alquilar hoy. «vigente»: lo que pagan quienes ya están dentro, que es lo que publica el Ministerio */
export type Contrato = 'nuevo' | 'vigente';
/** Sin «contrato», los alquileres en vigor */
export interface Vista { operacion: Operacion; medida: Medida; compra: TipoCompra; alquiler: TipoAlquiler; contrato?: Contrato }

export const TIPOS_COMPRA: readonly TipoCompra[] = ['total', 'nueva', 'usada', 'protegida'];

/** Valores seguidos desde un periodo: «2004-1» (trimestre) o 2010 (año) */
export interface SerieDatos { desde: string | number; v: (number | null)[] }
/** La fecha solo va si no es la del resto de zonas */
type Par = [hoy: number, haceUnAnio: number | null, fecha?: string];
type PorTipo<T> = Partial<Record<TipoCompra, T>>;
type PorEdificio = Partial<Record<'total' | 'piso' | 'casa', SerieDatos>>;
interface Ine { precio?: PorEdificio; m2?: PorEdificio }
type AlquilerIne = Partial<Record<'m2' | 'm225' | 'm275' | 'mes' | 'mes25' | 'mes75', SerieDatos>>;

export interface Resumen {
  actualizado: string;
  fechas: { m2: string; precio: string; ventas: string; ine: number; ineAlquiler: number };
  zonas: Record<string, { m2?: PorTipo<Par>; precio?: PorTipo<Par>; ventas?: PorTipo<Par> }>;
}
type SeriesZona = { m2?: PorTipo<SerieDatos>; precio?: PorTipo<SerieDatos>; ventas?: PorTipo<SerieDatos> };
export interface Espana { series: Record<string, SeriesZona>; ine: Ine; alquiler: AlquilerIne }
export interface CompraProvincia {
  series: Record<string, SeriesZona>;
  /** Ventas: últimos 12 meses y los 12 anteriores, en el orden de TIPOS_COMPRA */
  municipios: Record<string, { m2?: PorTipo<SerieDatos>; ine?: Ine; ventas?: [number[], number[]] }>;
  barrios: Record<string, { ine?: Ine; alquiler?: AlquilerIne }>;
}
/** nº de alquileres, céntimos por m² al mes (mitad, cuarto barato, cuarto caro), € al mes (igual) y m² */
type Actual = (number | null)[];
export type FilaAlquiler = [piso: Actual | 0, seriePiso: (number | null)[] | 0, casa?: Actual | 0, serieCasa?: (number | null)[]];
/** Quién publica los contratos nuevos de una comunidad, y de cuándo son */
export type FuenteNuevos = 'gva' | 'cataluna' | 'aragon' | 'baleares' | 'euskadi' | 'navarra';
export interface Nuevos {
  /** Año al que se refiere la estimación, y el de los alquileres en vigor de los que sale */
  anio: number;
  base: number;
  /** Municipios donde se ha podido comparar, fallo habitual en % y, entre 8 de cada 10, lo real dividido entre lo estimado */
  comprobados: number;
  fallo: number;
  margen: [number, number];
  fuentes: Record<FuenteNuevos, { anio: number; periodo: string; /** Publica la media; si no, el del medio */ media?: true }>;
  /** Por cuánto multiplicar el cuarto caro de los alquileres en vigor de cada zona */
  factores: Record<string, number>;
  /** € al mes de los contratos firmados, cuántos son, los del año anterior y sus cuartos barato y caro */
  publicados: Record<string, [fuente: FuenteNuevos, valor: number, casos?: number | null, antes?: number | null, barato?: number | null, caro?: number | null]>;
}
export interface Buscador { municipios: Record<string, string>; barrios: Record<string, [nombre: string, municipio: string]> }

/** Lo que haya cargado hasta el momento. «Provincia» es la que se está mirando. */
export interface Almacen {
  resumen: Resumen;
  espana: Espana;
  alquileres: { anios: number[]; zonas: Record<string, FilaAlquiler> };
  buscador: Buscador;
  /** Hace falta para «lo que cuesta alquilar hoy» */
  nuevos?: Nuevos;
  compra?: CompraProvincia;
  alquilerMunicipios?: Record<string, FilaAlquiler>;
  alquilerSecciones?: Record<string, FilaAlquiler>;
}

export type Fuente = 'tasacion' | 'ventas' | 'escrituras' | 'alquiler' | 'alquilerIne' | 'nuevo' | 'estimado';
export interface Dato {
  valor: number;
  /** Cambio en un año, en % */
  variacion?: number;
  /** La mitad de las viviendas está entre estos dos valores */
  rango?: [number, number];
  /** Cuántos alquileres hay detrás */
  casos?: number;
  /** Tamaño habitual, m² */
  tamano?: number;
  /** «2026-2» o «2025» */
  fecha: string;
  /** Entre qué dos valores estará el real en 8 de cada 10 casos, si es una estimación sin contratos publicados cerca */
  margen?: [number, number];
  /** De qué contratos nuevos sale, si se publican en esa zona o en una que la contiene */
  segun?: { zona: string; fuente: FuenteNuevos; periodo: string; media: boolean };
  fuente: Fuente;
}

// ── Qué es cada zona ──────────────────────────────────────────────────────────
export type Nivel = 'pais' | 'comunidad' | 'provincia' | 'municipio' | 'distrito' | 'seccion' | 'barrio';

export function nivelDe(zona: string): Nivel | undefined {
  if (zona === 'ES') return 'pais';
  if (/^C\d\d$/.test(zona)) return zona.slice(1) in COMUNIDADES ? 'comunidad' : undefined;
  if (/^P\d\d$/.test(zona)) return zona.slice(1) in PROVINCIAS ? 'provincia' : undefined;
  if (/^ES\d{3}D\d{5}$/.test(zona)) return 'barrio';
  return ({ 5: 'municipio', 7: 'distrito', 10: 'seccion' } as const)[/^\d+$/.test(zona) ? zona.length as 5 : 0 as 5];
}

/** Municipio al que pertenece un barrio, un distrito o una sección (o el propio municipio) */
export function municipioDe(zona: string, b: Buscador): string | undefined {
  const nivel = nivelDe(zona);
  if (nivel === 'barrio') return b.barrios[zona]?.[1];
  return nivel === 'municipio' || nivel === 'distrito' || nivel === 'seccion' ? zona.slice(0, 5) : undefined;
}

export function provinciaDe(zona: string, b: Buscador): string | undefined {
  return nivelDe(zona) === 'provincia' ? zona.slice(1) : municipioDe(zona, b)?.slice(0, 2);
}

/** De la zona hacia arriba: municipio, provincia, comunidad y España. Las secciones pasan antes por su barrio o distrito. */
export function cadena(zona: string, b: Buscador, barrio?: string): string[] {
  const nivel = nivelDe(zona);
  const pasos: string[] = [zona];
  if (nivel === 'seccion') { if (barrio) pasos.push(barrio); pasos.push(zona.slice(0, 7)); }
  const municipio = municipioDe(zona, b);
  if (municipio && municipio !== zona) pasos.push(municipio);
  const provincia = provinciaDe(zona, b);
  if (provincia) {
    if (nivel !== 'provincia') pasos.push(`P${provincia}`);
    const comunidad = zonaComunidad(comunidadDe(provincia));
    if (comunidad !== `P${provincia}`) pasos.push(comunidad);
  }
  if (zona !== 'ES') pasos.push('ES');
  return pasos;
}

export function nombreDe(zona: string, b: Buscador): string {
  switch (nivelDe(zona)) {
    case 'pais': return 'España';
    case 'comunidad': return COMUNIDADES[zona.slice(1)].nombre;
    case 'provincia': return PROVINCIAS[zona.slice(1)];
    case 'municipio': return b.municipios[zona] ?? zona;
    case 'distrito': return `Distrito ${Number(zona.slice(5))}`;
    case 'seccion': return `Zona ${Number(zona.slice(7))} del distrito ${Number(zona.slice(5, 7))}`;
    case 'barrio': return b.barrios[zona]?.[0] ?? zona;
    default: return zona;
  }
}

/** Provincia o municipio con el mismo nombre que su capital: hay que decir cuál es cuál */
export function nombreClaro(zona: string, b: Buscador): string {
  const n = nombreDe(zona, b);
  // Ceuta y Melilla son provincia y municipio a la vez
  return nivelDe(zona) === 'provincia' && !/^P5[12]$/.test(zona) && Object.entries(b.municipios).some(([c, m]) => c.startsWith(zona.slice(1)) && m === n) ? `${n} (provincia)` : n;
}

// ── Fechas y series ───────────────────────────────────────────────────────────
/** «2026-2» → 2026,25; 2025 → 2025. Sirve de eje horizontal */
export function enAnios(periodo: string | number): number {
  const [a, t] = String(periodo).split('-').map(Number);
  return t ? a + (t - 1) / 4 : a;
}
export function escribirPeriodo(x: number, trimestral: boolean): string {
  return trimestral ? `${Math.floor(x)}-${Math.round((x % 1) * 4) + 1}` : String(x);
}
/** «2026-2» → «2.º trimestre de 2026» */
export function fechaDato(f: string): string {
  const [a, t] = f.split('-');
  return t ? `${t}.º trimestre de ${a}` : a;
}

export interface Linea { xs: number[]; v: (number | undefined)[]; trimestral: boolean }
function enLinea(s: SerieDatos | undefined): Linea | undefined {
  if (!s) return undefined;
  const trimestral = typeof s.desde === 'string';
  const desde = enAnios(s.desde);
  return { xs: s.v.map((_, i) => desde + (trimestral ? i / 4 : i)), v: s.v.map((x) => x ?? undefined), trimestral };
}

const cambio = (hoy: number, antes: number | null | undefined) => (antes ? (hoy / antes - 1) * 100 : undefined);

/** Último dato de una serie, si no es demasiado antiguo, con lo que ha cambiado en un año. */
function ultimo(s: SerieDatos | undefined, hasta: string | number, fuente: Fuente, maximo = 1): Dato | undefined {
  const l = enLinea(s);
  const i = l ? l.v.findLastIndex((x) => x !== undefined) : -1;
  if (!l || i < 0 || enAnios(hasta) - l.xs[i] > maximo) return undefined;
  const valor = l.v[i]!;
  return { valor, variacion: cambio(valor, l.v[i - (l.trimestral ? 4 : 1)]), fecha: escribirPeriodo(l.xs[i], l.trimestral), fuente };
}

// ── Datos ─────────────────────────────────────────────────────────────────────
function datoCompra(a: Almacen, zona: string, medida: Medida, tipo: TipoCompra): Dato | undefined {
  const { fechas, zonas } = a.resumen;
  const nivel = nivelDe(zona);
  if (nivel === 'pais' || nivel === 'comunidad' || nivel === 'provincia') {
    const par = zonas[zona]?.[medida]?.[tipo];
    return par && { valor: par[0], variacion: cambio(par[0], par[1]), fecha: par[2] ?? fechas[medida], fuente: medida === 'm2' ? 'tasacion' : 'ventas' };
  }
  if (nivel === 'municipio') {
    const m = a.compra?.municipios[zona];
    const tasado = medida === 'm2' ? ultimo(m?.m2?.[tipo], fechas.m2, 'tasacion') : undefined;
    // En los pueblos de 20.000 a 25.000 habitantes solo hay precio de escrituras
    return tasado ?? (tipo === 'total' ? ultimo(m?.ine?.[medida]?.total, fechas.ine, 'escrituras') : undefined);
  }
  return nivel === 'barrio' && tipo === 'total' ? ultimo(a.compra?.barrios[zona]?.ine?.[medida]?.total, fechas.ine, 'escrituras') : undefined;
}

function filaAlquiler(a: Almacen, zona: string): FilaAlquiler | undefined {
  const nivel = nivelDe(zona);
  if (nivel === 'comunidad' || nivel === 'provincia') return a.alquileres.zonas[zona];
  return nivel === 'municipio' ? a.alquilerMunicipios?.[zona] : a.alquilerSecciones?.[zona];
}

const alquilerIneDe = (a: Almacen, zona: string) => (zona === 'ES' ? a.espana.alquiler : a.compra?.barrios[zona]?.alquiler);

function datoAlquiler(a: Almacen, zona: string, medida: Medida, tipo: TipoAlquiler): Dato | undefined {
  const nivel = nivelDe(zona);
  if (nivel === 'pais' || nivel === 'barrio') {
    // El INE no separa pisos y casas: se cuenta como piso, que es casi todo
    if (tipo === 'casa') return undefined;
    const s = alquilerIneDe(a, zona);
    const k = medida === 'm2' ? 'm2' : 'mes';
    const d = ultimo(s?.[k], a.resumen.fechas.ineAlquiler, 'alquilerIne', 0);
    const [bajo, alto] = [`${k}25`, `${k}75`].map((x) => s?.[x as 'm225']?.v.at(-1));
    return d && { ...d, ...(bajo && alto && { rango: [bajo, alto] as [number, number] }) };
  }
  const f = filaAlquiler(a, zona);
  const [actual, serie] = tipo === 'piso' ? [f?.[0], f?.[1]] : [f?.[2], f?.[3]];
  if (!actual || !serie) return undefined;
  const [casos, m2, m25, m75, mes, mes25, mes75, tamano] = actual;
  const [valor, bajo, alto] = medida === 'm2' ? [m2, m25, m75].map((x) => x && x / 100) : [mes, mes25, mes75];
  if (!valor) return undefined;
  return {
    valor, fecha: String(a.alquileres.anios.at(-1)), fuente: 'alquiler',
    ...(medida === 'm2' && { variacion: cambio(serie.at(-1) ?? 0, serie.at(-2)) }),
    ...(bajo && alto && { rango: [bajo, alto] as [number, number] }), ...(casos && { casos }), ...(tamano && { tamano }),
  };
}

/** De la zona hacia arriba, la primera de la que se sabe cuánto se separan los contratos nuevos de los que ya hay */
function conFactor(a: Almacen, zona: string): string | undefined {
  const f = a.nuevos?.factores;
  return f && [zona, municipioDe(zona, a.buscador), `P${provinciaDe(zona, a.buscador)}`].find((z) => z && z in f);
}

/** Lo que cuesta un contrato nuevo: el publicado, si lo hay, o una estimación a partir de los alquileres en vigor */
function datoNuevo(a: Almacen, zona: string, medida: Medida, tipo: TipoAlquiler): Dato | undefined {
  const n = a.nuevos;
  if (!n) return undefined;
  const vigente = datoAlquiler(a, zona, medida, tipo);
  const { tamano } = vigente ?? {};
  // Lo publicado junta pisos y casas, va por vivienda y casi todo son pisos
  const suyo = medida === 'precio' && tipo === 'piso' ? n.publicados[zona] : undefined;
  if (suyo) {
    const [fuente, valor, casos, antes, barato, caro] = suyo;
    const { anio, periodo, media } = n.fuentes[fuente];
    return {
      valor, variacion: cambio(valor, antes), fecha: String(anio), fuente: 'nuevo', segun: { zona, fuente, periodo, media: !!media },
      ...(barato && caro ? { rango: [barato, caro] as [number, number] } : {}), ...(casos ? { casos } : {}), ...(tamano && { tamano }),
    };
  }
  const de = conFactor(a, zona);
  if (!vigente || !de) return undefined;
  const conPisos = (z: string) => { const p = datoAlquiler(a, z, medida, 'piso'); return p?.rango && { mitad: p.valor, caro: p.rango[1] }; };
  const pisos = conPisos(zona) ?? (tipo === 'casa' ? conPisos(de) : undefined);
  if (!pisos) return undefined;
  // Entre las casas hay de todo y su cuarto caro engaña: se separan de las que ya hay lo mismo que los pisos
  const bruto = (tipo === 'casa' ? (vigente.valor * pisos.caro) / pisos.mitad : pisos.caro) * n.factores[de];
  const [fuente] = n.publicados[de] ?? [];
  // Sin falsa precisión: de diez en diez euros al mes y de diez en diez céntimos por metro
  const redondo = (x: number) => (medida === 'm2' ? Math.round(x * 10) / 10 : Math.round(x / 10) * 10);
  return {
    valor: redondo(bruto), fecha: String(fuente ? n.fuentes[fuente].anio : n.anio), fuente: 'estimado', ...(tamano && { tamano }),
    // En toda España unos fallos se compensan con otros, y con las casas no hay con qué comprobarlo
    ...(fuente ? { segun: { zona: de, fuente, periodo: n.fuentes[fuente].periodo, media: !!n.fuentes[fuente].media } }
      : zona === 'ES' || tipo === 'casa' ? {} : { margen: n.margen.map((x) => redondo(bruto * x)) as [number, number] }),
  };
}

export function datoDe(a: Almacen, zona: string, v: Vista): Dato | undefined {
  if (v.operacion === 'compra') return datoCompra(a, zona, v.medida, v.compra);
  return (v.contrato === 'nuevo' ? datoNuevo : datoAlquiler)(a, zona, v.medida, v.alquiler);
}

/** El dato de la zona o, si no lo hay, el de la más pequeña que la contiene. */
export function datoCercano(a: Almacen, zonas: string[], v: Vista): { zona: string; dato: Dato } | undefined {
  for (const zona of zonas) { const dato = datoDe(a, zona, v); if (dato) return { zona, dato }; }
  return undefined;
}

/** Precio en escrituras de pisos y casas por separado (INE), en municipios y barrios */
export function porEdificio(a: Almacen, zona: string, medida: Medida, edificio: 'piso' | 'casa'): Dato | undefined {
  const ine = nivelDe(zona) === 'barrio' ? a.compra?.barrios[zona]?.ine : a.compra?.municipios[zona]?.ine;
  return ultimo(ine?.[medida]?.[edificio], a.resumen.fechas.ine, 'escrituras', 0);
}

/** Precio por m² útil en las escrituras (INE): España, municipios medianos y grandes, y barrios */
export function escriturasDe(a: Almacen, zona: string): Dato | undefined {
  const ine = zona === 'ES' ? a.espana.ine : nivelDe(zona) === 'barrio' ? a.compra?.barrios[zona]?.ine : a.compra?.municipios[zona]?.ine;
  return ultimo(ine?.m2?.total, a.resumen.fechas.ine, 'escrituras', 0);
}

/** Ventas de los últimos 12 meses y su cambio frente a los 12 anteriores */
export function ventasDe(a: Almacen, zona: string, tipo: TipoCompra): { ventas: number; variacion?: number } | undefined {
  const m = a.compra?.municipios[zona]?.ventas;
  const i = TIPOS_COMPRA.indexOf(tipo);
  const par = nivelDe(zona) === 'municipio' ? (m && [m[0][i], m[1][i]]) : a.resumen.zonas[zona]?.ventas?.[tipo];
  return par && { ventas: par[0]!, variacion: cambio(par[0]!, par[1]) };
}

/** Evolución de la zona, siempre de la misma fuente que su dato. */
export function serieDe(a: Almacen, zona: string, v: Vista, fuente?: Fuente): Linea | undefined {
  const f = fuente ?? datoDe(a, zona, v)?.fuente;
  const nivel = nivelDe(zona);
  if (v.operacion === 'alquiler') {
    if (nivel === 'pais' || nivel === 'barrio') return enLinea(alquilerIneDe(a, zona)?.m2);
    const fila = filaAlquiler(a, zona);
    const s = v.alquiler === 'piso' ? fila?.[1] : fila?.[3];
    return s ? enLinea({ desde: a.alquileres.anios[0], v: s.map((x) => x && x / 100) }) : undefined;
  }
  if (f === 'escrituras') {
    const ine = zona === 'ES' ? a.espana.ine : nivel === 'barrio' ? a.compra?.barrios[zona]?.ine : a.compra?.municipios[zona]?.ine;
    return enLinea(ine?.[v.medida]?.total);
  }
  if (nivel === 'municipio') return v.medida === 'm2' ? enLinea(a.compra?.municipios[zona]?.m2?.[v.compra]) : undefined;
  return enLinea((zona === 'ES' ? a.espana : a.compra)?.series[zona]?.[v.medida]?.[v.compra]);
}

/** Zonas mayores cuya evolución viene de la misma fuente y se puede poner al lado. */
export function comparables(a: Almacen, zonas: string[], v: Vista): string[] {
  const [zona, ...mayores] = zonas;
  const fuente = datoDe(a, zona, v)?.fuente;
  if (!fuente) return [];
  const validas: Record<Fuente, Nivel[]> = {
    tasacion: ['provincia', 'pais'], ventas: ['pais'], escrituras: ['municipio', 'pais'],
    alquiler: ['municipio', 'provincia'], alquilerIne: ['municipio', 'pais'], nuevo: ['municipio', 'provincia', 'pais'], estimado: ['municipio', 'provincia', 'pais'],
  };
  if (fuente === 'nuevo' || fuente === 'estimado') return mayores.filter((z) => validas[fuente].includes(nivelDe(z)!) && datoDe(a, z, v)).slice(0, 2);
  return mayores.filter((z) => validas[fuente].includes(nivelDe(z)!) && serieDe(a, z, v, fuente)?.v.some((x) => x !== undefined));
}

// ── Colores del mapa ──────────────────────────────────────────────────────────
/** Límites redondos que reparten las zonas en grupos parecidos: de 6 colores salen 5 límites. */
export function cortes(valores: number[], clases = 6): number[] {
  const orden = [...valores].sort((a, b) => a - b);
  if (orden.length < 2) return [];
  const en = (p: number) => orden[Math.min(orden.length - 1, Math.floor(p * orden.length))];
  const crudos = Array.from({ length: Math.min(clases, orden.length) - 1 }, (_, i, l = Math.min(clases, orden.length)) => en((i + 1) / l));
  const ancho = (crudos.at(-1)! - crudos[0]) / Math.max(1, crudos.length - 1) || orden.at(-1)! - orden[0];
  if (!ancho) return [];
  const pot = 10 ** Math.floor(Math.log10(ancho / 2));
  const dentro = (xs: number[]) => [...new Set(xs)].filter((x) => x > orden[0] && x <= orden.at(-1)!);
  const todos = dentro(crudos).length;
  let mejor: number[] = [];
  // El redondeo más grande que no se coma ningún límite
  for (const paso of [5, 2, 1, 0.5, 0.2, 0.1, 0.01].map((m) => m * pot).filter((p) => p <= ancho / 2)) {
    const redondos = dentro(crudos.map((x) => Math.round(Math.round(x / paso) * paso * 1e6) / 1e6));
    if (redondos.length > mejor.length) mejor = redondos;
    if (mejor.length >= todos) break;
  }
  return mejor.length ? mejor : dentro(crudos);
}
/** En qué grupo cae un valor: 0 es el más barato */
export const grupoDe = (valor: number, limites: number[]): number => limites.filter((l) => valor >= l).length;

// ── Calles ────────────────────────────────────────────────────────────────────
export interface ResumenCalle { media: number; minimo: number; maximo: number; conDato: number }
/** Alquiler de una calle a partir de las zonas por las que pasa, según los metros de cada una. */
export function resumenCalle(a: Almacen, tramos: { id: string; metros: number }[], v: Vista): ResumenCalle | undefined {
  const datos = tramos.flatMap((t) => { const d = datoDe(a, t.id, v); return d ? [{ valor: d.valor, metros: t.metros }] : []; });
  if (!datos.length) return undefined;
  const metros = datos.reduce((s, d) => s + d.metros, 0);
  return {
    media: datos.reduce((s, d) => s + d.valor * d.metros, 0) / metros, conDato: datos.length,
    minimo: Math.min(...datos.map((d) => d.valor)), maximo: Math.max(...datos.map((d) => d.valor)),
  };
}
