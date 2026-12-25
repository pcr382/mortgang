// Prepara los mapas de «Mercado»: provincias, municipios, barrios y secciones censales.
// Solo hace falta repetirlo si el INE cambia las secciones o los barrios:
//
//   node scripts/mapas.mjs carpeta-de-trabajo
//
// Baja las tres fuentes a esa carpeta (unos 130 MB, si no están ya) y escribe public/vivienda/.
// Usa mapshaper (https://github.com/mbloch/mapshaper) para simplificar sin dejar huecos entre zonas.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { inflateRawSync } from 'node:zlib';
import { COMUNIDADES, PROVINCIAS } from '../src/lib/zonas.ts';
import { ponerArticulo } from './lib/nombres.mjs';
import { abrirXlsx } from './lib/xlsx.mjs';

const FUENTES = {
  // Secciones de 2021: las que usa el Ministerio en los alquileres (SERPAVI)
  'secciones-2021.zip': 'https://cdn.mivau.gob.es/portal-web-mivau/vivienda/serpavi/SECC_CE_20210101_INE_WM.zip',
  // Secciones actuales, con las que el INE define los barrios
  'secciones-2026.zip': 'https://www.ine.es/prodyser/cartografia/seccionado_2026.zip',
  'barrios.xlsx': 'https://www.ine.es/metodologia/iu/AmbitosterritorialesIU2026.xlsx',
};

const carpeta = resolve(process.argv[2] ?? 'mapas-temporal');
const destino = new URL('../public/vivienda/', import.meta.url);
mkdirSync(carpeta, { recursive: true });
mkdirSync(new URL('mapa/', destino), { recursive: true });

async function traer(nombre) {
  const ruta = join(carpeta, nombre);
  if (!existsSync(ruta)) {
    console.log(`Bajando ${nombre}…`);
    const r = await fetch(FUENTES[nombre]);
    if (!r.ok) throw new Error(`HTTP ${r.status} en ${FUENTES[nombre]}`);
    writeFileSync(ruta, Buffer.from(await r.arrayBuffer()));
  }
  return ruta;
}

/** Saca de un .zip los ficheros del mapa (.shp, .dbf…) y devuelve la ruta del .shp */
function descomprimir(zip) {
  const b = readFileSync(zip);
  const salida = zip.replace(/\.zip$/, '');
  mkdirSync(salida, { recursive: true });
  let fin = b.length - 22;
  while (b.readUInt32LE(fin) !== 0x06054b50) fin--;
  let p = b.readUInt32LE(fin + 16);
  for (let i = b.readUInt16LE(fin + 10); i > 0; i--) {
    const [largo, extra, nota] = [28, 30, 32].map((o) => b.readUInt16LE(p + o));
    const nombre = b.toString('utf8', p + 46, p + 46 + largo).split(/[\\/]/).at(-1);
    if (/\.(shp|shx|dbf|prj|cpg)$/i.test(nombre)) {
      const o = b.readUInt32LE(p + 42);
      const datos = o + 30 + b.readUInt16LE(o + 26) + b.readUInt16LE(o + 28);
      const trozo = b.subarray(datos, datos + b.readUInt32LE(p + 20));
      // Los ficheros muy pequeños pueden ir sin comprimir (método 0)
      writeFileSync(join(salida, nombre), b.readUInt16LE(p + 10) ? inflateRawSync(trozo) : trozo);
    }
    p += 46 + largo + extra + nota;
  }
  return join(salida, readdirSync(salida).find((x) => /\.shp$/i.test(x)));
}

// La variable MAPSHAPER permite usar una copia ya instalada: …/mapshaper/bin/mapshaper
const MAPSHAPER = process.env.MAPSHAPER;
if (!MAPSHAPER) throw new Error('Instala mapshaper en otra carpeta (npm install mapshaper) y pon su ruta en la variable MAPSHAPER');
const ejecutar = promisify(execFile);
const mapshaper = (...args) => ejecutar(process.execPath, ['--max-old-space-size=8192', MAPSHAPER, ...args, 'force'], { maxBuffer: 1e8 });

// ── Mapa compacto: la mitad que un TopoJSON normal ────────────────────────────
// Cada línea va como diferencias en base 64 (ver src/lib/mapa.ts, que lo descifra)
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function cifrar(n) {
  let v = n < 0 ? -n * 2 - 1 : n * 2;
  let s = '';
  do {
    const resto = v % 32;
    v = Math.floor(v / 32);
    s += LETRAS[v ? resto + 32 : resto];
  } while (v);
  return s;
}

function compactar(topo) {
  const { scale, translate } = topo.transform;
  return {
    t: [...scale, ...translate].map((x) => Number(x.toPrecision(10))),
    a: topo.arcs.map((arco) => arco.map(([x, y]) => cifrar(x) + cifrar(y)).join('')).join('.'),
    g: Object.fromEntries(Object.values(topo.objects)[0].geometries.filter((g) => g.arcs).map((g) => [g.properties.id, g.type === 'Polygon' ? [g.arcs] : g.arcs])),
  };
}

const leer = (ruta) => JSON.parse(readFileSync(ruta, 'utf8'));
const guardar = (nombre, datos) => writeFileSync(new URL(nombre, destino), `${JSON.stringify(datos)}\n`);
const temporal = (nombre) => { const r = join(carpeta, nombre); mkdirSync(r, { recursive: true }); return r; };

// ── Barrios: qué secciones los forman ─────────────────────────────────────────
const libro = abrirXlsx(readFileSync(await traer('barrios.xlsx')));
const deSeccion = new Map();
const nombresBarrio = new Map();
await libro.filas(libro.hojas.find((h) => /submunicipales/i.test(h.nombre)).ruta, ([codigo, nombre, seccion, municipio]) => {
  if (!/^ES\d/.test(String(codigo))) return;
  deSeccion.set(String(seccion), codigo);
  nombresBarrio.set(codigo, { nombre: nombreBarrio(String(nombre)), municipio: String(municipio) });
});

/** «Sevilla sub-city dist. No. 1-A» → «Distrito 1, zona A»; el resto, con mayúscula y espacios bien puestos */
function nombreBarrio(n) {
  const zona = /sub-city dist\.\s*(?:No\.|Number)?\s*(\d+)(?:-([A-Z]))?$/i.exec(n);
  if (zona) return `Distrito ${zona[1]}${zona[2] ? `, zona ${zona[2]}` : ''}`;
  const t = n.replace(/\s+-\s*|\s*-\s+/g, ' - ').replace(/\s*:\s*/g, ': ').replace(/´/g, "'").replace(/\s+/g, ' ').trim();
  return t[0].toUpperCase() + t.slice(1);
}

// ── Cortes del mapa ───────────────────────────────────────────────────────────
const s21 = descomprimir(await traer('secciones-2021.zip'));
const s26 = descomprimir(await traer('secciones-2026.zip'));
const json = ['format=topojson', 'singles'];

console.log('Secciones, municipios, provincias y barrios…');
const dSecciones = temporal('t-secciones');
// Al detalle en las ciudades (5 m) y más basto en el campo, donde las secciones son enormes
const partes = [];
partes.push(mapshaper('-i', s21, 'encoding=utf8', '-filter-fields', 'CUSEC,CPRO', '-simplify', 'weighted', 'variable', 'interval=this.area > 4e6 ? 60 : this.area > 6e5 ? 15 : 5', 'keep-shapes',
  '-clean', '-proj', 'wgs84', '-rename-fields', 'id=CUSEC', '-split', 'CPRO', '-o', dSecciones, ...json, 'quantization=100000'));

const dMunicipios = temporal('t-municipios');
partes.push(mapshaper('-i', s21, 'encoding=utf8', '-filter-fields', 'CUMUN,CPRO', '-dissolve', 'CUMUN', 'copy-fields=CPRO', '-simplify', 'weighted', 'interval=80', 'keep-shapes',
  '-clean', '-proj', 'wgs84', '-rename-fields', 'id=CUMUN', '-split', 'CPRO', '-o', dMunicipios, ...json, 'quantization=20000'));

const espana = join(temporal('t-espana'), 'espana.json');
partes.push(mapshaper('-i', s21, 'encoding=utf8', '-filter-fields', 'CPRO', '-dissolve', 'CPRO', '-filter-islands', 'min-area=4km2', '-simplify', 'weighted', 'interval=1500', 'keep-shapes',
  '-clean', '-proj', 'wgs84', '-rename-fields', 'id=CPRO', '-o', espana, 'format=topojson', 'quantization=10000'));

const tabla = join(carpeta, 'barrios.csv');
writeFileSync(tabla, `CUSEC,BARRIO\n${[...deSeccion].map(([s, b]) => `${s},${b}`).join('\n')}\n`);
const barrios = join(carpeta, 'barrios.json');
const dBarrios = temporal('t-barrios');
// A qué barrio pertenece cada sección de 2021: por un punto de su interior, porque desde
// entonces algunas se han partido o han cambiado de número
const puntos = join(carpeta, 'puntos.json');
partes.push((async () => {
  await mapshaper('-i', s26, 'encoding=utf8', '-filter-fields', 'CUSEC,CPRO', '-join', tabla, 'keys=CUSEC,CUSEC', 'string-fields=CUSEC,BARRIO', 'fields=BARRIO', '-filter', 'BARRIO !== null',
    '-dissolve', 'BARRIO', 'copy-fields=CPRO', '-proj', 'wgs84', '-o', barrios, 'format=topojson', 'no-quantization');
  await Promise.all([
    mapshaper('-i', barrios, '-simplify', 'weighted', 'interval=8', 'keep-shapes', '-clean', '-rename-fields', 'id=BARRIO', '-split', 'CPRO', '-o', dBarrios, ...json, 'quantization=50000'),
    mapshaper('-i', s21, 'name=puntos', 'encoding=utf8', '-filter-fields', 'CUSEC', '-points', 'inner', '-proj', 'wgs84', '-i', barrios, 'name=barrios',
      '-target', 'puntos', '-join', 'barrios', 'fields=BARRIO', '-filter', 'BARRIO !== null', '-o', puntos, 'format=json'),
  ]);
})());
await Promise.all(partes);
const barrioDe = new Map(leer(puntos).map((x) => [x.CUSEC, x.BARRIO]));

// ── Escribir ──────────────────────────────────────────────────────────────────
guardar('mapa/espana.json', compactar(leer(espana)));
for (const p of Object.keys(PROVINCIAS)) {
  guardar(`mapa/${p}.json`, compactar(leer(join(dMunicipios, `${p}.json`))));
  const secciones = compactar(leer(join(dSecciones, `${p}.json`)));
  const suyas = Object.keys(secciones.g).filter((s) => barrioDe.has(s));
  guardar(`mapa/${p}-s.json`, { ...secciones, ...(suyas.length && { b: agrupar(suyas) }) });
  if (existsSync(join(dBarrios, `${p}.json`))) guardar(`mapa/${p}-b.json`, compactar(leer(join(dBarrios, `${p}.json`))));
}

/** {barrio: [secciones]} */
function agrupar(secciones) {
  const s = {};
  for (const x of secciones) (s[barrioDe.get(x)] ??= []).push(x);
  return s;
}

// Lista para el buscador, con los nombres oficiales de hoy
const municipios = new Map();
for (const ruta of [s21, s26]) for (const [codigo, nombre] of leerDbf(readFileSync(ruta.replace(/\.shp$/i, '.dbf')), ['CUMUN', 'NMUN'])) municipios.set(codigo, nombre);
const conMapa = new Set(Object.keys(PROVINCIAS).flatMap((p) => Object.keys(leer(new URL(`mapa/${p}.json`, destino)).g)));
const conBarrio = new Set(readdirSync(dBarrios).flatMap((f) => Object.values(leer(join(dBarrios, f)).objects)[0].geometries.map((g) => g.properties.id)));
guardar('buscador.json', {
  municipios: Object.fromEntries([...municipios].filter(([c]) => conMapa.has(c)).sort(([a], [b]) => a.localeCompare(b)).map(([c, n]) => [c, ponerArticulo(n)])),
  barrios: Object.fromEntries([...nombresBarrio].filter(([c]) => conBarrio.has(c)).map(([c, x]) => [c, [x.nombre, x.municipio]])),
});
console.log(`${conMapa.size} municipios de ${Object.keys(COMUNIDADES).length} comunidades, ${conBarrio.size} barrios, ${barrioDe.size} secciones con barrio`);

/** Columnas pedidas de una tabla .dbf */
function leerDbf(b, campos) {
  const n = b.readUInt32LE(4);
  const inicio = b.readUInt16LE(8);
  const ancho = b.readUInt16LE(10);
  const donde = new Map();
  for (let p = 32, o = 1; b[p] !== 13; p += 32) {
    donde.set(b.toString('latin1', p, p + 11).replace(/\0.*$/, ''), [o, b[p + 16]]);
    o += b[p + 16];
  }
  return Array.from({ length: n }, (_, i) => campos.map((c) => { const [o, l] = donde.get(c); return b.toString('utf8', inicio + i * ancho + o, inicio + i * ancho + o + l).trim(); }));
}
