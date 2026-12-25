// Buscador de «Mercado»: comunidades, provincias, municipios y barrios por su nombre, sin
// tildes ni mayúsculas, y también por el de siempre («La Coruña», «Lérida»…).
import { llano, type Municipio } from './callejero.ts';
import type { Buscador } from './vivienda.ts';
import { COMUNIDADES, PROVINCIAS } from './zonas.ts';

export interface ZonaBuscable { id: string; nombre: string; detalle: string; claves: string[]; orden: number }

/** Nombres de siempre que no son los oficiales */
const TAMBIEN: Readonly<Record<string, string>> = {
  P07: 'Baleares', P15: 'La Coruña', P17: 'Gerona', P20: 'Guipúzcoa', P25: 'Lérida', P32: 'Orense', P48: 'Vizcaya', P28: 'Comunidad de Madrid', P30: 'Región de Murcia',
  C09: 'Catalunya', C10: 'Comunidad Valenciana', C16: 'Euskadi',
  '01059': 'Vitoria', '07026': 'Ibiza', '07032': 'Mahón', '07040': 'Palma de Mallorca', '07015': 'Ciudadela', '08101': 'Hospitalet', '08279': 'Tarrasa', '12135': 'Villarreal',
  '15030': 'La Coruña', '15036': 'El Ferrol', '15078': 'Santiago', '17066': 'Figueras', '17079': 'Gerona', '25120': 'Lérida', '32054': 'Orense', '46017': 'Alcira', '46145': 'Játiva',
  '46244': 'Torrente', '48013': 'Baracaldo',
};
/** «Elx / Elche» se encuentra por cualquiera de los dos */
const claves = (id: string, nombre: string) => [...nombre.split(' / '), ...(TAMBIEN[id] ? [TAMBIEN[id]] : [])].map(llano);

/** Municipio de cada nombre. Con el mismo nombre en dos provincias no se sabe cuál es: null */
export function prepararMunicipios(b: Buscador): Map<string, Municipio | null> {
  const m = new Map<string, Municipio | null>();
  for (const [codigo, nombre] of Object.entries(b.municipios)) for (const c of new Set(claves(codigo, nombre))) m.set(c, m.has(c) ? null : { codigo, nombre });
  return m;
}

export function prepararZonas(b: Buscador): ZonaBuscable[] {
  const z = (id: string, nombre: string, detalle: string, orden: number): ZonaBuscable => ({ id, nombre, detalle, orden, claves: claves(id, nombre) });
  return [
    z('ES', 'España', 'Todo el país', 0),
    ...Object.entries(COMUNIDADES).filter(([, c]) => c.provincias.length > 1).map(([c, x]) => z(`C${c}`, x.nombre, 'Comunidad autónoma', 1)),
    ...Object.entries(b.municipios).map(([c, n]) => z(c, n, `Municipio · ${PROVINCIAS[c.slice(0, 2)]}`, 2)),
    ...Object.entries(PROVINCIAS).map(([c, n]) => z(`P${c}`, n, 'Provincia', 3)),
    ...Object.entries(b.barrios).map(([c, [n, m]]) => z(c, n, `Barrio · ${b.municipios[m]}`, 4)),
  ];
}

/** Las que mejor encajan con lo escrito: iguales, que empiezan así o que lo contienen. */
export function buscarZonas(zonas: ZonaBuscable[], texto: string, cuantas = 6): ZonaBuscable[] {
  const q = llano(texto);
  if (q.length < 2) return [];
  const lejos = (c: string) => (c === q ? 0 : c.startsWith(`${q} `) ? 1 : c.startsWith(q) ? 2 : ` ${c}`.includes(` ${q}`) ? 3 : c.includes(q) && q.length > 3 ? 4 : 9);
  return zonas.map((z) => ({ z, p: Math.min(...z.claves.map(lejos)) })).filter((x) => x.p < 9)
    .sort((a, b) => a.p - b.p || a.z.orden - b.z.orden || a.z.nombre.length - b.z.nombre.length || a.z.nombre.localeCompare(b.z.nombre)).slice(0, cuantas).map((x) => x.z);
}
