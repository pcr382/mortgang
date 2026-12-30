// Impuestos y gastos al comprar una vivienda, por comunidad autónoma.
// Revisado a mano (ver REVISION_LEGAL). Son los tipos generales para vivienda; las rebajas
// dependen de requisitos (edad, renta, precio) y van explicadas aparte.

export interface Comunidad {
  id: string;
  nombre: string;
  /** Vivienda usada. Tramos [hasta qué precio, %]. */
  itp: readonly (readonly [number, number])[];
  /** El % del tramo se aplica a todo el precio, no solo a la parte del tramo. */
  tipoUnico?: true;
  /** Vivienda nueva: impuesto indirecto y actos jurídicos documentados. */
  indirecto: { nombre: 'IVA' | 'IGIC' | 'IPSI'; tipo: number };
  ajd: number;
  /** Cuando la casa nueva pasa de ese precio, este otro AJD: [precio, %]. */
  ajdAlto?: readonly [number, number];
  rebajas: string;
  /** Algún dato de vivienda nueva es orientativo. */
  aproximado?: true;
}

const SIN = Infinity;
const IVA = { nombre: 'IVA', tipo: 10 } as const;

export const COMUNIDADES: readonly Comunidad[] = [
  { id: 'AN', nombre: 'Andalucía', itp: [[SIN, 6.75]], indirecto: IVA, ajd: 1.2, rebajas: '6 % en vivienda habitual de hasta 200.000 €; 3,5 % para menores de 35 años hasta ese precio, y para familias numerosas o con discapacidad hasta 300.000 €.' },
  { id: 'AR', nombre: 'Aragón', itp: [[400_000, 8], [450_000, 8.5], [500_000, 9], [750_000, 9.5], [SIN, 10]], indirecto: IVA, ajd: 1.5, rebajas: 'La mitad para familias numerosas, con límite de renta. En vivienda nueva, el AJD baja a la mitad para menores de 36 años que compran su primera casa por hasta 225.000 €.' },
  { id: 'AS', nombre: 'Asturias', itp: [[300_000, 8], [500_000, 9], [SIN, 10]], tipoUnico: true, indirecto: IVA, ajd: 1.2, rebajas: 'Nada por los primeros 150.000 € si es tu primera casa y cuesta hasta 300.000 €. Hasta los 35 años y para familias numerosas o monoparentales, 4 % o 6 % según el precio.' },
  { id: 'IB', nombre: 'Baleares', itp: [[400_000, 8], [600_000, 9], [1_000_000, 10], [2_000_000, 12], [SIN, 13]], indirecto: IVA, ajd: 1.5, rebajas: '4 % en tu única vivienda y 2 % para menores de 36 años, con un precio máximo según la isla; los menores de 30 pueden no pagar nada si cumplen los requisitos.' },
  { id: 'CN', nombre: 'Canarias', itp: [[SIN, 6.5]], indirecto: { nombre: 'IGIC', tipo: 7 }, ajd: 0.75, aproximado: true, rebajas: '5 % en tu única vivienda de hasta 200.000 €, y 1 % para familias numerosas o monoparentales y personas con discapacidad, con límite de renta. En vivienda nueva se paga IGIC en lugar de IVA y puede haber tipos menores.' },
  { id: 'CB', nombre: 'Cantabria', itp: [[SIN, 9]], indirecto: IVA, ajd: 1.5, rebajas: '7 % en vivienda habitual por los primeros 300.000 €; 4 % para menores de 40 años y familias numerosas o monoparentales.' },
  { id: 'CM', nombre: 'Castilla-La Mancha', itp: [[SIN, 9]], indirecto: IVA, ajd: 1.5, rebajas: '6 % en la primera vivienda habitual de hasta 240.000 €; 3 % para menores de 36 años.' },
  { id: 'CL', nombre: 'Castilla y León', itp: [[250_000, 8], [SIN, 10]], indirecto: IVA, ajd: 1.5, rebajas: '3,75 % para menores de 36 años, familias numerosas y personas con discapacidad; casi nada en pueblos, a cualquier edad, si cuesta hasta 200.000 €.' },
  { id: 'CT', nombre: 'Cataluña', itp: [[600_000, 10], [900_000, 11], [1_500_000, 12], [SIN, 13]], indirecto: IVA, ajd: 1.5, rebajas: '5 % hasta los 35 años y para familias numerosas o monoparentales, con renta de hasta 36.000 €.' },
  { id: 'EX', nombre: 'Extremadura', itp: [[360_000, 8], [600_000, 10], [SIN, 11]], indirecto: IVA, ajd: 1.5, rebajas: '7 % en vivienda habitual de hasta 200.000 € y 4 % para menores de 36 años, con límite de renta. Hay una rebaja al 3,5 % aprobada para 2027.' },
  { id: 'GA', nombre: 'Galicia', itp: [[SIN, 8]], indirecto: IVA, ajd: 1.2, ajdAlto: [350_000, 1.5], rebajas: '7 % en vivienda habitual y 3 % para menores de 36 años, familias numerosas y monoparentales, con límite de patrimonio.' },
  { id: 'MD', nombre: 'Madrid', itp: [[SIN, 6]], indirecto: IVA, ajd: 0.75, rebajas: '4 % para menores de 40 años en vivienda habitual de hasta 450.000 €, y para familias numerosas. Para los demás, el 10 % menos si cuesta hasta 250.000 €.' },
  { id: 'MC', nombre: 'Murcia', itp: [[SIN, 7.75]], indirecto: IVA, ajd: 1.5, rebajas: '3 % hasta los 40 años en la primera casa, familias numerosas y personas con discapacidad, con límite de renta.' },
  { id: 'NC', nombre: 'Navarra', itp: [[SIN, 6]], indirecto: IVA, ajd: 0.5, rebajas: '3 % en tu única vivienda de hasta 250.000 € (350.000 € en zonas tensionadas), y 2 % en pueblos en riesgo de despoblación.' },
  { id: 'PV', nombre: 'País Vasco', itp: [[SIN, 4]], indirecto: IVA, ajd: 0.5, aproximado: true, rebajas: '2,5 % en vivienda habitual de hasta 120 m². Cada diputación tiene sus reglas.' },
  { id: 'RI', nombre: 'La Rioja', itp: [[SIN, 7]], indirecto: IVA, ajd: 1, rebajas: '4 % para menores de 40 años que compran su primera vivienda.' },
  { id: 'VC', nombre: 'Comunitat Valenciana', itp: [[1_000_000, 9], [SIN, 11]], tipoUnico: true, indirecto: IVA, ajd: 1.4, rebajas: '6 % para menores de 35 años hasta 180.000 €, y 8 % por encima. En vivienda nueva habitual, el AJD puede bajar al 0,1 %.' },
  { id: 'CE', nombre: 'Ceuta', itp: [[SIN, 3]], indirecto: { nombre: 'IPSI', tipo: 4 }, ajd: 0.5, aproximado: true, rebajas: 'El 3 % ya incluye la bonificación del 50 %. En vivienda nueva se paga IPSI, no IVA.' },
  { id: 'ML', nombre: 'Melilla', itp: [[SIN, 3]], indirecto: { nombre: 'IPSI', tipo: 4 }, ajd: 0.5, aproximado: true, rebajas: 'El 3 % ya incluye la bonificación del 50 %. En vivienda nueva se paga IPSI, no IVA.' },
];

export const comunidad = (id: string): Comunidad => COMUNIDADES.find((c) => c.id === id) ?? COMUNIDADES[11];

/** Impuestos de la compra en euros, con el tipo general de la comunidad. */
export function impuestoCompra(c: Comunidad, precio: number, obraNueva: boolean): number {
  if (obraNueva) return (precio * (c.indirecto.tipo + ajdDe(c, precio))) / 100;
  return porTramos(c.itp, precio, c.tipoUnico);
}

/** Actos jurídicos documentados de una casa nueva, en %. */
export const ajdDe = (c: Comunidad, precio: number): number => (c.ajdAlto && precio > c.ajdAlto[0] ? c.ajdAlto[1] : c.ajd);

/** Aplica una tabla de tramos [hasta qué precio, %]: cada tramo con su tipo, o un solo tipo para todo. */
export function porTramos(tramos: Comunidad['itp'], precio: number, unico?: boolean): number {
  if (unico) return (precio * (tramos.find(([hasta]) => precio <= hasta) ?? tramos[tramos.length - 1])[1]) / 100;
  let desde = 0;
  let total = 0;
  for (const [hasta, tipo] of tramos) {
    if (precio <= desde) break;
    total += ((Math.min(precio, hasta) - desde) * tipo) / 100;
    desde = hasta;
  }
  return total;
}

/** Estimación de notaría, registro y gestoría de la compraventa (los paga quien compra). */
export const gastosEscritura = (precio: number): number => Math.round((1200 + precio * 0.0025) / 50) * 50;
