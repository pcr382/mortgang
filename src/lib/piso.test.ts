import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { leerEdificio, nombrePlanta } from './catastro.ts';
import { caduca, energiaDe, haCaducado, letraDe, type FicheroEnergia } from './energia.ts';
import { altura, comoHipoteca, cuentas, diferencia, mediaZona, pisoNuevo, plantaDe, PLANTAS, revisarPiso } from './piso.ts';
import { cadena, datoDe, escriturasDe, municipioDe, type Almacen, type Buscador, type CompraProvincia, type Espana, type Resumen } from './vivienda.ts';

const leer = <T>(f: string) => JSON.parse(readFileSync(new URL(`../../public/vivienda/${f}.json`, import.meta.url), 'utf8')) as T;
const cerca = (a: number, b: number, margen = 0.01) => assert.ok(Math.abs(a - b) <= margen, `${a} ≠ ${b}`);

test('las cuentas de un piso, comparadas con una hecha a mano', () => {
  // 250.000 € en Madrid (ITP 6 %), 80 % a 30 años al 3 %: la cuota de 200.000 € es 843,21 €
  const c = cuentas({ ...pisoNuevo('MD'), precio: 250_000, metros: 80, ltv: 80, anios: 30, tin: 3, comunidad: 150, ibi: 600, seguro: 240, reforma: 20_000 });
  assert.equal(c.capital, 200_000);
  assert.equal(c.entrada, 50_000);
  assert.equal(c.impuestos, 15_000);
  // 1.200 € + 0,25 % del precio, redondeado a 50 €, y 350 € de tasación
  assert.equal(c.gastos, 1850 + 350);
  assert.equal(c.alEmpezar, 50_000 + 15_000 + 2200 + 20_000);
  cerca(c.mes.hipoteca, 843.21);
  cerca(c.mes.total, 843.21 + 150 + 50 + 20);
  assert.equal(c.porMetro, 3125);
  assert.equal(c.porMetroConReforma, 3375);
});

test('150 € de comunidad pesan como 35.578 € de hipoteca a 30 años al 3 %', () => {
  cerca(comoHipoteca(150, { tin: 3, anios: 30 }), 35_578.4, 0.5);
  // Y al revés: esa hipoteca cuesta justo 150 € al mes
  cerca(cuentas({ ...pisoNuevo(), precio: comoHipoteca(150, { tin: 3, anios: 30 }), ltv: 100, tin: 3, anios: 30 }).mes.hipoteca, 150, 1e-6);
  assert.equal(comoHipoteca(100, { tin: 0, anios: 10 }), 12_000);
});

test('al contado no hay cuota ni tasación, y con obra nueva se paga IVA', () => {
  const contado = cuentas({ ...pisoNuevo('MD'), precio: 200_000, ltv: 0 });
  assert.equal(contado.mes.hipoteca, 0);
  assert.equal(contado.gastos, 1700);
  assert.equal(contado.entrada, 200_000);
  assert.equal(cuentas({ ...pisoNuevo('MD'), precio: 200_000, obraNueva: true }).impuestos, 200_000 * 0.1075);
});

test('un piso guardado con datos raros no rompe nada', () => {
  for (const x of [null, 3, 'hola', [], { precio: 'mucho', metros: -4, planta: 'Quinta', letra: 'Z', municipio: '1', region: 'XX', anios: 1e9, tin: NaN, media: { valor: -1 } }]) {
    const p = revisarPiso(x);
    assert.ok(p.id && p.precio > 0 && p.metros >= 10 && PLANTAS.includes(p.planta as '') && p.anios <= 50 && p.letra === undefined && p.municipio === undefined && p.media === undefined);
    assert.ok(Number.isFinite(cuentas(p).mes.total));
  }
  const p = { ...pisoNuevo('AN'), nombre: 'Calle Granada, 15', municipio: '04013', ref: '0120503WF5802S0001KR', situacion: 'Planta 2', anio: 1965, planta: '2.º', letra: 'E', garaje: true, ascensor: 'no' as const, media: { valor: 1500, zona: '04013', nombre: 'Almería' } };
  assert.deepEqual(revisarPiso(JSON.parse(JSON.stringify(p))), p);
});

test('plantas del Catastro', () => {
  assert.deepEqual(['00', '0', 'BJ', '03', '+1', '-2', 'EN', 'AT', 'OD', undefined].map(nombrePlanta), ['planta baja', 'planta baja', 'planta baja', 'planta 3', 'planta 1', 'sótano 2', 'entresuelo', 'ático', undefined, undefined]);
  assert.deepEqual(['00', '03', '12', 'AT', 'EN', '-1', 'OD', undefined].map(plantaDe), ['Bajo', '3.º', '10.º o más', 'Ático', 'Bajo', '', '', '']);
  assert.deepEqual(['', 'Bajo', '3.º', '10.º o más'].map(altura), [0, 0, 3, 10]);
});

const rc = (car: string) => ({ pc1: '0870621', pc2: 'VK4707B', car, cc1: 'B', cc2: 'L' });
const sitio = (es: string | undefined, pt: string, pu: string) => ({ locs: { lous: { lourb: { loint: { ...(es && { es }), pt, pu } } } } });
test('un edificio de pisos: solo salen las viviendas, en orden', () => {
  // Trozo de una respuesta real del Catastro
  const e = leerEdificio({ consulta_dnprcResult: { lrcdnp: { rcdnp: [
    { rc: rc('0009'), dt: sitio(undefined, '10', 'A'), debi: { luso: 'Residencial', sfc: '90', ant: '1998' } },
    { rc: rc('0001'), dt: sitio(undefined, '00', '01'), debi: { luso: 'Comercial', sfc: '196', ant: '1998' } },
    { rc: rc('0002'), dt: sitio(undefined, '02', 'B'), debi: { luso: 'Residencial', sfc: '76', ant: '1998' } },
    { rc: rc('0003'), dt: sitio(undefined, '00', '02'), debi: { luso: 'Residencial', sfc: '40', ant: '1998' } },
    { rc: rc('0004'), dt: sitio(undefined, '-1', '10'), debi: { luso: 'Almacen-Estacionamiento', sfc: '12', ant: '1998' } },
  ] } } });
  assert.deepEqual(e.viviendas.map((v) => [v.nombre, v.metros]), [['Planta baja, puerta 2', 40], ['Planta 2, puerta B', 76], ['Planta 10, puerta A', 90]]);
  assert.equal(e.viviendas[1].ref, '0870621VK4707B0002BL');
  assert.equal(e.anio, 1998);
  const dos = leerEdificio({ consulta_dnprcResult: { lrcdnp: { rcdnp: [
    { rc: rc('0001'), dt: sitio('1', '01', 'A'), debi: { luso: 'Residencial', sfc: '70' } }, { rc: rc('0002'), dt: sitio('2', '01', 'A'), debi: { luso: 'Residencial', sfc: '71' } },
  ] } } });
  assert.deepEqual(dos.viviendas.map((v) => v.nombre), ['Escalera 1, planta 1, puerta A', 'Escalera 2, planta 1, puerta A']);
  assert.equal(dos.anio, undefined);
});

test('una casa, un edificio con un solo dueño y una referencia que no existe', () => {
  const bico = (luso: string, sfc: string, lcons: object[]) => ({ consulta_dnprcResult: { bico: { bi: { idbi: { rc: rc('0001') }, dt: sitio('T', 'OD', 'OS'), debi: { luso, sfc, ant: '1965' } }, lcons } } });
  const v = (pt: string, pu: string, stl: string, dtip: string) => ({ lcd: 'VIVIENDA', dt: { lourb: { loint: { es: 'E', pt, pu } } }, dfcons: { stl }, dvcons: { dtip } });
  const casa = leerEdificio(bico('Residencial', '169', [v('00', '01', '69', 'VIVIENDA UNIFAMILIAR'), v('01', '01', '100', 'VIVIENDA UNIFAMILIAR')]));
  assert.deepEqual(casa.viviendas, [{ ref: '0870621VK4707B0001BL', nombre: 'La vivienda entera', metros: 169, anio: 1965 }]);
  // 3.081 m² son los del edificio: hay que ir piso a piso
  const entero = leerEdificio(bico('Residencial', '3081', [v('01', 'A', '120', 'VIVIENDA COLECTIVA'), v('02', 'A', '110', 'VIVIENDA COLECTIVA'), { lcd: 'COMERCIO', dfcons: { stl: '500' } }]));
  assert.deepEqual(entero.viviendas.map((x) => [x.nombre, x.metros, x.sinComunes]), [['Planta 1, puerta A', 120, true], ['Planta 2, puerta A', 110, true]]);
  assert.deepEqual(leerEdificio(bico('Comercial', '500', [])).viviendas, []);
  assert.deepEqual(leerEdificio({ consulta_dnprcResult: { lerr: [{ cod: '5', des: 'NO EXISTE' }] } }).viviendas, []);
});

test('certificados: el de la vivienda, el del edificio y los vecinos', () => {
  const f: FicheroEnergia = { '0870621VK4707B': '0000DD24010002EF23060003GG22010004EE14120005-E1312' };
  const e = energiaDe(f, '0870621VK4707B0002BL')!;
  assert.deepEqual(e.propio, { consumo: 'E', emisiones: 'F', mes: '2023-06' });
  assert.deepEqual(e.edificio, { consumo: 'D', emisiones: 'D', mes: '2024-01' });
  assert.deepEqual(e.vecinos, [['E', 2], ['G', 1]]);
  assert.equal(energiaDe(f, '0870621VK4707B0099BL')!.propio, undefined);
  assert.equal(energiaDe(f, '9999999VK4707B0002BL'), undefined);
  // Una G reciente vale 5 años; el resto, 10
  assert.equal(caduca({ consumo: 'G', mes: '2022-01' }), '2027-01');
  assert.equal(caduca({ consumo: 'G', mes: '2020-01' }), '2030-01');
  assert.equal(caduca({ consumo: 'E', mes: '2022-01' }), '2032-01');
  assert.equal(haCaducado({ emisiones: 'E', mes: '2013-12' }, new Date(2026, 11, 26)), true);
  assert.equal(haCaducado({ emisiones: 'E', mes: '2016-12' }, new Date(2026, 11, 26)), false);
});

test('los certificados publicados están enteros', () => {
  const carpeta = new URL('../../public/vivienda/energia/', import.meta.url);
  const ficheros = readdirSync(carpeta);
  assert.ok(ficheros.length > 900 && ficheros.length <= 1000);
  let n = 0;
  for (const [i, f] of ficheros.entries()) {
    if (i % 10) continue;
    for (const [e, t] of Object.entries(JSON.parse(readFileSync(new URL(f, carpeta), 'utf8')) as FicheroEnergia)) {
      assert.ok(e.startsWith(f.slice(0, 3)) && /^(\d{4}[A-G-]{2}\d{2}(0[1-9]|1[0-2]))+$/.test(t), `${e} ${t}`);
      n += t.length / 10;
      for (const [l] of energiaDe({ [e]: t }, e)!.vecinos) assert.match(l, /^[A-G]$/);
      const x = energiaDe({ [e]: t }, e + t.slice(0, 4))!;
      assert.match(letraDe((x.propio ?? x.edificio)!), /^[A-G]$/);
    }
  }
  assert.ok(n > 60_000, String(n));
});

const b = leer<Buscador>('buscador');
const base = { resumen: leer<Resumen>('resumen'), espana: leer<Espana>('compra/ES'), alquileres: leer<Almacen['alquileres']>('alquiler/resumen'), buscador: b };
test('el precio medio de la zona: directo en las ciudades y calculado en los barrios', () => {
  const con = (p: string): Almacen => ({ ...base, compra: leer<CompraProvincia>(`compra/${p}`) });
  const madrid = con('28');
  const ciudad = mediaZona(madrid, cadena('28079', b), false)!;
  assert.equal(ciudad.zona, '28079');
  assert.equal(ciudad.estimada, undefined);
  assert.equal(ciudad.valor, datoDe(madrid, '28079', { operacion: 'compra', medida: 'm2', compra: 'usada', alquiler: 'piso' })!.valor);
  assert.ok(mediaZona(madrid, cadena('28079', b), true)!.valor !== ciudad.valor);
  // Cada barrio guarda con su ciudad la misma proporción que en las escrituras
  let barrios = 0;
  for (const z of Object.keys(b.barrios)) {
    const m = municipioDe(z, b)!;
    const a = m.startsWith('28') ? madrid : con(m.slice(0, 2));
    const [x, c] = [mediaZona(a, cadena(z, b), false)!, mediaZona(a, cadena(m, b), false)!];
    if (x.zona !== z) continue;
    barrios++;
    assert.equal(x.estimada, true);
    cerca(x.valor / c.valor, escriturasDe(a, z)!.valor / escriturasDe(a, m)!.valor, 1e-9);
    assert.ok(x.valor > 300 && x.valor < 15_000, `${z}: ${x.valor}`);
  }
  assert.ok(barrios > 100, String(barrios));
  // Un pueblo sin dato propio usa el de su provincia
  const pueblo = Object.keys(b.municipios).find((c) => c.startsWith('28') && !madrid.compra!.municipios[c]?.m2 && !madrid.compra!.municipios[c]?.ine)!;
  assert.equal(mediaZona(madrid, cadena(pueblo, b), false)!.zona, 'P28');
  cerca(diferencia(1100, { valor: 1000 }), 10, 1e-9);
});
