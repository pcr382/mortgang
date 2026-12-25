// Lector mínimo de .xlsx: va soltando filas mientras descomprime, sin cargar la hoja entera.
// El de SERPAVI ocupa 71 MB y tiene hojas de 36.000 filas por 285 columnas.
import { createInflateRaw, inflateRawSync } from 'node:zlib';

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const sinEntidades = (s) => s.replace(/&(amp|lt|gt|quot|apos|#(\d+)|#x([0-9a-f]+));/gi, (_, a, d, h) => (
  d ? String.fromCodePoint(Number(d)) : h ? String.fromCodePoint(parseInt(h, 16)) : ENTIDADES[a.toLowerCase()]));

/** «AB12» → 27 */
function columna(ref) {
  let n = 0;
  for (let i = 0; i < ref.length; i++) n = n * 26 + ref.charCodeAt(i) - 64;
  return n - 1;
}

export function abrirXlsx(buf) {
  // Directorio del .zip: está al final del fichero
  let fin = buf.length - 22;
  while (fin >= 0 && buf.readUInt32LE(fin) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error('No es un fichero .xlsx');
  const dentro = new Map();
  let p = buf.readUInt32LE(fin + 16);
  for (let i = buf.readUInt16LE(fin + 10); i > 0; i--) {
    const [largo, extra, nota] = [28, 30, 32].map((o) => buf.readUInt16LE(p + o));
    dentro.set(buf.toString('utf8', p + 46, p + 46 + largo), { inicio: buf.readUInt32LE(p + 42), tamano: buf.readUInt32LE(p + 20) });
    p += 46 + largo + extra + nota;
  }
  const crudo = (nombre) => {
    const x = dentro.get(nombre);
    if (!x) throw new Error(`El .xlsx no contiene ${nombre}`);
    const o = x.inicio + 30 + buf.readUInt16LE(x.inicio + 26) + buf.readUInt16LE(x.inicio + 28);
    return buf.subarray(o, o + x.tamano);
  };
  const texto = (nombre) => inflateRawSync(crudo(nombre)).toString('utf8');

  const cadenas = dentro.has('xl/sharedStrings.xml')
    ? [...texto('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => sinEntidades([...m[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((t) => t[1]).join('')))
    : [];
  const rutas = new Map([...texto('xl/_rels/workbook.xml.rels').matchAll(/<Relationship [^>]*>/g)].map(([r]) => [/Id="([^"]+)"/.exec(r)[1], /Target="([^"]+)"/.exec(r)[1]]));
  /** Nombre de cada hoja, en orden → ruta dentro del fichero */
  const hojas = [...texto('xl/workbook.xml').matchAll(/<sheet [^>]*>/g)].map(([s]) => ({
    nombre: sinEntidades(/name="([^"]*)"/.exec(s)[1]),
    ruta: `xl/${rutas.get(/r:id="([^"]+)"/.exec(s)[1]).replace(/^\/?(xl\/)?/, '')}`,
  }));

  /** Llama a «alLeer» con cada fila, como lista de valores (la columna A es la 0). */
  async function filas(ruta, alLeer) {
    const flujo = createInflateRaw();
    flujo.end(crudo(ruta));
    flujo.setEncoding('utf8');
    const celda = /<c r="([A-Z]+)\d+"(?:[^>]*?t="(\w+)")?[^>]*?>(?:<f[^>]*>[^<]*<\/f>|<f[^>]*\/>)?<v>([^<]*)<\/v>/g;
    let resto = '';
    for await (const trozo of flujo) {
      resto += trozo;
      let i;
      while ((i = resto.indexOf('</row>')) >= 0) {
        const fila = [];
        for (const [, ref, tipo, valor] of resto.slice(0, i).matchAll(celda)) {
          fila[columna(ref)] = tipo === 's' ? cadenas[Number(valor)] : tipo === 'str' ? sinEntidades(valor) : Number(valor);
        }
        resto = resto.slice(i + 6);
        alLeer(fila);
      }
    }
  }
  return { hojas, filas };
}
