// «Este piso»: una vivienda concreta, con lo que dice el anuncio y lo que saben los datos
// oficiales. Todo se guarda solo en el navegador.
import { condicionesTipicas } from '../datos/index.ts';
import { comunidad, COMUNIDADES as REGIONES, gastosEscritura, impuestoCompra } from './impuestos.ts';
import { cuotaFrancesa } from './motor.ts';
import { datoDe, escriturasDe, nivelDe, type Almacen, type TipoCompra } from './vivienda.ts';

export type SiNo = 'si' | 'no' | 'nose';
export interface Media { valor: number; zona: string; nombre: string; estimada?: true }
export interface Piso {
  id: string;
  nombre: string;
  /** Municipio del INE, barrio (si la ciudad los tiene) y referencia catastral */
  municipio?: string;
  barrio?: string;
  ref?: string;
  /** Lo que se ha rellenado solo: «Planta 3, puerta B» */
  situacion?: string;
  anio?: number;
  metros: number;
  planta: string;
  ascensor: SiNo;
  garaje: boolean;
  /** Letra del certificado energético */
  letra?: string;
  obraNueva: boolean;
  precio: number;
  reforma: number;
  /** Al mes */
  comunidad: number;
  /** Al año */
  ibi: number;
  seguro: number;
  /** Comunidad autónoma, para los impuestos */
  region: string;
  /** Hipoteca: % del precio, años e interés */
  ltv: number;
  anios: number;
  tin: number;
  /** €/m² de su zona la última vez que se miró, para comparar pisos de sitios distintos */
  media?: Media;
}

export const MAX_PISOS = 6;
export const PLANTAS = ['', 'Bajo', ...Array.from({ length: 9 }, (_, i) => `${i + 1}.º`), '10.º o más', 'Ático', 'Casa'] as const;

/** Planta del Catastro → opción del formulario */
export function plantaDe(pt: string | undefined): string {
  if (!pt) return '';
  if (pt === 'AT') return 'Ático';
  if (['BJ', 'BA', 'EN', 'PR'].includes(pt)) return pt === 'PR' ? '1.º' : 'Bajo';
  const n = /^\+?\d+$/.test(pt) ? Number(pt) : NaN;
  return Number.isNaN(n) ? '' : n === 0 ? 'Bajo' : n >= 10 ? '10.º o más' : `${n}.º`;
}
/** Pisos que hay que subir a pie si no hay ascensor */
export const altura = (planta: string): number => (planta === 'Ático' ? 4 : Number.parseInt(planta, 10) || 0);

let contador = 0;
export const pisoNuevo = (region = 'MD'): Piso => ({
  id: `p${Date.now().toString(36)}-${++contador}`, nombre: '', metros: 80, planta: '', ascensor: 'nose', garaje: false, obraNueva: false,
  precio: 250_000, reforma: 0, comunidad: 0, ibi: 0, seguro: 250, region, ltv: 80, anios: 30, tin: condicionesTipicas('fija').tin,
});

const num = (x: unknown, min: number, max: number, si: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : si);
const texto = (x: unknown, max = 80) => (typeof x === 'string' && x.trim() ? x.slice(0, max) : undefined);
/** Lee un piso guardado sin fiarse de lo que trae. */
export function revisarPiso(x: unknown): Piso {
  const o = (x && typeof x === 'object' ? x : {}) as Partial<Record<keyof Piso, unknown>>;
  const b = pisoNuevo();
  const m = (o.media && typeof o.media === 'object' ? o.media : {}) as Partial<Record<keyof Media, unknown>>;
  const [municipio, barrio, ref, situacion, letra] = [texto(o.municipio, 5), texto(o.barrio, 20), texto(o.ref, 20), texto(o.situacion), texto(o.letra, 1)];
  return {
    id: texto(o.id, 40) ?? b.id, nombre: texto(o.nombre) ?? '',
    ...(municipio && /^\d{5}$/.test(municipio) && { municipio }), ...(barrio && nivelDe(barrio) === 'barrio' && { barrio }), ...(ref && { ref }), ...(situacion && { situacion }),
    ...(typeof o.anio === 'number' && { anio: Math.round(num(o.anio, 1000, 2100, 2000)) }), ...(letra && /^[A-G]$/.test(letra) && { letra }),
    metros: num(o.metros, 10, 5000, b.metros), planta: PLANTAS.find((p) => p === o.planta) ?? '',
    ascensor: o.ascensor === 'si' || o.ascensor === 'no' ? o.ascensor : 'nose', garaje: o.garaje === true, obraNueva: o.obraNueva === true,
    precio: num(o.precio, 1000, 20_000_000, b.precio), reforma: num(o.reforma, 0, 5_000_000, 0),
    comunidad: num(o.comunidad, 0, 10_000, 0), ibi: num(o.ibi, 0, 50_000, 0), seguro: num(o.seguro, 0, 20_000, b.seguro),
    region: REGIONES.some((c) => c.id === o.region) ? o.region as string : b.region,
    ltv: num(o.ltv, 0, 100, b.ltv), anios: Math.round(num(o.anios, 1, 50, b.anios)), tin: num(o.tin, 0, 25, b.tin),
    ...(typeof m.valor === 'number' && m.valor > 0 && texto(m.zona) && texto(m.nombre) && { media: { valor: m.valor, zona: m.zona as string, nombre: m.nombre as string, ...(m.estimada === true && { estimada: true as const }) } }),
  };
}

export interface Cuentas {
  capital: number;
  entrada: number;
  impuestos: number;
  /** Notaría, registro, gestoría y tasación */
  gastos: number;
  /** Todo lo que hace falta tener ahorrado */
  alEmpezar: number;
  /** Euros al mes */
  mes: { hipoteca: number; comunidad: number; ibi: number; seguro: number; total: number };
  porMetro: number;
  porMetroConReforma: number;
}
const TASACION = 350;

export function cuentas(p: Piso): Cuentas {
  const capital = (p.precio * p.ltv) / 100;
  const entrada = p.precio - capital;
  const impuestos = impuestoCompra(comunidad(p.region), p.precio, p.obraNueva);
  const gastos = gastosEscritura(p.precio) + (capital ? TASACION : 0);
  const [hipoteca, ibi, seguro] = [capital ? cuotaFrancesa(capital, p.tin, p.anios * 12) : 0, p.ibi / 12, p.seguro / 12];
  return {
    capital, entrada, impuestos, gastos, alEmpezar: entrada + impuestos + gastos + p.reforma,
    mes: { hipoteca, comunidad: p.comunidad, ibi, seguro, total: hipoteca + p.comunidad + ibi + seguro },
    porMetro: p.precio / p.metros, porMetroConReforma: (p.precio + p.reforma) / p.metros,
  };
}

/** Cuánto más se podría pedir prestado pagando esos euros al mes: 100 € de comunidad pesan como X de hipoteca. */
export const comoHipoteca = (alMes: number, p: Pick<Piso, 'tin' | 'anios'>): number => alMes / cuotaFrancesa(1, p.tin, p.anios * 12);

/** Cuánto se aparta de la media de su zona, en %. */
export const diferencia = (porMetro: number, media: Pick<Media, 'valor'>): number => (porMetro / media.valor - 1) * 100;

/**
 * Precio por m² construido de la zona más pequeña que se pueda. En los barrios solo hay
 * escrituras, que cuentan metros útiles: se mira cuánto más caro es el barrio que su ciudad y se
 * aplica al precio de la ciudad. Lo mismo con los municipios medianos frente a España.
 */
export function mediaZona(a: Almacen, zonas: string[], obraNueva: boolean): Omit<Media, 'nombre'> | undefined {
  const tipos: TipoCompra[] = obraNueva ? ['nueva', 'total'] : ['usada', 'total'];
  const tasado = (z: string) => { for (const compra of tipos) { const d = datoDe(a, z, { operacion: 'compra', medida: 'm2', compra, alquiler: 'piso' }); if (d?.fuente === 'tasacion') return d.valor; } return undefined; };
  for (const [i, zona] of zonas.entries()) {
    const directo = tasado(zona);
    if (directo) return { valor: directo, zona };
    const suyo = escriturasDe(a, zona);
    if (!suyo) continue;
    for (const mayor of zonas.slice(i + 1)) {
      const [base, otro] = [tasado(mayor), escriturasDe(a, mayor)];
      if (base && otro && otro.fecha === suyo.fecha) return { valor: (base * suyo.valor) / otro.valor, zona, estimada: true };
    }
  }
  return undefined;
}
