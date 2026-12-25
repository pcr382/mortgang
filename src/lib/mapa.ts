// Mapas de «Mercado»: descifra los ficheros que prepara scripts/mapas.mjs y hace las cuentas
// de geometría (contornos, qué zona hay en un punto, por qué zonas pasa una calle).

/** [latitud, longitud], como los quiere Leaflet */
export type Punto = [number, number];
/** Una zona: uno o varios polígonos, cada uno con su borde y sus huecos */
export type Forma = Punto[][][];
export type Caja = [Punto, Punto];

export interface MapaCompacto {
  /** Escala x, escala y, origen x, origen y */
  t: number[];
  /** Líneas separadas por puntos; cada una, diferencias en base 64 */
  a: string;
  /** De qué líneas se compone cada zona. −1 es la línea 0 recorrida al revés, −2 la 1… */
  g: Record<string, number[][][]>;
  /** Secciones de cada barrio, en las ciudades que los tienen */
  b?: Record<string, string[]>;
}

export interface Mapa {
  zonas: Map<string, Forma>;
  barrios: Readonly<Record<string, string[]>>;
  /** Borde exterior de un grupo de zonas, sin las líneas que las separan */
  contorno: (ids: Iterable<string>) => Punto[][];
}

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VALOR = new Map([...LETRAS].map((l, i) => [l.charCodeAt(0), i]));

function descifrarLinea(t: string, [ex, ey, ox, oy]: number[]): Punto[] {
  const puntos: Punto[] = [];
  let i = 0;
  const leer = () => {
    let v = 0;
    for (let peso = 1; ; peso *= 32) {
      const d = VALOR.get(t.charCodeAt(i++)) ?? 0;
      v += (d & 31) * peso;
      if (!(d & 32)) return v % 2 ? -(v + 1) / 2 : v / 2;
    }
  };
  for (let x = 0, y = 0; i < t.length;) {
    x += leer();
    y += leer();
    puntos.push([y * ey + oy, x * ex + ox]);
  }
  return puntos;
}

export function descifrar(m: MapaCompacto): Mapa {
  const lineas = m.a.split('.').map((t) => descifrarLinea(t, m.t));
  const anillo = (indices: number[]) => {
    const puntos: Punto[] = [];
    for (const i of indices) {
      const l = i < 0 ? [...lineas[-i - 1]].reverse() : lineas[i];
      // El último punto de una línea es el primero de la siguiente
      for (let k = puntos.length ? 1 : 0; k < l.length; k++) puntos.push(l[k]);
    }
    return puntos;
  };
  return {
    zonas: new Map(Object.entries(m.g).map(([id, poligonos]) => [id, poligonos.map((p) => p.map(anillo))])),
    barrios: m.b ?? {},
    contorno(ids) {
      const veces = new Map<number, number>();
      for (const id of ids) for (const i of (m.g[id] ?? []).flat(2)) { const k = i < 0 ? -i - 1 : i; veces.set(k, (veces.get(k) ?? 0) + 1); }
      return [...veces].filter(([, n]) => n === 1).map(([k]) => lineas[k]);
    },
  };
}

export function cajaDe(formas: Iterable<Punto[]>): Caja {
  let [s, o, n, e] = [90, 180, -90, -180];
  for (const linea of formas) for (const [lat, lon] of linea) { s = Math.min(s, lat); n = Math.max(n, lat); o = Math.min(o, lon); e = Math.max(e, lon); }
  return [[s, o], [n, e]];
}

/** ¿Está el punto dentro? Cuenta cuántos bordes cruza una línea hacia el este. */
export function dentro([lat, lon]: Punto, forma: Forma): boolean {
  let si = false;
  for (const anillo of forma.flat()) {
    for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
      const [a, b] = [anillo[i], anillo[j]];
      if (a[0] > lat !== b[0] > lat && lon < ((b[1] - a[1]) * (lat - a[0])) / (b[0] - a[0]) + a[1]) si = !si;
    }
  }
  return si;
}

/** Un punto que cae seguro dentro de la zona, lo más centrado posible en su trozo más grande. */
export function puntoInterior(forma: Forma): Punto {
  const area = (trozo: Punto[][]) => { const [[s, o], [n, e]] = cajaDe(trozo); return (n - s) * (e - o); };
  const grande = forma.reduce((a, b) => (area(b) > area(a) ? b : a));
  const [[s], [n]] = cajaDe(grande);
  let mejor: { ancho: number; punto: Punto } | undefined;
  for (const parte of [0.5, 0.4, 0.6, 0.3, 0.7, 0.15, 0.85]) {
    const lat = s + (n - s) * parte;
    const cortes: number[] = [];
    for (const anillo of grande) {
      for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
        const [a, b] = [anillo[i], anillo[j]];
        if (a[0] > lat !== b[0] > lat) cortes.push(((b[1] - a[1]) * (lat - a[0])) / (b[0] - a[0]) + a[1]);
      }
    }
    cortes.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cortes.length; i += 2) {
      const ancho = cortes[i + 1] - cortes[i];
      if (!mejor || ancho > mejor.ancho) mejor = { ancho, punto: [lat, (cortes[i] + cortes[i + 1]) / 2] };
    }
  }
  return mejor?.punto ?? forma[0][0][0];
}

/** Buscador de la zona que contiene un punto, descartando antes por su caja. */
export function crearLocalizador(zonas: Iterable<[string, Forma]>): (p: Punto) => string | undefined {
  const lista = [...zonas].map(([id, forma]) => ({ id, forma, caja: cajaDe(forma.flat()) }));
  let ultima: (typeof lista)[number] | undefined;
  const contiene = (z: (typeof lista)[number], p: Punto) => {
    const [[s, o], [n, e]] = z.caja;
    return p[0] >= s && p[0] <= n && p[1] >= o && p[1] <= e && dentro(p, z.forma);
  };
  return (p) => {
    // Los puntos seguidos suelen caer en la misma zona
    if (!ultima || !contiene(ultima, p)) ultima = lista.find((z) => contiene(z, p));
    return ultima?.id;
  };
}

export interface Tramo { id: string; metros: number }

/**
 * Zonas por las que pasa una calle, en el orden en que aparecen, y cuántos metros tocan a cada una.
 * Las secciones censales suelen dividirse por el centro de las calles, así que se mira a los
 * dos lados: cada acera cuenta la mitad.
 */
export function zonasDeCalle(calle: Punto[][], localizar: (p: Punto) => string | undefined, acera = 12): Tramo[] {
  const metros = new Map<string, number>();
  for (const linea of calle) {
    for (let i = 1; i < linea.length; i++) {
      const [a, b] = [linea[i - 1], linea[i]];
      // Grados → metros, en un trozo tan pequeño la Tierra es plana
      const porLon = 111_320 * Math.cos((a[0] * Math.PI) / 180);
      const dx = (b[1] - a[1]) * porLon;
      const dy = (b[0] - a[0]) * 110_950;
      const largo = Math.hypot(dx, dy);
      if (!largo) continue;
      const pasos = Math.max(1, Math.round(largo / 10));
      for (let k = 0; k < pasos; k++) {
        const f = (k + 0.5) / pasos;
        for (const lado of [acera, -acera]) {
          const id = localizar([a[0] + (b[0] - a[0]) * f + ((dx / largo) * lado) / 110_950, a[1] + (b[1] - a[1]) * f - ((dy / largo) * lado) / porLon]);
          if (id) metros.set(id, (metros.get(id) ?? 0) + largo / pasos / 2);
        }
      }
    }
  }
  const total = [...metros.values()].reduce((s, m) => s + m, 0);
  // Fuera las que solo roza en una esquina
  return [...metros].filter(([, m]) => m >= Math.min(15, total * 0.1)).map(([id, m]) => ({ id, metros: Math.round(m) }));
}

/** Punto a mitad de una calle */
export function mitadDe(calle: Punto[][]): Punto {
  const larga = calle.reduce((a, b) => (b.length > a.length ? b : a));
  return larga[Math.floor(larga.length / 2)];
}
