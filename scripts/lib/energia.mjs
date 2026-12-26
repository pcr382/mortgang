// Registro de certificados de eficiencia energética de la Comunidad de Madrid (CC BY 4.0):
// https://datos.comunidad.madrid/dataset/registro_certificados_eficiencia_energetica
// Es el único registro autonómico que da la letra de cada vivienda por referencia catastral
// en ficheros descargables. De cada vivienda se guarda solo la letra y el mes del último.
import { abrirZip } from './zip.mjs';

const CATALOGO = 'https://datos.comunidad.madrid/api/3/action/package_show?id=registro_certificados_eficiencia_energetica';

/** Ficheros publicados y cuándo cambió cada uno */
export async function ficherosEnergia() {
  const r = await fetch(CATALOGO, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`Comunidad de Madrid: HTTP ${r.status}`);
  const { result } = await r.json();
  const lista = result.resources.filter((x) => /^(zip|csv)$/i.test(x.format) && /CEEE/i.test(x.name))
    .map((x) => ({ id: x.id, url: x.url, version: (x.last_modified ?? x.created ?? '').slice(0, 19) }));
  if (lista.length < 4) throw new Error('Comunidad de Madrid: faltan ficheros de certificados');
  return lista;
}

/** Texto de un CSV, sea UTF-8 o el antiguo de Windows */
function aTexto(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); }
}

/** Los CSV que trae una descarga, uno a uno para no tenerlos todos en memoria */
export async function* bajarEnergia({ url }) {
  const r = await fetch(url, { signal: AbortSignal.timeout(300_000) });
  if (!r.ok) throw new Error(`Comunidad de Madrid: HTTP ${r.status} al bajar los certificados`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.readUInt32LE(0) !== 0x04034b50) { yield aTexto(buf); return; }
  const zip = abrirZip(buf);
  for (const n of zip.nombres) if (/\.csv$/i.test(n)) yield aTexto(zip.sacar(n));
}

/** Filas de un CSV separado por «;», con comillas y saltos de línea dentro de ellas */
export function* filasCsv(t) {
  let i = t.charCodeAt(0) === 0xfeff ? 1 : 0;
  let fila = [];
  while (i < t.length) {
    let campo;
    if (t[i] === '"') {
      let j = i + 1;
      campo = '';
      for (;;) {
        const c = t.indexOf('"', j);
        if (c < 0) { campo += t.slice(j); i = t.length; break; }
        campo += t.slice(j, c);
        if (t[c + 1] !== '"') { i = c + 1; break; }
        campo += '"';
        j = c + 2;
      }
    } else {
      let j = i;
      for (let c = t.charCodeAt(j); j < t.length && c !== 59 && c !== 10 && c !== 13; c = t.charCodeAt(++j));
      campo = t.slice(i, j);
      i = j;
    }
    fila.push(campo);
    if (t[i] === ';') { i++; if (i < t.length) continue; }
    while (t[i] === '\r') i++;
    if (t[i] === '\n' || i >= t.length) { i++; yield fila; fila = []; }
  }
}

const letra = (x) => (/^[A-G]$/.test(x?.trim() ?? '') ? x.trim() : '-');

/**
 * Apunta en `registro` (edificio → Map(vivienda → «EE2306»)) el certificado más nuevo de cada
 * vivienda: letra de consumo, letra de emisiones, año y mes. «0000» es el edificio entero.
 */
export function apuntarCertificados(texto, registro, hoy = new Date()) {
  const filas = filasCsv(texto);
  const cabecera = (filas.next().value ?? []).map((x) => x.trim().toLowerCase());
  const [ref, tipo, fecha, consumo, co2] = ['edif_refcat', 'edif_tipo', 'edif_fecha', 'cal_norenovglobal', 'cal_co2global'].map((c) => {
    const i = cabecera.indexOf(c);
    if (i < 0) throw new Error(`Certificados de Madrid: falta la columna ${c}`);
    return i;
  });
  const limite = hoy.getFullYear() * 100 + hoy.getMonth() + 1;
  let leidas = 0;
  for (const f of filas) {
    if (f.length <= Math.max(consumo, co2) || /terciario/i.test(f[tipo])) continue;
    const d = /^\s*\d\d?\/(\d\d)\/(20\d\d)\s*$/.exec(f[fecha]);
    if (!d) continue;
    const cuando = Number(d[2]) * 100 + Number(d[1]);
    const letras = letra(f[consumo]) + letra(f[co2]);
    // La obligación empezó en 2013; una fecha futura es un error al teclear
    if (cuando < 200701 || cuando > limite || Number(d[1]) > 12 || Number(d[1]) < 1 || letras === '--') continue;
    const dato = letras + String(cuando).slice(2);
    // A veces ponen varias referencias en la misma casilla
    for (const rc of f[ref].toUpperCase().split(/[\s,;/]+/)) {
      if (!/^\d{3}[0-9A-Z]{11}(\d{4}[A-Z]{2})?$/.test(rc)) continue;
      const edificio = rc.slice(0, 14);
      const casa = rc.slice(14, 18) || '0000';
      let m = registro.get(edificio);
      if (!m) registro.set(edificio, m = new Map());
      if ((m.get(casa)?.slice(2) ?? '') <= dato.slice(2)) m.set(casa, dato);
      leidas++;
    }
  }
  return leidas;
}

/** registro → {«087»: {«0870621VK4707B»: «0002EE2306…»}}: un fichero por cada tres primeras cifras */
export function repartir(registro) {
  const ficheros = {};
  for (const edificio of [...registro.keys()].sort()) {
    const casas = [...registro.get(edificio)].sort(([a], [b]) => (a < b ? -1 : 1));
    (ficheros[edificio.slice(0, 3)] ??= {})[edificio] = casas.map(([c, d]) => c + d).join('');
  }
  return ficheros;
}

/** Lo contrario de `repartir`, para añadir lo nuevo a lo que ya hay */
export function juntar(fichero, registro) {
  for (const [edificio, t] of Object.entries(fichero)) registro.set(edificio, new Map(t.match(/.{10}/g).map((x) => [x.slice(0, 4), x.slice(4)])));
}

export const contar = (registro) => { let n = 0; for (const m of registro.values()) n += m.size; return n; };

export function validarEnergia(registro, antes) {
  const n = contar(registro);
  if (n < 700_000) throw new Error(`dato sospechoso: solo ${n} viviendas con certificado`);
  if (n < antes) throw new Error(`dato sospechoso: había ${antes} viviendas con certificado y ahora ${n}`);
  const letras = {};
  for (const m of registro.values()) for (const d of m.values()) letras[d[0]] = (letras[d[0]] ?? 0) + 1;
  // La mitad de las viviendas de Madrid tiene una E: si cambiara mucho, algo se lee mal
  if (letras.E / n < 0.3 || letras.E / n > 0.7) throw new Error('dato sospechoso: reparto de letras muy distinto');
}
