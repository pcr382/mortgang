// Lo que se comprueba solo dos veces al día. Va en ficheros aparte para que el programa no
// cambie (ni haya que descargarlo otra vez) cada mañana.
import { pedirFichero } from '../carga.ts';

/** Fuentes que se miran solas, en el orden en que se enseñan */
export const FUENTES = [
  { clave: 'bce', nombre: 'Banco Central Europeo', que: 'Euríbor, tipo oficial y depósitos', cada: 'Cada mes', url: 'https://data.ecb.europa.eu/' },
  { clave: 'ine', nombre: 'INE', que: 'Hipotecas firmadas y precio de la vivienda', cada: 'Cada mes', url: 'https://www.ine.es/' },
  { clave: 'bde', nombre: 'Banco de España', que: 'Lo que declara cada banco', cada: 'Cada trimestre', url: 'https://clientebancario.bde.es/' },
  { clave: 'compra', nombre: 'Ministerio de Vivienda e INE', que: 'Precios de compra por zonas', cada: 'Cada trimestre', url: 'https://www.mivau.gob.es/' },
  { clave: 'alquiler', nombre: 'SERPAVI', que: 'Alquileres por zonas', cada: 'Cada año', url: 'https://serpavi.mivau.gob.es/' },
  { clave: 'nuevos', nombre: 'Comunidades autónomas e INE', que: 'Contratos nuevos de alquiler', cada: 'Cada mes', url: 'https://dadesobertes.gva.es/dataset/viv-reg-fia-2026' },
  { clave: 'gastos', nombre: 'Agencia Tributaria', que: 'Gastos de comunidad', cada: 'Cada año', url: 'https://sede.agenciatributaria.gob.es/' },
  { clave: 'energia', nombre: 'Comunidad de Madrid', que: 'Certificados energéticos', cada: 'Sin fecha fija', url: 'https://datos.comunidad.madrid/' },
  { clave: 'bdns', nombre: 'Base Nacional de Subvenciones', que: 'Convocatorias de ayudas para comprar', cada: 'Cuando se publican', url: 'https://www.infosubvenciones.es/' },
  { clave: 'boe', nombre: 'BOE', que: 'Cambios en las leyes de impuestos', cada: 'Cuando se publican', url: 'https://www.boe.es/' },
] as const;
type Clave = (typeof FUENTES)[number]['clave'];

export interface EstadoFuentes {
  /** Última vez que se miraron todas */
  mirado: string;
  /** «mirada»: última vez que respondió. «cambio»: última vez que trajo algo nuevo. */
  fuentes: Partial<Record<Clave, { mirada?: string; cambio?: string; fallo?: true }>>;
}
export const cargarEstadoFuentes = () => pedirFichero<EstadoFuentes>('estado');

export interface Convocatoria {
  id: string;
  titulo: string;
  quien: string;
  nivel: 'local' | 'autonomica' | 'estatal';
  /** Comunidades a las que afecta; sin ellas, toda España */
  zonas?: string[];
  publicada: string;
  desde?: string;
  hasta?: string;
  /** El plazo tal como lo escribe quien convoca, si no da una fecha */
  plazo?: string;
  dinero?: number;
}
export const cargarConvocatorias = () => pedirFichero<{ actualizado: string; convocatorias: Convocatoria[] }>('ayudas/convocatorias');

/** Fecha de la última reforma de la ley de impuestos de cada comunidad («ES»: Plan Estatal de Vivienda) */
export const cargarNormas = () => pedirFichero<Record<string, { id: string; ley?: string; cambio: string }>>('ayudas/normas');

/** Días entre dos fechas «2026-12-30» */
export const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
/** La fecha de hoy en el dispositivo, como «2026-12-30» */
export function hoyLocal(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
