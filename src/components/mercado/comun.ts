// Lo que comparten las piezas de «Mercado»: formatos, textos y carga de datos
import { useCallback, useEffect, useState } from 'react';
import { crearFormato } from '../../lib/formato.ts';
import type { Punto } from '../../lib/mapa.ts';
import type { Lugar } from '../../lib/callejero.ts';
import type { Fuente, TipoCompra, Vista } from '../../lib/vivienda.ts';

export interface Calle { lugar: Lugar; lineas: Punto[][]; tramos: { id: string; metros: number }[] }
/** Un punto concreto del mapa: el portal que se ha buscado o el más cercano a la zona elegida */
export interface Sitio { zona: string; nombre: string; punto?: Punto; refCatastral?: string; /** Solo si se ha buscado ese portal */ lugar?: Lugar }

const f0 = crearFormato({ maximumFractionDigits: 0 });
const f1 = crearFormato({ maximumFractionDigits: 1, minimumFractionDigits: 1 });
const f2 = crearFormato({ maximumFractionDigits: 2, minimumFractionDigits: 2 });

/** Cifra suelta: «1.372 €» o «5,26 €» */
export function importe(x: number, v: Pick<Vista, 'operacion' | 'medida'>): string {
  return `${(v.operacion === 'alquiler' && v.medida === 'm2' ? f2 : f0).format(x)}\u00a0€`;
}
export const unidad = (v: Pick<Vista, 'operacion' | 'medida'>) => (v.medida === 'm2' ? (v.operacion === 'compra' ? 'por m²' : 'por m² al mes') : v.operacion === 'compra' ? 'por vivienda' : 'al mes');
export const conUnidad = (x: number, v: Pick<Vista, 'operacion' | 'medida'>) => `${importe(x, v)} ${unidad(v)}`;
export const cuantos = (x: number) => f0.format(x);
/** «+4,2 %» */
export const cambioPct = (x: number) => `${x > 0 ? '+' : ''}${f1.format(x)}\u00a0%`;

export const NOMBRES_COMPRA: Record<TipoCompra, string> = { total: 'Todas', nueva: 'Obra nueva', usada: 'Segunda mano', protegida: 'Protegida' };

/** Qué es cada cifra, en pocas palabras */
export const QUE_ES: Record<Fuente, string> = {
  tasacion: 'Valor de tasación por m² construido',
  ventas: 'Precio medio de las viviendas vendidas',
  escrituras: 'Precio en las escrituras de vivienda libre',
  alquiler: 'Alquileres en vigor declarados a Hacienda',
  alquilerIne: 'Alquileres declarados a Hacienda, pisos y casas',
};

export interface Carga<T> { datos?: T; error: boolean; reintentar: () => void }
/** Carga algo cuando cambia la clave. Sin clave no carga nada. */
export function useCarga<T>(clave: string | undefined, cargar: () => Promise<T>): Carga<T> {
  const [estado, setEstado] = useState<{ clave: string; datos?: T; error?: boolean }>();
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    if (!clave) return undefined;
    let vigente = true;
    cargar().then((datos) => { if (vigente) setEstado({ clave, datos }); }, () => { if (vigente) setEstado({ clave, error: true }); });
    return () => { vigente = false; };
  // «cargar» depende solo de la clave
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, intento]);
  const reintentar = useCallback(() => { setEstado(undefined); setIntento((n) => n + 1); }, []);
  const mio = estado?.clave === clave ? estado : undefined;
  return { datos: mio?.datos, error: !!mio?.error, reintentar };
}
