// Actualiza los datos oficiales de la web: npm run datos
//
// Cada fuente va por separado. Si una falla o devuelve algo raro, se conserva el dato
// anterior y se avisa; la web nunca se queda sin datos ni publica disparates.
import { readFileSync, writeFileSync } from 'node:fs';
import { actualizarConvocatorias, actualizarNormas } from './lib/actualizar-ayudas.mjs';
import { actualizarAlquiler, actualizarCompra, actualizarEnergia, actualizarGastos, actualizarNuevos } from './lib/actualizar-vivienda.mjs';
import { datosBce } from './lib/bce.mjs';
import { hipotecasPorEntidad } from './lib/bde.mjs';
import { datosIne } from './lib/ine.mjs';
import { validarBce, validarEntidades, validarIne } from './lib/validar.mjs';

const FUENTES = [
  { fichero: 'mercado', clave: 'bce', nombre: 'Banco Central Europeo', obtener: datosBce, validar: validarBce },
  { fichero: 'regiones', clave: 'ine', nombre: 'INE', obtener: datosIne, validar: validarIne },
  { fichero: 'entidades', clave: 'bde', nombre: 'Banco de España', obtener: hipotecasPorEntidad, validar: validarEntidades },
];

const ruta = (f) => new URL(`../src/datos/${f}.json`, import.meta.url);

function anterior(f) {
  try { return JSON.parse(readFileSync(ruta(f), 'utf8')); } catch { return undefined; }
}

const esperar = (ms) => new Promise((r) => { setTimeout(r, ms); });

async function conReintento(obtener) {
  try { return await obtener(); } catch {
    await esperar(5000);
    return obtener();
  }
}

async function actualizar({ fichero, clave, nombre, obtener, validar }) {
  const previo = anterior(fichero);
  try {
    const nuevo = await conReintento(obtener);
    validar(nuevo, previo);
    const { actualizado, ...datosPrevios } = previo ?? {};
    if (JSON.stringify(datosPrevios) === JSON.stringify(nuevo)) return { clave, nombre, estado: `sin cambios desde ${actualizado}`, ultimo: actualizado };
    const hoy = new Date().toISOString().slice(0, 10);
    writeFileSync(ruta(fichero), `${JSON.stringify({ ...nuevo, actualizado: hoy }, null, 1)}\n`);
    return { clave, nombre, estado: 'actualizado', cambio: true };
  } catch (e) {
    return { clave, nombre, estado: `ERROR, se conserva lo anterior: ${e.message}`, error: true };
  }
}

/** Las fuentes que se guardan en public/: los datos de «Mercado», en muchos ficheros, y los de «Ayudas» */
async function suelta(clave, nombre, renovar) {
  try {
    const estado = await conReintento(renovar);
    return { clave, nombre, estado, cambio: !estado.startsWith('sin cambios') };
  } catch (e) {
    return { clave, nombre, estado: `ERROR, se conserva lo anterior: ${e.message}`, error: true };
  }
}

const resultados = await Promise.all([
  ...FUENTES.map(actualizar),
  suelta('compra', 'Ministerio de Vivienda e INE (compra de vivienda)', actualizarCompra),
  suelta('alquiler', 'SERPAVI (alquileres)', actualizarAlquiler),
  suelta('gastos', 'Agencia Tributaria (gastos de comunidad)', actualizarGastos),
  suelta('bdns', 'Base de Datos Nacional de Subvenciones', actualizarConvocatorias),
  suelta('boe', 'BOE (leyes de impuestos)', actualizarNormas),
]);
// Después de SERPAVI, porque sale de sus cifras
resultados.push(await suelta('nuevos', 'Comunidades autónomas e INE (contratos nuevos de alquiler)', actualizarNuevos));
// Al final y sola: los certificados son 90 MB, y cada fuente apunta su versión en el mismo fichero
resultados.push(await suelta('energia', 'Comunidad de Madrid (certificados energéticos)', actualizarEnergia));
for (const r of resultados) console.log(`${r.nombre}: ${r.estado}`);

// Lo que enseña «Datos»: cuándo se miró cada fuente por última vez y cuándo cambió. Se escribe
// una vez al día como mucho, para no publicar la web de nuevo sin motivo.
const hoy = new Date().toISOString().slice(0, 10);
const FICHERO_ESTADO = new URL('../public/estado.json', import.meta.url);
let previo = {};
try { previo = JSON.parse(readFileSync(FICHERO_ESTADO, 'utf8')).fuentes; } catch { /* la primera vez no existe */ }
const fuentes = Object.fromEntries(resultados.map((r) => {
  const { mirada, cambio } = previo[r.clave] ?? {};
  return [r.clave, { ...(r.error ? mirada && { mirada } : { mirada: hoy }), ...(r.cambio ? { cambio: hoy } : (r.ultimo ?? cambio) && { cambio: r.ultimo ?? cambio }), ...(r.error && { fallo: true }) }];
}));
writeFileSync(FICHERO_ESTADO, `${JSON.stringify({ mirado: hoy, fuentes }, null, 1)}\n`);

// Si fallan todas, algo va mal de verdad: que se note en GitHub
if (resultados.every((r) => r.error)) process.exitCode = 1;
// Si falla alguna, GitHub Actions muestra un aviso sin parar el resto
for (const r of resultados) if (r.error && process.env.GITHUB_ACTIONS) console.log(`::warning title=${r.nombre}::${r.estado}`);
