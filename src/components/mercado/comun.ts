// Lo que comparten las piezas de «Mercado»: formatos, textos y carga de datos
import { crearFormato } from '../../lib/formato.ts';
import type { Punto } from '../../lib/mapa.ts';
import type { Lugar } from '../../lib/callejero.ts';
import type { Dato, Fuente, FuenteNuevos, TipoCompra, Vista } from '../../lib/vivienda.ts';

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
  nuevo: 'Contratos nuevos',
  estimado: 'Estimación de un contrato nuevo',
};

/** Quién publica los contratos nuevos de cada comunidad */
export const PUBLICAN: Record<FuenteNuevos, { quien: string; donde: string; url: string }> = {
  gva: { quien: 'la Generalitat Valenciana', donde: 'Comunitat Valenciana', url: 'https://dadesobertes.gva.es/dataset/viv-reg-fia-2026' },
  cataluna: { quien: 'la Generalitat de Catalunya', donde: 'Cataluña', url: 'https://analisi.transparenciacatalunya.cat/d/qww9-bvhh' },
  aragon: { quien: 'el Gobierno de Aragón', donde: 'Aragón', url: 'https://datos.gob.es/es/catalogo/a02002834-fianzas-de-alquileres-de-vivienda-depositadas-en-el-gobierno-de-aragon' },
  baleares: { quien: 'el Govern de les Illes Balears', donde: 'Illes Balears', url: 'https://www.caib.es/sites/ohib/es/od02_dades_de_lloguer_fiances_ibavi/' },
  euskadi: { quien: 'el Gobierno Vasco', donde: 'País Vasco', url: 'https://www.euskadi.eus/contenidos/documentacion/122417_informe_emal_2026t1/es_def/Informe-EMAL-trimestral.pdf' },
  navarra: { quien: 'el Observatorio de Vivienda de Navarra', donde: 'Navarra, según elDiario.es', url: 'https://www.eldiario.es/1_cd3116' },
};
/** «en 2026» o «de enero a junio de 2026» */
export const cuando = (periodo: string) => (/^\d/.test(periodo) ? `en ${periodo}` : `de ${periodo}`);
/** Las estimaciones llevan un asterisco en las tablas */
export const esEstimacion = (d?: Dato) => d?.fuente === 'estimado';

export { useCarga, type Carga } from '../../carga.ts';
