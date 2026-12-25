import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { MapaCompacto } from './mapa.ts';
import {
  cadena, comparables, cortes, datoCercano, datoDe, enAnios, escribirPeriodo, fechaDato, grupoDe, municipioDe, nivelDe, nombreClaro, nombreDe, porEdificio, provinciaDe,
  resumenCalle, serieDe, TIPOS_COMPRA, ventasDe, type Almacen, type Buscador, type CompraProvincia, type Espana, type FilaAlquiler, type Resumen, type Vista,
} from './vivienda.ts';
import { COMUNIDADES, comunidadDe, PROVINCIAS, zonaComunidad } from './zonas.ts';

// Se prueba con los ficheros publicados. Nada de cifras fijas: cambian con cada actualización.
const leer = <T>(f: string) => JSON.parse(readFileSync(new URL(`../../public/vivienda/${f}.json`, import.meta.url), 'utf8')) as T;
const b = leer<Buscador>('buscador');
const base = { resumen: leer<Resumen>('resumen'), espana: leer<Espana>('compra/ES'), alquileres: leer<Almacen['alquileres']>('alquiler/resumen'), buscador: b };
const TODAS = Object.keys(PROVINCIAS).sort();
const provincia = (p: string): Almacen => ({
  ...base, compra: leer<CompraProvincia>(`compra/${p}`),
  alquilerMunicipios: leer<{ zonas: Record<string, FilaAlquiler> }>(`alquiler/${p}`).zonas, alquilerSecciones: leer<{ zonas: Record<string, FilaAlquiler> }>(`alquiler/${p}-s`).zonas,
});
const almacenes = new Map(TODAS.map((p) => [p, provincia(p)]));
const V: Vista = { operacion: 'compra', medida: 'm2', compra: 'total', alquiler: 'piso' };
const VISTAS: Vista[] = (['m2', 'precio'] as const).flatMap((medida) => [
  ...TIPOS_COMPRA.map((compra) => ({ ...V, medida, compra })), ...(['piso', 'casa'] as const).map((alquiler) => ({ ...V, operacion: 'alquiler' as const, medida, alquiler })),
]);

test('qué es cada zona y de qué cuelga', () => {
  assert.deepEqual(['ES', 'C01', 'P04', '04013', '0401301', '0401301001', 'ES001D01001'].map(nivelDe), ['pais', 'comunidad', 'provincia', 'municipio', 'distrito', 'seccion', 'barrio']);
  for (const x of ['', 'C99', 'P53', '4', '040', 'hola', 'ES0', '04013010011']) assert.equal(nivelDe(x), undefined, x);
  assert.deepEqual(cadena('0401301001', b), ['0401301001', '0401301', '04013', 'P04', 'C01', 'ES']);
  // Con una sola provincia, la comunidad no se repite
  assert.deepEqual(cadena('28079', b), ['28079', 'P28', 'ES']);
  assert.deepEqual(cadena('P28', b), ['P28', 'ES']);
  assert.deepEqual(cadena('ES', b), ['ES']);
  const barrio = Object.keys(b.barrios)[0];
  assert.deepEqual(cadena(barrio, b).slice(0, 2), [barrio, b.barrios[barrio][1]]);
  assert.equal(municipioDe(barrio, b), b.barrios[barrio][1]);
  assert.equal(provinciaDe('0401301001', b), '04');
  assert.deepEqual(['P04', 'P52', 'P28', '04902', '0401301', '0401301012'].map((z) => nombreClaro(z, b)), ['Almería (provincia)', 'Melilla', 'Madrid (provincia)', 'El Ejido', 'Distrito 1', 'Zona 12 del distrito 1']);
  assert.equal(nombreDe('P04', b), 'Almería');
});

test('las 52 provincias están en su comunidad', () => {
  assert.equal(TODAS.length, 52);
  assert.deepEqual(Object.values(COMUNIDADES).flatMap((c) => c.provincias).sort(), TODAS);
  assert.equal(zonaComunidad(comunidadDe('04')), 'C01');
  assert.equal(zonaComunidad(comunidadDe('28')), 'P28');
});

test('periodos', () => {
  assert.equal(enAnios('2026-2'), 2026.25);
  assert.equal(enAnios(2025), 2025);
  for (const q of ['2004-1', '2019-4', '2026-3']) assert.equal(escribirPeriodo(enAnios(q), true), q);
  assert.equal(escribirPeriodo(2024, false), '2024');
  assert.equal(fechaDato('2026-2'), '2.º trimestre de 2026');
  assert.equal(fechaDato('2024'), '2024');
});

test('colores del mapa: límites redondos, en orden y sin grupos vacíos', () => {
  assert.deepEqual(cortes([1, 2, 3]), [2, 3]);
  assert.deepEqual(cortes([5, 5, 5]), []);
  assert.deepEqual(cortes([7]), []);
  assert.deepEqual(cortes([]), []);
  assert.equal(cortes([349, 360]).length, 1);
  for (const [p, a] of almacenes) for (const v of VISTAS) {
    const valores = Object.keys(b.municipios).filter((c) => c.startsWith(p)).flatMap((c) => datoDe(a, c, v)?.valor ?? []);
    const l = cortes(valores);
    assert.ok(l.length <= 5 && l.every((x, i) => !i || x > l[i - 1]), `${p} ${JSON.stringify(v)}`);
    if (new Set(valores).size > 1) assert.ok(l.length > 0, `${p} ${JSON.stringify(v)}`);
    assert.ok(valores.every((x) => grupoDe(x, l) <= l.length));
  }
  assert.deepEqual([1, 2, 2.5, 3, 9].map((x) => grupoDe(x, [2, 3])), [0, 1, 1, 2, 2]);
});

test('el alquiler de una calle pesa cada zona por sus metros', () => {
  const fila = (cts: number): FilaAlquiler => [[10, cts, cts - 100, cts + 100, 500, 400, 600, 80], [cts - 50, cts]];
  const a: Almacen = { ...base, alquilerSecciones: { '0401301001': fila(600), '0401301002': fila(900) } };
  const r = resumenCalle(a, [{ id: '0401301001', metros: 300 }, { id: '0401301002', metros: 100 }, { id: '0401301003', metros: 999 }], { ...V, operacion: 'alquiler' })!;
  assert.deepEqual([r.media, r.minimo, r.maximo, r.conDato], [6.75, 6, 9, 2]);
  assert.equal(resumenCalle(a, [{ id: '0401301003', metros: 10 }], { ...V, operacion: 'alquiler' }), undefined);
  const d = datoDe(a, '0401301001', { ...V, operacion: 'alquiler' })!;
  assert.deepEqual([d.valor, d.rango, d.casos, d.tamano, Math.round(d.variacion! * 100) / 100], [6, [5, 7], 10, 80, 9.09]);
  assert.equal(datoDe(a, '0401301001', { ...V, operacion: 'alquiler', medida: 'precio' })!.valor, 500);
  assert.equal(datoDe(a, '0401301001', { ...V, operacion: 'alquiler', alquiler: 'casa' }), undefined);
});

test('todas las zonas con precio tienen nombre y sitio en el mapa', () => {
  const conBarrios = new Set(readdirSync(new URL('../../public/vivienda/mapa/', import.meta.url)).filter((f) => f.endsWith('-b.json')).map((f) => f.slice(0, 2)));
  let secciones = 0;
  let sinMapa = 0;
  for (const [p, a] of almacenes) {
    const municipios = leer<MapaCompacto>(`mapa/${p}`).g;
    const calles = leer<MapaCompacto>(`mapa/${p}-s`);
    for (const c of [...Object.keys(a.compra!.municipios), ...Object.keys(a.alquilerMunicipios!)]) assert.ok(c.startsWith(p) && c in b.municipios && c in municipios, c);
    for (const c of Object.keys(municipios)) assert.ok(c in b.municipios, `${c} no tiene nombre`);
    for (const c of Object.keys(calles.g)) assert.ok(c.length === 10 && c.slice(0, 5) in municipios, c);
    for (const c of Object.keys(a.alquilerSecciones!)) if (c.length === 10) { secciones++; if (!(c in calles.g)) sinMapa++; }
    const barrios = conBarrios.has(p) ? leer<MapaCompacto>(`mapa/${p}-b`).g : {};
    for (const c of Object.keys(a.compra!.barrios)) assert.ok(c in b.barrios && c in barrios, c);
    // Cada barrio está en su ciudad y se compone de secciones suyas
    for (const [c, ss] of Object.entries(calles.b ?? {})) assert.ok(ss.length && ss.every((s) => s.startsWith(b.barrios[c][1])), c);
  }
  assert.ok(secciones > 25_000 && sinMapa / secciones < 0.03, `${sinMapa} de ${secciones} secciones sin mapa`);
  assert.equal(Object.keys(b.municipios).length, TODAS.reduce((s, p) => s + Object.keys(leer<MapaCompacto>(`mapa/${p}`).g).length, 0));
});

test('las ventas de los municipios suman las de su provincia, y las de las provincias las de España', () => {
  for (const [i, t] of TIPOS_COMPRA.entries()) {
    let total = 0;
    for (const [p, a] of almacenes) {
      const suma = Object.values(a.compra!.municipios).reduce((s, m) => s + (m.ventas?.[0][i] ?? 0), 0);
      total += suma;
      const publicado = ventasDe(a, `P${p}`, t)?.ventas ?? 0;
      assert.ok(Math.abs(suma - publicado) <= Math.max(3, publicado * 0.03), `P${p} ${t}: ${suma} y ${publicado}`);
    }
    assert.ok(Math.abs(total / ventasDe(base, 'ES', t)!.ventas - 1) < 0.02, t);
  }
  const a = almacenes.get('04')!;
  const [todas, nueva, usada] = (['total', 'nueva', 'usada'] as const).map((t) => ventasDe(a, '04013', t)!.ventas);
  assert.ok(Math.abs(nueva + usada - todas) <= 2);
});

test('cada dato sale de su serie y tiene un valor posible', () => {
  let datos = 0;
  for (const [p, a] of almacenes) {
    const zonas = ['ES', zonaComunidad(comunidadDe(p)), `P${p}`, ...Object.keys(b.municipios).filter((c) => c.startsWith(p)), ...Object.keys(a.compra!.barrios), ...Object.keys(a.alquilerSecciones!)];
    for (const z of new Set(zonas)) for (const v of VISTAS) {
      const d = datoDe(a, z, v);
      if (!d) continue;
      datos++;
      const cual = `${z} ${v.operacion} ${v.medida} ${v.operacion === 'compra' ? v.compra : v.alquiler}: ${d.valor}`;
      const [minimo, maximo] = v.operacion === 'compra' ? (v.medida === 'm2' ? [100, 25_000] : [5000, 5e6]) : v.medida === 'm2' ? [0.2, 100] : [20, 15_000];
      assert.ok(d.valor >= minimo && d.valor <= maximo, cual);
      if (d.rango) assert.ok(d.rango[0] <= d.valor * 1.001 && d.rango[1] >= d.valor * 0.999, `${cual} fuera de ${d.rango}`);
      assert.match(d.fecha, /^20\d\d(-[1-4])?$/);
      // La gráfica acaba en el mismo valor que la ficha
      if (v.operacion === 'compra' || v.medida === 'm2') {
        const s = serieDe(a, z, v);
        assert.ok(s, `${cual} no tiene evolución`);
        const ultimo = s.v.findLast((x) => x !== undefined)!;
        assert.ok(Math.abs(ultimo - d.valor) < 0.006, `${cual} y su serie acaba en ${ultimo}`);
        assert.equal(escribirPeriodo(s.xs[s.v.lastIndexOf(ultimo)], s.trimestral), d.fecha, cual);
      }
    }
  }
  assert.ok(datos > 100_000, `solo ${datos} datos`);
});

test('siempre hay un dato que enseñar, aunque sea el de la zona de encima', () => {
  for (const [p, a] of almacenes) for (const z of Object.keys(b.municipios).filter((c) => c.startsWith(p))) {
    for (const v of [V, { ...V, operacion: 'alquiler' } as Vista]) assert.ok(datoCercano(a, cadena(z, b), v), `${z} ${v.operacion}`);
  }
  // Las comparaciones no mezclan tasaciones con escrituras ni con alquileres
  const a = almacenes.get('28')!;
  const barrio = Object.keys(a.compra!.barrios).find((c) => b.barrios[c][1] === '28079' && datoDe(a, c, V))!;
  assert.deepEqual(comparables(a, cadena('28079', b), V), ['P28', 'ES']);
  assert.equal(datoDe(a, barrio, V)!.fuente, 'escrituras');
  assert.deepEqual(comparables(a, cadena(barrio, b), V), ['28079', 'ES']);
  assert.ok(porEdificio(a, '28079', 'm2', 'piso')!.valor > 1000);
});
