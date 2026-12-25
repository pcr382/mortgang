// Carga los ficheros de «Mercado» (public/vivienda) cuando hacen falta: son 17 MB en total,
// y cada persona solo necesita los de su provincia.
import { descifrar, type Mapa, type MapaCompacto } from '../lib/mapa.ts';
import type { Almacen, Buscador, CompraProvincia, Espana, FilaAlquiler, Resumen } from '../lib/vivienda.ts';

const pedidos = new Map<string, Promise<unknown>>();

/** Pide un fichero una sola vez; si falla, la próxima vez lo vuelve a intentar. */
function pedir<T>(fichero: string, preparar: (x: never) => unknown = (x) => x): Promise<T> {
  let p = pedidos.get(fichero);
  if (!p) {
    p = fetch(`/vivienda/${fichero}.json`).then(async (r) => {
      // Un fichero que no existe puede devolver la página de inicio
      if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(`No se ha podido cargar ${fichero}`);
      return preparar(await r.json() as never);
    });
    p.catch(() => pedidos.delete(fichero));
    pedidos.set(fichero, p);
  }
  return p as Promise<T>;
}

const mapa = (f: string) => pedir<Mapa>(`mapa/${f}`, (x: MapaCompacto) => descifrar(x));
type Zonas = { zonas: Record<string, FilaAlquiler> };

export type Base = Pick<Almacen, 'resumen' | 'espana' | 'alquileres' | 'buscador'> & { mapa: Mapa };
export async function cargarBase(): Promise<Base> {
  const [resumen, espana, alquileres, buscador, m] = await Promise.all([
    pedir<Resumen>('resumen'), pedir<Espana>('compra/ES'), pedir<Almacen['alquileres']>('alquiler/resumen'), pedir<Buscador>('buscador'), mapa('espana'),
  ]);
  return { resumen, espana, alquileres, buscador, mapa: m };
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
