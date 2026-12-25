// Reconoce a qué comunidad o provincia se refiere cada fila de las tablas del Ministerio,
// que escribe los nombres de varias maneras («Asturias (Principado de )», «Araba/Alava»…).
import { PROVINCIAS } from '../../src/lib/zonas.ts';

const llano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();

// Las comunidades con una sola provincia se guardan como provincia
const PALABRAS = [
  ['ES', 'total nacional'], ['C01', 'andalucia'], ['C02', 'aragon'], ['C05', 'canarias'], ['C07', 'castilla y leon'], ['C08', 'castilla la mancha'],
  ['C09', 'cataluna'], ['C10', 'comunitat valenciana'], ['C10', 'comunidad valenciana'], ['C11', 'extremadura'], ['C12', 'galicia'], ['C16', 'pais vasco'],
  ['P01', 'araba'], ['P07', 'balears'], ['P15', 'coruna'], ['P26', 'rioja'], ['P35', 'palmas'], ['', 'ceuta y melilla'],
  ...Object.entries(PROVINCIAS).map(([c, n]) => [`P${c}`, llano(n)]),
];

/** «C01», «P04», «ES»… o undefined si no es una zona. */
export function zonaMinisterio(nombre) {
  const n = ` ${llano(nombre)} `;
  return PALABRAS.find(([, p]) => n.includes(` ${p} `))?.[0] || undefined;
}
