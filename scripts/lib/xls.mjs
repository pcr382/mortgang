// Lector mínimo de ficheros .xls (OLE2 + BIFF8), sin dependencias.
// Solo extrae el texto y los números de las celdas, que es lo único que necesita
// la comparativa trimestral del Banco de España.

const LIBRE = 0xfffffffe; // a partir de aquí no hay sector siguiente

/** Extrae un flujo («Workbook») del contenedor OLE2. */
function extraerFlujo(buf, nombres) {
  if (buf.length < 512 || buf.readUInt32BE(0) !== 0xd0cf11e0) throw new Error('No es un fichero .xls válido');
  const tamSector = 1 << buf.readUInt16LE(30);
  const tamMini = 1 << buf.readUInt16LE(32);
  const corteMini = buf.readUInt32LE(56);
  const pos = (s) => (s + 1) * tamSector;

  // Lista de sectores que contienen la FAT (109 en la cabecera y el resto encadenados)
  const difat = [];
  for (let i = 0; i < 109; i++) difat.push(buf.readUInt32LE(76 + i * 4));
  let s = buf.readUInt32LE(68);
  while (s < LIBRE) {
    for (let i = 0; i < tamSector / 4 - 1; i++) difat.push(buf.readUInt32LE(pos(s) + i * 4));
    s = buf.readUInt32LE(pos(s) + tamSector - 4);
  }
  const fat = [];
  for (const f of difat) {
    if (f >= LIBRE) continue;
    for (let i = 0; i < tamSector / 4; i++) fat.push(buf.readUInt32LE(pos(f) + i * 4));
  }

  const cadena = (inicio) => {
    const trozos = [];
    for (let x = inicio, vueltas = 0; x < LIBRE; x = fat[x]) {
      if (x === undefined || ++vueltas > fat.length) throw new Error('Fichero .xls dañado');
      trozos.push(buf.subarray(pos(x), pos(x) + tamSector));
    }
    return Buffer.concat(trozos);
  };

  const dir = cadena(buf.readUInt32LE(48));
  const entradas = [];
  for (let o = 0; o + 128 <= dir.length; o += 128) {
    const largo = dir.readUInt16LE(o + 64);
    if (largo < 2) continue;
    entradas.push({
      nombre: dir.toString('utf16le', o, o + largo - 2),
      inicio: dir.readUInt32LE(o + 116),
      tam: dir.readUInt32LE(o + 120),
    });
  }
  const e = entradas.find((x) => nombres.includes(x.nombre));
  if (!e) throw new Error('El .xls no contiene un libro');
  if (e.tam >= corteMini) return cadena(e.inicio).subarray(0, e.tam);

  // Flujos pequeños: viven dentro del «mini stream» de la entrada raíz
  const mini = cadena(entradas[0].inicio);
  const miniFat = cadena(buf.readUInt32LE(60));
  const trozos = [];
  for (let x = e.inicio; x < LIBRE; x = miniFat.readUInt32LE(x * 4)) trozos.push(mini.subarray(x * tamMini, (x + 1) * tamMini));
  return Buffer.concat(trozos).subarray(0, e.tam);
}

/** Tabla de cadenas compartidas (SST), que puede estar partida en registros CONTINUE. */
function leerSST(partes) {
  const total = partes[0].readUInt32LE(4);
  const cadenas = [];
  let p = 0;
  let o = 8;
  const avanzar = () => { while (o >= partes[p].length && p < partes.length - 1) { o -= partes[p].length; p++; } };
  const saltar = (n) => { o += n; avanzar(); };

  while (cadenas.length < total) {
    avanzar();
    let quedan = partes[p].readUInt16LE(o);
    let marcas = partes[p].readUInt8(o + 2);
    o += 3;
    let formatos = 0;
    let extra = 0;
    if (marcas & 8) { formatos = partes[p].readUInt16LE(o); o += 2; }
    if (marcas & 4) { extra = partes[p].readUInt32LE(o); o += 4; }
    let texto = '';
    while (quedan > 0) {
      if (o >= partes[p].length) { // la cadena sigue en el CONTINUE, que repite el byte de formato
        p++;
        marcas = partes[p].readUInt8(0);
        o = 1;
      }
      const ancho = marcas & 1 ? 2 : 1;
      const n = Math.min(quedan, Math.floor((partes[p].length - o) / ancho));
      if (n <= 0) throw new Error('Tabla de cadenas dañada');
      texto += partes[p].toString(ancho === 2 ? 'utf16le' : 'latin1', o, o + n * ancho);
      o += n * ancho;
      quedan -= n;
    }
    saltar(formatos * 4 + extra);
    cadenas.push(texto);
  }
  return cadenas;
}

function numeroRK(rk) {
  let v;
  if (rk & 2) v = rk >> 2;
  else { const b = Buffer.alloc(8); b.writeInt32LE(rk & ~3, 4); v = b.readDoubleLE(0); }
  return rk & 1 ? v / 100 : v;
}

/** Devuelve [{ nombre, filas: (string|number|undefined)[][] }] */
export function leerXls(buf) {
  const libro = extraerFlujo(buf, ['Workbook', 'Book']);
  const nombres = [];
  const hojas = [];
  let sst = [];
  let hoja = null;
  let nBof = 0;

  for (let o = 0; o + 4 <= libro.length;) {
    const id = libro.readUInt16LE(o);
    const largo = libro.readUInt16LE(o + 2);
    const d = libro.subarray(o + 4, o + 4 + largo);
    o += 4 + largo;
    const poner = (fila, col, valor) => { (hoja.filas[fila] ??= [])[col] = valor; };

    if (id === 0x0809) { // principio de libro (el primero) o de hoja
      if (nBof++ > 0) { hoja = { nombre: nombres[hojas.length] ?? `Hoja ${hojas.length + 1}`, filas: [] }; hojas.push(hoja); }
    } else if (id === 0x0085) {
      const n = d.readUInt8(6);
      nombres.push(d.readUInt8(7) & 1 ? d.toString('utf16le', 8, 8 + n * 2) : d.toString('latin1', 8, 8 + n));
    } else if (id === 0x00fc) {
      const partes = [d];
      while (o + 4 <= libro.length && libro.readUInt16LE(o) === 0x003c) {
        const l = libro.readUInt16LE(o + 2);
        partes.push(libro.subarray(o + 4, o + 4 + l));
        o += 4 + l;
      }
      sst = leerSST(partes);
    } else if (hoja && id === 0x00fd) poner(d.readUInt16LE(0), d.readUInt16LE(2), sst[d.readUInt32LE(6)]);
    else if (hoja && id === 0x0203) poner(d.readUInt16LE(0), d.readUInt16LE(2), d.readDoubleLE(6));
    else if (hoja && id === 0x027e) poner(d.readUInt16LE(0), d.readUInt16LE(2), numeroRK(d.readInt32LE(6)));
    else if (hoja && id === 0x00bd) {
      const fila = d.readUInt16LE(0);
      const col = d.readUInt16LE(2);
      for (let i = 0; 4 + i * 6 + 6 <= d.length - 2; i++) poner(fila, col + i, numeroRK(d.readInt32LE(4 + i * 6 + 2)));
    } else if (hoja && id === 0x0204) {
      const n = d.readUInt16LE(6);
      poner(d.readUInt16LE(0), d.readUInt16LE(2), d.readUInt8(8) & 1 ? d.toString('utf16le', 9, 9 + n * 2) : d.toString('latin1', 9, 9 + n));
    }
  }
  return hojas;
}
