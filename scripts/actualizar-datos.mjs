// Actualiza los datos oficiales de la web: npm run datos
//
// Cada fuente va por separado. Si una falla o devuelve algo raro, se conserva el dato
// anterior y se avisa; la web nunca se queda sin datos ni publica disparates.
import { readFileSync, writeFileSync } from 'node:fs';
import { actualizarAlquiler, actualizarCompra, actualizarEnergia, actualizarGastos } from './lib/actualizar-vivienda.mjs';
import { datosBce } from './lib/bce.mjs';
import { hipotecasPorEntidad } from './lib/bde.mjs';
import { datosIne } from './lib/ine.mjs';
import { validarBce, validarEntidades, validarIne } from './lib/validar.mjs';

const FUENTES = [
  { fichero: 'mercado', nombre: 'Banco Central Europeo', obtener: datosBce, validar: validarBce },
  { fichero: 'regiones', nombre: 'INE', obtener: datosIne, validar: validarIne },
  { fichero: 'entidades', nombre: 'Banco de España', obtener: hipotecasPorEntidad, validar: validarEntidades },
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

async function actualizar({ fichero, nombre, obtener, validar }) {
  const previo = anterior(fichero);
  try {
    const nuevo = await conReintento(obtener);
    validar(nuevo, previo);
    const { actualizado, ...datosPrevios } = previo ?? {};
    if (JSON.stringify(datosPrevios) === JSON.stringify(nuevo)) return { nombre, estado: `sin cambios desde ${actualizado}` };
    const hoy = new Date().toISOString().slice(0, 10);
    writeFileSync(ruta(fichero), `${JSON.stringify({ ...nuevo, actualizado: hoy }, null, 1)}\n`);
    return { nombre, estado: 'actualizado' };
  } catch (e) {
    return { nombre, estado: `ERROR, se conserva lo anterior: ${e.message}`, error: true };
  }
}

/** Los datos de «Mercado» van en muchos ficheros, dentro de public/vivienda */
async function vivienda(nombre, renovar) {
  try {
    return { nombre, estado: await conReintento(renovar) };
  } catch (e) {
    return { nombre, estado: `ERROR, se conserva lo anterior: ${e.message}`, error: true };
  }
}

const resultados = await Promise.all([
  ...FUENTES.map(actualizar),
  vivienda('Ministerio de Vivienda e INE (compra de vivienda)', actualizarCompra),
  vivienda('SERPAVI (alquileres)', actualizarAlquiler),
  vivienda('Agencia Tributaria (gastos de comunidad)', actualizarGastos),
]);
// Al final y sola: los certificados son 90 MB, y cada fuente apunta su versión en el mismo fichero
resultados.push(await vivienda('Comunidad de Madrid (certificados energéticos)', actualizarEnergia));
for (const r of resultados) console.log(`${r.nombre}: ${r.estado}`);
// Si fallan todas, algo va mal de verdad: que se note en GitHub
if (resultados.every((r) => r.error)) process.exitCode = 1;
// Si falla alguna, GitHub Actions muestra un aviso sin parar el resto
for (const r of resultados) if (r.error && process.env.GITHUB_ACTIONS) console.log(`::warning title=${r.nombre}::${r.estado}`);
