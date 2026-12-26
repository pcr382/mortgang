// Cómo son las viviendas de cada ciudad (más de 50.000 habitantes y capitales): ascensor y garaje
// (encuesta del INE de 2021) y año de los edificios (Censo de 2021). No cambian hasta el próximo
// censo, así que se prepara a mano: node scripts/ciudades.mjs
import { writeFileSync } from 'node:fs';
import { filasCsv } from './lib/energia.mjs';
import { normalizar, ponerArticulo } from './lib/nombres.mjs';

const INE = 'https://www.ine.es/jaxi/files/tpx/es/csv_bdsc/';
async function tabla(id) {
  const r = await fetch(`${INE}${id}.csv`, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`INE: HTTP ${r.status} en la tabla ${id}`);
  return [...filasCsv(await r.text())];
}
const num = (t) => Number(t.replaceAll('.', '').replace(',', '.'));

const [equipo, edades] = await Promise.all([tabla(56929), tabla(59527)]);
const ciudades = {};
const codigos = new Map();
// Límites de los grupos: hasta 1960, 1961-1980, 1981-2000 y desde 2001
const GRUPOS = [[/Antes de 1900|a 1920|a 1940|a 1950|a 1960/, 0], [/a 1970|a 1980/, 1], [/a 1990|a 2000/, 2], [/a 2010|a 2020/, 3]];
for (const [municipio, tipo, anio, total] of edades) {
  const m = /^(\d{5}) (.+)$/.exec(municipio);
  if (!m || tipo !== 'Total') continue;
  codigos.set(normalizar(m[2]), m[1]);
  const c = ciudades[m[1]] ??= { edad: [0, 0, 0, 0] };
  const g = GRUPOS.find(([r]) => r.test(anio));
  if (g) c.edad[g[1]] += num(total);
}
let encontradas = 0;
for (const [municipio, nivel, dato, total] of equipo) {
  const campo = { 'Ascensor (%)': 'ascensor', 'Garaje (%)': 'garaje' }[dato];
  if (nivel !== 'Total' || !campo) continue;
  const codigo = codigos.get(normalizar(ponerArticulo(municipio)));
  if (!codigo) throw new Error(`No sé qué municipio es ${municipio}`);
  if (/\d/.test(total)) { ciudades[codigo][campo] = num(total); encontradas++; }
}
for (const [c, x] of Object.entries(ciudades)) {
  const suma = x.edad.reduce((a, b) => a + b, 0);
  if (!suma) throw new Error(`Sin viviendas en ${c}`);
  x.edad = x.edad.map((n) => Math.round((n / suma) * 100));
}
if (Object.keys(ciudades).length < 140 || encontradas < 300) throw new Error('Faltan ciudades');
writeFileSync(new URL('../public/vivienda/ciudades.json', import.meta.url), `${JSON.stringify({ anio: 2021, ciudades })}\n`);
console.log(Object.keys(ciudades).length, 'ciudades;', encontradas, 'datos; Madrid', JSON.stringify(ciudades['28079']));
