// Un «caso» es todo lo que la persona ha escrito en el simulador. Se guarda en su navegador
// y se puede compartir en un enlace; nunca pasa por ningún servidor.
import { condicionesTipicas, euribor, euriborActual, type Oferta } from '../datos/index.ts';
import { COMUNIDADES } from './impuestos.ts';
import { duracion, euros, mesLargo, mesSiguiente, pctExacto, sumarMeses } from './formato.ts';
import { bonificacionActiva, euriborConstante, euriborHistorico, type Amortizacion, type CaminoEuribor, type Hipoteca, type TipoHipoteca, type Vinculacion } from './motor.ts';

export type Escenario =
  | { tipo: 'constante'; valor: number }
  | { tipo: 'camino'; valor: number; hasta: number; anios: number }
  | { tipo: 'historia'; desde: string };

export interface Caso {
  nombre: string;
  precio: number;
  comunidad: string;
  obraNueva: boolean;
  /** Mes de la primera cuota, «AAAA-MM». */
  inicio: string;
  hipoteca: Hipoteca;
  escenario: Escenario;
}

/** Comienzos con sentido para «¿y si se repite la historia?». */
export const HISTORIAS = [
  { desde: '2004-01', nombre: 'Como en 2004: sube hasta el 5,39 % y luego se hunde' },
  { desde: '2008-07', nombre: 'Como en 2008: de máximos a mínimos' },
  { desde: '2014-01', nombre: 'Como en 2014: ocho años casi a cero' },
  { desde: '2021-12', nombre: 'Como en 2022: subida de golpe' },
] as const;

export function crearCamino(e: Escenario): CaminoEuribor {
  if (e.tipo === 'constante') return euriborConstante(e.valor);
  if (e.tipo === 'historia') return euriborHistorico(euribor, e.desde);
  const meses = Math.max(1, e.anios * 12);
  return (mes) => e.valor + (e.hasta - e.valor) * Math.min(1, (mes - 1) / meses);
}

/** Tres decimales: hay ofertas al 1,925 %. */
export const redondearTipo = (x: number) => Math.round(x * 1000) / 1000;

export function hipotecaNueva(tipo: TipoHipoteca, capital = 200_000, meses = 360): Hipoteca {
  return {
    tipo, capital, meses, ...condicionesTipicas(tipo), revisionMeses: 12,
    vinculaciones: [], amortizaciones: [],
    comisionApertura: 0, comisionAmortFijo: 0, comisionAmortVariable: 0, mesesComisionVariable: 36, tasacion: 350,
  };
}

/** Cambia de tipo conservando el préstamo y las amortizaciones. */
export function cambiarTipo(h: Hipoteca, tipo: TipoHipoteca): Hipoteca {
  const bon = h.vinculaciones.reduce((s, v) => s + v.bonificacion, 0);
  const t = condicionesTipicas(tipo);
  return { ...h, tipo, ...t, tin: redondearTipo(t.tin + bon), diferencial: redondearTipo(t.diferencial + bon) };
}

/** «2,40 % 5 años, luego Euríbor + 0,60 %» */
export function textoCondiciones(c: { tipo: TipoHipoteca; tin: number; meses: number; dif: number }, corto = false): string {
  const variable = `${corto ? 'E' : 'Euríbor'} ${c.dif < 0 ? '−' : '+'} ${pctExacto(Math.abs(c.dif))}`;
  if (c.tipo === 'fija') return corto ? pctExacto(c.tin) : `${pctExacto(c.tin)} siempre`;
  return c.meses ? `${pctExacto(c.tin)} ${duracion(c.meses)}, luego ${variable}` : `${variable} desde el principio`;
}

/** Condiciones ya rebajadas por los productos contratados. */
export function describir(h: Hipoteca): string {
  const bon = bonificacionActiva(h);
  return textoCondiciones({ tipo: h.tipo, tin: Math.max(0, h.tin - bon), meses: h.mesesIniciales, dif: h.diferencial - bon });
}

/** «Del 3,31 % al 4,31 % en 5 años» */
export function describirEscenario(e: Escenario): string {
  if (e.tipo === 'constante') return `Siempre al ${pctExacto(e.valor)}`;
  if (e.tipo === 'camino') return `Del ${pctExacto(e.valor)} al ${pctExacto(e.hasta)} en ${duracion(e.anios * 12)}`;
  return HISTORIAS.find((h) => h.desde === e.desde)?.nombre ?? `Como desde ${mesLargo(e.desde)}`;
}

/** «200 € cada mes desde enero de 2027, para reducir el plazo» */
export function describirAmortizacion(a: Amortizacion, inicio: string): string {
  const mes = (n: number) => mesLargo(sumarMeses(inicio, n - 1));
  const cada = a.cadaMeses === 1 ? 'cada mes' : a.cadaMeses === 12 ? 'cada año' : `cada ${duracion(a.cadaMeses)}`;
  const cuando = a.cadaMeses ? `${cada} desde ${mes(a.mes)}${a.hastaMes ? ` hasta ${mes(a.hastaMes)}` : ''}` : `en ${mes(a.mes)}`;
  return `${a.total ? `Lo que falte para pagar ${euros(a.importe)} en total` : euros(a.importe)} ${cuando}, para reducir ${a.modo === 'plazo' ? 'el plazo' : 'la cuota'}`;
}

let contador = 0;
/** Identificador para lo que se añade a mano. No usa randomUUID, que solo existe con HTTPS. */
export const nuevoId = () => `n${Date.now().toString(36)}-${++contador}`;

export const PRODUCTOS_TIPICOS: readonly Vinculacion[] = [
  { id: 'nomina', nombre: 'Domiciliar la nómina', bonificacion: 0.5, costeAnual: 0, activa: true },
  { id: 'hogar', nombre: 'Seguro de hogar', bonificacion: 0.2, costeAnual: 250, activa: true },
  { id: 'vida', nombre: 'Seguro de vida', bonificacion: 0.3, costeAnual: 300, activa: true },
];

/** Comisión por amortizar de una oferta; si el banco no la publica, el máximo que permite la ley. */
export const comisionOferta = (o: Oferta) => ({ fijo: o.comision ?? 2, variable: o.comisionVariable ?? 0.25 });

/** ¿Se puede pedir la oferta sin contratar nada, y se sabe a qué precio? */
export const tieneSinProductos = (o: Oferta) => !o.productos || (o.tipo === 'fija' ? o.tinSin !== undefined : o.difSin !== undefined);

/**
 * Pone en una hipoteca las condiciones de una oferta: con todas sus rebajas y lo que cuesten
 * los seguros, o sin contratar nada.
 */
export function aplicarOferta(h: Hipoteca, o: Oferta, { costeSeguros = 0, sinProductos = false } = {}): Hipoteca {
  const { fijo, variable } = comisionOferta(o);
  const limpio = sinProductos && o.productos;
  return {
    ...h, tipo: o.tipo,
    // Sin interés de salida se deja uno normal, por si luego se le ponen años fijos
    tin: o.tin ? (limpio ? o.tinSin ?? o.tin : o.tin) : condicionesTipicas(o.tipo).tin,
    diferencial: o.tipo === 'fija' ? h.diferencial : limpio ? o.difSin ?? o.dif : o.dif,
    mesesIniciales: o.meses,
    comisionAmortFijo: fijo, comisionAmortVariable: variable, mesesComisionVariable: variable > 0.15 ? 36 : 60,
    comisionApertura: Math.round(Math.max(o.apertura ?? 0, ((o.aperturaMin ?? 0) / h.capital) * 100) * 1000) / 1000,
    vinculaciones: o.productos && !sinProductos && costeSeguros > 0
      ? [{ id: 'productos', nombre: `Seguros de ${o.banco}`, bonificacion: 0, costeAnual: costeSeguros, activa: true }]
      : [],
  };
}

export function casoInicial(): Caso {
  return {
    nombre: 'Mi hipoteca', precio: 250_000, comunidad: 'MD', obraNueva: false, inicio: mesSiguiente(),
    hipoteca: hipotecaNueva('fija'),
    escenario: { tipo: 'constante', valor: redondearTipo(euriborActual.valor) },
  };
}

// ── Leer un caso guardado o recibido por enlace, sin fiarse de lo que trae ──────────────

type Obj = Record<string, unknown>;
const objeto = (x: unknown): Obj => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : {});
const num = (x: unknown, min: number, max: number, defecto: number) =>
  (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : defecto);
const entero = (x: unknown, min: number, max: number, defecto: number) => Math.round(num(x, min, max, defecto));
const texto = (x: unknown, defecto: string) => (typeof x === 'string' && x.trim() ? x.slice(0, 60) : defecto);
const lista = (x: unknown) => (Array.isArray(x) ? x.slice(0, 20).map(objeto) : []);
const mesValido = (x: unknown): x is string => typeof x === 'string' && /^(19|20)\d\d-(0[1-9]|1[0-2])$/.test(x);

export function revisarCaso(x: unknown): Caso {
  const base = casoInicial();
  const o = objeto(x);
  const h = objeto(o.hipoteca);
  const e = objeto(o.escenario);
  const tipo = (['fija', 'variable', 'mixta'] as const).find((t) => t === h.tipo) ?? 'fija';
  const b = hipotecaNueva(tipo);
  const valor = num(e.valor, -1, 15, euriborActual.valor);

  return {
    nombre: texto(o.nombre, base.nombre),
    precio: num(o.precio, 1000, 20_000_000, base.precio),
    comunidad: COMUNIDADES.some((c) => c.id === o.comunidad) ? (o.comunidad as string) : base.comunidad,
    obraNueva: o.obraNueva === true,
    inicio: mesValido(o.inicio) ? o.inicio : base.inicio,
    escenario: e.tipo === 'historia' && mesValido(e.desde) ? { tipo: 'historia', desde: e.desde }
      : e.tipo === 'camino' ? { tipo: 'camino', valor, hasta: num(e.hasta, -1, 15, valor), anios: num(e.anios, 1, 40, 5) }
        : { tipo: 'constante', valor },
    hipoteca: {
      tipo,
      capital: num(h.capital, 1000, 20_000_000, b.capital),
      meses: entero(h.meses, 12, 600, b.meses),
      tin: num(h.tin, 0, 25, b.tin),
      mesesIniciales: tipo === 'fija' ? 0 : entero(h.mesesIniciales, 0, 480, b.mesesIniciales),
      ...(num(h.mesesCarencia, 0, 120, 0) >= 1 && { mesesCarencia: entero(h.mesesCarencia, 0, 120, 0) }),
      diferencial: num(h.diferencial, 0, 15, b.diferencial),
      revisionMeses: h.revisionMeses === 6 ? 6 : 12,
      comisionApertura: num(h.comisionApertura, 0, 10, 0),
      comisionAmortFijo: num(h.comisionAmortFijo, 0, 10, 0),
      comisionAmortVariable: num(h.comisionAmortVariable, 0, 10, 0),
      mesesComisionVariable: entero(h.mesesComisionVariable, 0, 480, 36),
      tasacion: num(h.tasacion, 0, 10_000, b.tasacion),
      vinculaciones: lista(h.vinculaciones).map((v, i): Vinculacion => ({
        id: `v${i}`, nombre: texto(v.nombre, 'Producto'), bonificacion: num(v.bonificacion, 0, 5, 0),
        costeAnual: num(v.costeAnual, 0, 20_000, 0), activa: v.activa !== false,
        ...(num(v.pagoUnico, 0, 200_000, 0) > 0 && { pagoUnico: num(v.pagoUnico, 0, 200_000, 0) }),
      })),
      amortizaciones: lista(h.amortizaciones).map((a, i): Amortizacion => ({
        id: `a${i}`, importe: num(a.importe, 0, 20_000_000, 0), mes: entero(a.mes, 1, 600, 12),
        cadaMeses: entero(a.cadaMeses, 0, 120, 0), modo: a.modo === 'cuota' ? 'cuota' : 'plazo',
        ...(a.hastaMes !== undefined && { hastaMes: entero(a.hastaMes, 1, 600, 600) }),
        ...(a.total === true && { total: true }),
      })),
    },
  };
}

export function codificar(c: Caso): string {
  const bytes = new TextEncoder().encode(JSON.stringify(c));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function decodificar(t: string): Caso | undefined {
  try {
    const bin = atob(t.replaceAll('-', '+').replaceAll('_', '/'));
    return revisarCaso(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))));
  } catch {
    return undefined;
  }
}
