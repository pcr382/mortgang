import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cajaDe, crearLocalizador, dentro, descifrar, mitadDe, puntoInterior, zonasDeCalle, type Forma, type MapaCompacto, type Punto } from './mapa.ts';

const CARPETA = new URL('../../public/vivienda/mapa/', import.meta.url);
const leer = (f: string) => JSON.parse(readFileSync(new URL(f, CARPETA), 'utf8')) as MapaCompacto;

/** Lo contrario de «descifrar»: puntos enteros [x, y] → texto */
function cifrar(linea: [number, number][]): string {
  const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const uno = (v: number) => {
    let n = v < 0 ? -2 * v - 1 : 2 * v;
    let t = '';
    do { t += LETRAS[(n % 32) + (n >= 32 ? 32 : 0)]; n = Math.floor(n / 32); } while (n);
    return t;
  };
  return linea.map(([x, y], i) => uno(x - (linea[i - 1]?.[0] ?? 0)) + uno(y - (linea[i - 1]?.[1] ?? 0))).join('');
}

// Dos cuadrados pegados, de un kilómetro y pico de lado: comparten la línea 0
const DOS: MapaCompacto = {
  t: [1e-5, 1e-5, -3, 40],
  a: [[[1000, 0], [1000, 1000]], [[1000, 1000], [0, 1000], [0, 0], [1000, 0]], [[1000, 0], [2000, 0], [2000, 1000], [1000, 1000]]].map((l) => cifrar(l as [number, number][])).join('.'),
  g: { oeste: [[[0, 1]]], este: [[[-1, 2]]] },
};
const cerca = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;

test('un mapa se descifra: anillos cerrados y contorno sin la línea de en medio', () => {
  const m = descifrar(DOS);
  assert.deepEqual([...m.zonas.keys()], ['oeste', 'este']);
  for (const forma of m.zonas.values()) for (const [anillo] of forma) { assert.equal(anillo.length, 5); assert.ok(cerca(anillo[0], anillo.at(-1)!)); }
  assert.ok(cerca(m.zonas.get('este')![0][0][0], [40.01, -2.99]));
  assert.equal(m.contorno(['oeste', 'este']).length, 2);
  assert.equal(m.contorno(['oeste']).length, 2);
  assert.equal(m.contorno([]).length, 0);
  assert.deepEqual(cajaDe(m.zonas.get('oeste')!.flat()).map((p) => p.map((x) => Math.round(x * 1e5) / 1e5)), [[40, -3], [40.01, -2.99]]);
});

test('dentro o fuera, también con un hueco', () => {
  const cuadrado = (a: number, b: number): Punto[] => [[a, a], [a, b], [b, b], [b, a], [a, a]];
  const conHueco: Forma = [[cuadrado(0, 10), cuadrado(4, 6)]];
  assert.ok(dentro([1, 1], conHueco));
  assert.ok(!dentro([5, 5], conHueco));
  assert.ok(!dentro([11, 5], conHueco));
  assert.ok(dentro(puntoInterior(conHueco), conHueco));
});

test('una calle se reparte entre las zonas por las que pasa', () => {
  const localizar = crearLocalizador(descifrar(DOS).zonas);
  const calle = (...p: Punto[]) => zonasDeCalle([p], localizar);
  // Por el centro de la zona del oeste: 555 m, todos suyos
  const una = calle([40.002, -2.995], [40.007, -2.995]);
  assert.equal(una.length, 1);
  assert.equal(una[0].id, 'oeste');
  assert.ok(Math.abs(una[0].metros - 555) < 3);
  // Por la línea que las separa: cada acera, a la suya
  const borde = calle([40.002, -2.99], [40.007, -2.99]);
  assert.deepEqual(borde.map((t) => t.id).sort(), ['este', 'oeste']);
  assert.ok(borde.every((t) => Math.abs(t.metros - 277) < 3));
  // Atraviesa las dos: un tercio y dos tercios, en el orden en que se recorren
  const cruza = calle([40.005, -2.993], [40.005, -2.984]);
  assert.deepEqual(cruza.map((t) => t.id), ['oeste', 'este']);
  assert.ok(Math.abs(cruza[1].metros / cruza[0].metros - 2) < 0.1);
  // La que solo roza una esquina no cuenta
  assert.deepEqual(calle([40.005, -2.9901], [40.005, -2.98]).map((t) => t.id), ['este']);
  assert.deepEqual(calle([41, -2.99], [41.01, -2.99]), []);
  assert.deepEqual(mitadDe([[[0, 0], [1, 1]], [[0, 0], [2, 2], [4, 4]]]), [2, 2]);
});

test('los mapas publicados: 52 provincias con todas sus formas bien cerradas', () => {
  const ficheros = readdirSync(CARPETA);
  assert.equal(Object.keys(leer('espana.json').g).length, 52);
  assert.equal(ficheros.filter((f) => /^\d\d\.json$/.test(f)).length, 52);
  assert.equal(ficheros.filter((f) => /^\d\d-s\.json$/.test(f)).length, 52);
  let zonas = 0;
  const abiertas: string[] = [];
  const perdidas: string[] = [];
  for (const f of ficheros) {
    const m = descifrar(leer(f));
    for (const [id, forma] of m.zonas) {
      zonas++;
      if (!forma.length || forma.flat().some((a) => a.length < 4 || !cerca(a[0], a.at(-1)!))) abiertas.push(`${f} ${id}`);
      else if (!dentro(puntoInterior(forma), forma)) perdidas.push(`${f} ${id}`);
      const [[s, o], [n, e]] = cajaDe(forma.flat());
      assert.ok(s > 27 && n < 44 && o > -19 && e < 5, `${f} ${id} se sale de España`);
    }
  }
  assert.ok(zonas > 44_000);
  assert.deepEqual(abiertas, []);
  assert.deepEqual(perdidas, []);
});

test('cada punto encuentra su sección censal', () => {
  for (const p of ['04', '35', '52']) {
    const { zonas, barrios } = descifrar(leer(`${p}-s.json`));
    const localizar = crearLocalizador(zonas);
    for (const [id, forma] of zonas) assert.equal(localizar(puntoInterior(forma)), id);
    for (const secciones of Object.values(barrios)) for (const s of secciones) assert.ok(zonas.has(s), `${s} no está en el mapa`);
  }
});
