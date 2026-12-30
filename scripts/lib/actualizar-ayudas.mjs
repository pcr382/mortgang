// Renueva lo que cambia solo en «Ayudas»: las convocatorias publicadas en la Base de Datos
// Nacional de Subvenciones y la fecha de la última reforma de cada ley.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { convocatoriasVivienda } from './bdns.mjs';
import { normasBoe } from './boe.mjs';
import { validarConvocatorias, validarNormas } from './validar.mjs';

const CARPETA = new URL('../../public/ayudas/', import.meta.url);
const leer = (f) => { try { return JSON.parse(readFileSync(new URL(f, CARPETA), 'utf8')); } catch { return undefined; } };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const hoy = () => new Date().toISOString().slice(0, 10);

function guardar(f, datos) {
  mkdirSync(CARPETA, { recursive: true });
  writeFileSync(new URL(f, CARPETA), `${JSON.stringify(datos, null, 1)}\n`);
}

export async function actualizarConvocatorias() {
  const previo = leer('convocatorias.json');
  const lista = await convocatoriasVivienda();
  validarConvocatorias(lista, previo?.convocatorias);
  if (igual(lista, previo?.convocatorias)) return 'sin cambios';
  guardar('convocatorias.json', { actualizado: hoy(), convocatorias: lista });
  const antes = new Set(previo?.convocatorias.map((c) => c.id));
  return `actualizado (${lista.length} convocatorias, ${lista.filter((c) => !antes.has(c.id)).length} nuevas)`;
}

export async function actualizarNormas() {
  const previas = leer('normas.json');
  const normas = await normasBoe();
  validarNormas(normas, previas);
  if (igual(normas, previas)) return 'sin cambios';
  guardar('normas.json', normas);
  return `actualizado (${Object.entries(normas).filter(([c, n]) => previas?.[c]?.cambio !== n.cambio).map(([c]) => c).join(', ')})`;
}
