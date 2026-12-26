// Lector mínimo de ficheros .zip: qué hay dentro y cómo sacarlo.
import { inflateRawSync } from 'node:zlib';

/** Devuelve {nombre → contenido comprimido}; `sacar(nombre)` lo descomprime. */
export function abrirZip(buf) {
  // El directorio está al final del fichero
  let fin = buf.length - 22;
  while (fin >= 0 && buf.readUInt32LE(fin) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error('No es un fichero .zip ni .xlsx válido');
  const dentro = new Map();
  let p = buf.readUInt32LE(fin + 16);
  for (let i = buf.readUInt16LE(fin + 10); i > 0; i--) {
    const [largo, extra, nota] = [28, 30, 32].map((o) => buf.readUInt16LE(p + o));
    dentro.set(buf.toString('utf8', p + 46, p + 46 + largo), { inicio: buf.readUInt32LE(p + 42), tamano: buf.readUInt32LE(p + 20), metodo: buf.readUInt16LE(p + 10) });
    p += 46 + largo + extra + nota;
  }
  const crudo = (nombre) => {
    const x = dentro.get(nombre);
    if (!x) throw new Error(`El fichero comprimido no contiene ${nombre}`);
    const o = x.inicio + 30 + buf.readUInt16LE(x.inicio + 26) + buf.readUInt16LE(x.inicio + 28);
    return buf.subarray(o, o + x.tamano);
  };
  const sacar = (nombre) => (dentro.get(nombre)?.metodo === 0 ? crudo(nombre) : inflateRawSync(crudo(nombre)));
  return { nombres: [...dentro.keys()], crudo, sacar };
}
