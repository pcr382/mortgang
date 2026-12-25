// Datos que usa la web. Los oficiales los renueva scripts/actualizar-datos.mjs.
import type { TipoHipoteca } from '../lib/motor.ts';
import entidadesJson from './entidades.json' with { type: 'json' };
import { infoEntidad } from './entidades-info.ts';
import mercadoJson from './mercado.json' with { type: 'json' };
import ofertasJson from './ofertas.json' with { type: 'json' };
import regionesJson from './regiones.json' with { type: 'json' };

export const mercado = mercadoJson;
export const euribor: readonly { mes: string; valor: number }[] = mercadoJson.euribor;
export const euriborActual = euribor[euribor.length - 1];

export interface DatosComunidad {
  hipotecas: number;
  importeMedio: number;
  variacionHipotecas: number | null;
  variacionPrecio: number;
}
export const ine = {
  ...regionesJson,
  comunidades: regionesJson.comunidades as Readonly<Record<string, DatosComunidad>>,
};

export interface Condiciones {
  tipo?: number;
  diferencial?: number;
  apertura?: number;
  tae?: number;
}
export interface Entidad {
  codigo: string;
  nombre: string;
  ambito?: readonly string[];
  fija: Condiciones | null;
  variable: Condiciones | null;
}
export const bde = {
  periodo: entidadesJson.periodo.replace(/(\d+)\/(\d)/, '$2.º trimestre de $1'),
  fuente: entidadesJson.fuente,
  entidades: (entidadesJson.entidades as { codigo: string; nombre: string; fija: Condiciones | null; variable: Condiciones | null }[])
    .map((e): Entidad => ({ codigo: e.codigo, fija: e.fija, variable: e.variable, ...infoEntidad(e.codigo, e.nombre) })),
};

export interface Oferta {
  id: string;
  /** Código de la entidad en el Banco de España. */
  entidad: string;
  banco: string;
  tipo: TipoHipoteca;
  /** Meses de la primera etapa (mixta y variable). Con 0, Euríbor desde el principio y «tin» vale 0. */
  meses: number;
  /** Interés y diferencial con todas las rebajas. */
  tin: number;
  dif: number;
  /** Lo mismo sin contratar nada, cuando se conoce. */
  tinSin?: number;
  difSin?: number;
  /** Comisión (%) por amortizar una parte en la etapa fija y en la variable, cuando se publican. */
  comision?: number;
  comisionVariable?: number;
  /** Comisión de apertura en %, y su mínimo en euros. */
  apertura?: number;
  aperturaMin?: number;
  /** Requisitos: préstamo mínimo (€), plazo máximo (años) e ingresos al mes (€). */
  minimo?: number;
  plazoMax?: number;
  ingresos?: number;
  /** Hay que contratar productos (nómina, seguros…) para llegar a ese interés. */
  productos: boolean;
  nota?: string;
  fuente: keyof typeof ofertasJson.fuentes;
  /** Página del banco de la que sale. */
  url?: string;
  /** Comunidades donde trabaja; sin valor, en toda España. */
  zona?: readonly string[];
}
export interface Fuente { nombre: string; fecha: string; url?: string }
export const ofertas = {
  ...ofertasJson,
  fuentes: ofertasJson.fuentes as Record<Oferta['fuente'], Fuente>,
  ofertas: (ofertasJson.ofertas as Oferta[]).map((o): Oferta => {
    const { ambito } = infoEntidad(o.entidad, o.banco);
    return !ambito || ambito.includes('ES') ? o : { ...o, zona: ambito };
  }),
};
export const entidadesConOferta = new Set(ofertas.ofertas.map((o) => o.banco)).size;

const mediana = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** Condiciones de partida de cada tipo: la oferta del medio entre las publicadas. */
export function condicionesTipicas(tipo: TipoHipoteca): { tin: number; diferencial: number; mesesIniciales: number } {
  const de = ofertas.ofertas.filter((o) => o.tipo === tipo);
  // Las que empiezan ya en Euríbor no tienen interés de salida
  const conSalida = de.filter((o) => o.tin > 0);
  return {
    tin: mediana(conSalida.map((o) => o.tin)),
    diferencial: tipo === 'fija' ? 0.6 : mediana(de.map((o) => o.dif)),
    mesesIniciales: tipo === 'fija' ? 0 : mediana(conSalida.map((o) => o.meses)),
  };
}
