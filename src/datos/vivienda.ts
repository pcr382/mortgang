// Carga los ficheros de «Mercado» (public/vivienda) cuando hacen falta: son 17 MB en total,
// y cada persona solo necesita los de su provincia.
import { pedirFichero } from '../carga.ts';
import { energiaDe, type Energia, type FicheroEnergia } from '../lib/energia.ts';
import { descifrar, type Mapa, type MapaCompacto } from '../lib/mapa.ts';
import type { Almacen, Buscador, CompraProvincia, Espana, FilaAlquiler, Nuevos, Resumen } from '../lib/vivienda.ts';

const pedir = <T>(fichero: string, preparar?: (x: never) => unknown) => pedirFichero<T>(`vivienda/${fichero}`, preparar);
const mapa = (f: string) => pedir<Mapa>(`mapa/${f}`, (x: MapaCompacto) => descifrar(x));
type Zonas = { zonas: Record<string, FilaAlquiler> };

export type Base = Pick<Almacen, 'resumen' | 'espana' | 'alquileres' | 'buscador'> & { nuevos: Nuevos; mapa: Mapa };
export async function cargarBase(): Promise<Base> {
  const [resumen, espana, alquileres, nuevos, buscador, m] = await Promise.all([
    pedir<Resumen>('resumen'), pedir<Espana>('compra/ES'), pedir<Almacen['alquileres']>('alquiler/resumen'), pedir<Nuevos>('alquiler/nuevos'), pedir<Buscador>('buscador'), mapa('espana'),
  ]);
  return { resumen, espana, alquileres, nuevos, buscador, mapa: m };
}

export interface DatosProvincia { compra: CompraProvincia; alquilerMunicipios: Record<string, FilaAlquiler>; mapa: Mapa }
export async function cargarProvincia(p: string): Promise<DatosProvincia> {
  const [compra, alquiler, m] = await Promise.all([pedir<CompraProvincia>(`compra/${p}`), pedir<Zonas>(`alquiler/${p}`), mapa(p)]);
  return { compra, alquilerMunicipios: alquiler.zonas, mapa: m };
}

export interface DatosCalles { alquilerSecciones: Record<string, FilaAlquiler>; mapa: Mapa }
/** Distritos y secciones censales de una provincia */
export async function cargarCalles(p: string): Promise<DatosCalles> {
  const [alquiler, m] = await Promise.all([pedir<Zonas>(`alquiler/${p}-s`), mapa(`${p}-s`)]);
  return { alquilerSecciones: alquiler.zonas, mapa: m };
}

export const cargarBarrios = (p: string): Promise<Mapa> => mapa(`${p}-b`);

/** Cómo son las viviendas de una ciudad, en %: con ascensor, con garaje y según el año del edificio (hasta 1960, 1980, 2000 y después) */
export interface Ciudad { ascensor?: number; garaje?: number; edad: [number, number, number, number] }
export const cargarCiudades = () => pedir<{ anio: number; ciudades: Record<string, Ciudad> }>('ciudades');

/** Euros al año que pagan de media los dueños de viviendas alquiladas, por comunidad autónoma */
export interface GastosMedios { comunidad: number; tributos: number; seguros: number }
export const cargarGastos = () => pedir<{ anio: number; zonas: Record<string, GastosMedios> }>('gastos');

/** Certificado energético de una vivienda. Solo hay de la Comunidad de Madrid. */
export async function cargarEnergia(ref: string): Promise<Energia | undefined> {
  return /^\d{3}/.test(ref) ? energiaDe(await pedir<FicheroEnergia>(`energia/${ref.slice(0, 3)}`), ref) : undefined;
}
