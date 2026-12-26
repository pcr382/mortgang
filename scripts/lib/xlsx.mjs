// Lector mínimo de .xlsx: va soltando filas mientras descomprime, sin cargar la hoja entera.
// El de SERPAVI ocupa 71 MB y tiene hojas de 36.000 filas por 285 columnas.
import { createInflateRaw } from 'node:zlib';
import { abrirZip } from './zip.mjs';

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
  const zip = abrirZip(buf);
  const crudo = zip.crudo;
  const texto = (nombre) => zip.sacar(nombre).toString('utf8');

  const cadenas = zip.nombres.includes('xl/sharedStrings.xml')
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
