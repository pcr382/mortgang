// Qué ayudas pueden encajar con cuatro datos de quien compra, y cuánto baja el impuesto.
import { AYUDAS, PRECIO_MAXIMO, type AyudasZona, type Grupo, type Programa, type Rebaja, type Regla, type Tipo } from '../datos/ayudas.ts';
import { euros } from './formato.ts';
import { ajdDe, impuestoCompra, porTramos, type Comunidad } from './impuestos.ts';

export interface Perfil {
  /** Edad de la persona mayor de las que compran */
  edad: number;
  precio: number;
  nueva: boolean;
  primera: boolean;
  grupos: readonly Grupo[];
}

const PARA: Record<Grupo, string> = {
  hijos: 'familias con hijos menores', numerosa: 'familias numerosas', monoparental: 'familias monoparentales',
  discapacidad: 'personas con discapacidad', pueblo: 'casas en pueblos pequeños', protegida: 'vivienda protegida',
};
/** «familias numerosas, monoparentales o personas con discapacidad» */
const lista = (g: readonly Grupo[]) => {
  const t = g.map((x, i) => (i && PARA[g[i - 1]].startsWith('familias') ? PARA[x].replace(/^familias /, '') : PARA[x]));
  return t.length > 1 ? `${t.slice(0, -1).join(', ')} o ${t.at(-1)}` : t[0];
};

/** Por qué no encaja una ayuda. Si no hay motivos, puede encajar. */
export function motivos(r: Regla, p: Perfil, zona: string): string[] {
  const m: string[] = [];
  const tiene = (g: readonly Grupo[] = []) => g.some((x) => p.grupos.includes(x));
  if (r.edad !== undefined && p.edad > r.edad && !tiene(r.o)) m.push(`es hasta los ${r.edad} años`);
  if (r.es && !tiene(r.es)) m.push(`es para ${lista(r.es)}`);
  const tope = r.precio === 'tabla' ? PRECIO_MAXIMO[zona] : r.precio;
  if (tope !== undefined && p.precio > tope) m.push(`la casa no puede costar más de ${euros(tope)}`);
  if (r.primera && !p.primera) m.push('tiene que ser tu primera casa');
  return m;
}

/** Para qué sirve haber marcado una casilla en esa comunidad: así ninguna se queda sin respuesta. */
export function sirvePara(g: Grupo, p: Perfil, zona: string, programas: readonly Programa[]) {
  const cuenta = (r?: Regla) => !!r && [...(r.es ?? []), ...(r.o ?? [])].includes(g);
  const encaja = (r?: Regla) => cuenta(r) && !motivos(r!, p, zona).length;
  const { rebajas, renta } = AYUDAS[zona];
  const deTipo = rebajas.filter((r) => (p.nueva ? r.nueva : r.usada) !== undefined);
  return {
    programas: programas.filter((x) => encaja(x.regla)).map((x) => x.nombre),
    impuestos: deTipo.some((r) => encaja(r.regla)),
    renta: renta.some((r) => encaja(r.regla)),
    /** Hay alguna ayuda que depende de esto, aunque ahora no encaje */
    alguna: [...programas, ...deTipo, ...renta].some((x) => cuenta(x.regla)),
  };
}

/** Impuesto de la compra con una rebaja, en euros. En vivienda nueva incluye el IVA, que no baja. */
export function impuestoRebajado(c: Comunidad, tipo: Tipo, precio: number, nueva: boolean): number {
  const base = nueva ? (precio * c.indirecto.tipo) / 100 : 0;
  if (typeof tipo === 'number') return base + (precio * tipo) / 100;
  if ('tramos' in tipo) return base + porTramos(tipo.tramos, precio, tipo.unico);
  const general = nueva ? (precio * ajdDe(c, precio)) / 100 : impuestoCompra(c, precio, false);
  return base + general * (1 - tipo.menos / 100);
}

/** La rebaja con la que menos se paga, entre las que pueden encajar. */
export function mejorRebaja(c: Comunidad, a: AyudasZona, p: Perfil): { rebaja: Rebaja; impuesto: number } | undefined {
  let mejor: { rebaja: Rebaja; impuesto: number } | undefined;
  for (const rebaja of a.rebajas) {
    const tipo = p.nueva ? rebaja.nueva : rebaja.usada;
    if (tipo === undefined || motivos(rebaja.regla, p, c.id).length) continue;
    const impuesto = impuestoRebajado(c, tipo, p.precio, p.nueva);
    if (!mejor || impuesto < mejor.impuesto) mejor = { rebaja, impuesto };
  }
  return mejor && mejor.impuesto < impuestoCompra(c, p.precio, p.nueva) ? mejor : undefined;
}

/** Cómo está una convocatoria hoy. Muchas no dan la fecha final, solo «veinte días desde que se publique»:
    pasado un tiempo prudencial desde que salió, se cuentan como cerradas. */
export function estadoPlazo(x: { publicada: string; desde?: string; hasta?: string; plazo?: string }, hoy: string): 'abierta' | 'pronto' | 'cerrada' | 'sin-fecha' {
  if (x.hasta && x.hasta < hoy) return 'cerrada';
  if (x.desde && x.desde > hoy) return 'pronto';
  if (x.hasta) return 'abierta';
  const margen = /d[ií]as/i.test(x.plazo ?? '') ? 75 : /\b(un|1) año|12 meses|doce meses/i.test(x.plazo ?? '') ? 400 : 180;
  return Date.parse(hoy) - Date.parse(x.publicada) > margen * 86_400_000 ? 'cerrada' : 'sin-fecha';
}
