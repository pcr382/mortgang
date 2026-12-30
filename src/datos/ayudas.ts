// Ayudas para comprar vivienda, revisadas a mano en las leyes y en las páginas de cada programa.
// Las convocatorias que se publican durante el año van aparte y se actualizan solas (vivos.ts).

/** Situaciones que abren ayudas o quitan el límite de edad */
export const GRUPOS = {
  hijos: 'Con hijos menores',
  numerosa: 'Familia numerosa',
  monoparental: 'Familia monoparental',
  discapacidad: 'Discapacidad reconocida',
  pueblo: 'Casa en un pueblo pequeño',
  protegida: 'Vivienda protegida',
} as const;
export type Grupo = keyof typeof GRUPOS;

/** Lo que se puede comprobar con cuatro datos; lo demás va escrito en las condiciones. */
export interface Regla {
  /** Edad máxima, incluida */
  edad?: number;
  /** Grupos que no tienen que cumplir la edad */
  o?: readonly Grupo[];
  /** Hay que estar en alguno de estos grupos */
  es?: readonly Grupo[];
  /** Precio máximo de la casa; «tabla»: el de cada comunidad en los avales y el Plan Estatal */
  precio?: number | 'tabla';
  /** Tiene que ser la primera casa */
  primera?: true;
}

export type Clase = 'aval' | 'prestamo' | 'dinero';
export interface Programa {
  id: string;
  zona: string;
  clase: Clase;
  nombre: string;
  que: string;
  para: readonly string[];
  donde: string;
  hasta?: string;
  /** «cerrada»: la última convocatoria ha terminado. «pendiente»: aprobada, pero aún no se puede pedir. «comunidad»: la abre cada una. */
  estado?: 'cerrada' | 'pendiente' | 'comunidad';
  nota?: string;
  url: string;
  regla: Regla;
}

type Tramo = readonly [number, number];
/** Un %, una tabla de tramos (con «unico», un solo tipo para todo el precio) o un descuento sobre el impuesto general. */
export type Tipo = number | { tramos: readonly Tramo[]; unico?: true } | { menos: number };
export interface Rebaja {
  quien: string;
  /** Vivienda usada (ITP) */
  usada?: Tipo;
  /** Vivienda nueva (AJD, que se suma al IVA) */
  nueva?: Tipo;
  si?: string;
  regla: Regla;
}
export interface Deduccion { quien: string; que: string; si?: string; regla?: Regla }

export interface AyudasZona {
  /** Fecha de la última reforma que se tuvo en cuenta: si el BOE anota otra después, la página avisa. */
  revisada?: string;
  ley: { texto: string; url: string };
  rebajas: readonly Rebaja[];
  /** Avisos sobre los impuestos de compra */
  notas?: readonly string[];
  renta: readonly Deduccion[];
}

const SIN = Infinity;
/** Última reforma del Plan Estatal de Vivienda que se tuvo en cuenta */
export const PLAN_REVISADO = '2026-11-04';

/** Precio máximo de la casa en los avales del Estado y en la ayuda para pueblos del Plan Estatal */
export const PRECIO_MAXIMO: Readonly<Record<string, number>> = {
  AN: 225_000, AR: 275_000, AS: 250_000, IB: 275_000, CN: 250_000, CB: 250_000, CL: 250_000, CM: 250_000, CT: 300_000, VC: 250_000,
  EX: 200_000, GA: 250_000, MD: 325_000, MC: 250_000, NC: 300_000, PV: 300_000, RI: 250_000, CE: 250_000, ML: 250_000,
};

/** Ingresos máximos por persona en los avales del Estado, por provincia (desde el 19 de junio de 2026) */
export const INGRESOS_ICO = [
  { limite: 63_000, donde: 'Baleares, Barcelona, Bizkaia, Gipuzkoa, Girona, Madrid, Málaga y Santa Cruz de Tenerife' },
  { limite: 54_600, donde: 'Álava' },
  { limite: 46_200, donde: 'Alicante, Cádiz, Cantabria, Ceuta, Las Palmas, Melilla, Navarra, Pontevedra, Valencia y Zaragoza' },
  { limite: 37_800, donde: 'el resto de provincias' },
] as const;

export const PROGRAMAS: readonly Programa[] = [
  // ── Todo el país ──
  {
    id: 'ico', zona: 'ES', clase: 'aval', nombre: 'Avales del Estado (ICO)',
    que: 'El Estado responde ante el banco por el 20 % del préstamo durante diez años (el 25 % si la casa tiene calificación energética D o mejor). Así el banco puede dejarte hasta el 100 % del precio. Es gratis, pero no es dinero regalado: la deuda es toda tuya.',
    para: [
      'Hasta 35 años quienes compran, o familias con hijos menores a cargo sin límite de edad.',
      'Primera casa, para vivir en ella, y como mucho dos compradores.',
      'Ingresos por persona de hasta 37.800 a 63.000 € al año, según la provincia; algo más si hay hijos.',
      'Patrimonio de hasta 150.000 € por persona, dos años de residencia legal en España y sin impagos.',
      'El aval no cubre los impuestos ni los gastos: ese dinero lo tienes que poner tú.',
    ],
    donde: 'En un banco adherido, al pedir la hipoteca. La firma tiene que ser antes de que acabe el plazo.',
    hasta: '2027-12-31', url: 'https://www.ico.es/web/guest/linea-avales-hipoteca-primera-vivienda',
    regla: { edad: 35, o: ['hijos', 'numerosa', 'monoparental'], precio: 'tabla', primera: true },
  },
  {
    id: 'plan', zona: 'ES', clase: 'dinero', nombre: 'Compra en municipios pequeños (Plan Estatal 2026-2030)',
    que: 'Hasta 15.000 € por casa, sin pasar del 20 % de lo que cuesta. No se devuelve.',
    para: [
      'Hasta 35 años.',
      'Casa en un municipio de hasta 10.000 habitantes, comprada desde el 1 de enero de 2026.',
      'Ingresos de hasta 42.000 € al año; más con discapacidad.',
      'No tener otra casa y vivir en esta al menos cinco años.',
    ],
    donde: 'La convoca cada comunidad cuando quiere y con plazos cortos. Mira más abajo si la tuya la tiene abierta.', estado: 'comunidad',
    url: 'https://www.boe.es/buscar/act.php?id=BOE-A-2026-8872',
    regla: { edad: 35, es: ['pueblo'], precio: 'tabla', primera: true },
  },
  // ── Comunidades ──
  {
    id: 'an-garantia', zona: 'AN', clase: 'aval', nombre: 'Garantía Vivienda Andalucía',
    que: 'La Junta avala la parte de la hipoteca que pasa del 80 %, hasta el 100 % del precio.',
    para: ['Hasta 40 años.', 'Primera casa y vivir en ella al menos dos años.', 'Estar empadronado en Andalucía.', 'Precio de hasta 295.240 €, o 354.288 € con calificación energética A o B.', 'El banco no puede obligarte a contratar otros productos.'],
    donde: 'En un banco colaborador.', url: 'https://www.juntadeandalucia.es/organismos/viviendajuventudyordenaciondelterritorio/areas/vivienda-rehabilitacion/programa-garantia-vivienda.html',
    regla: { edad: 40, precio: 354_288, primera: true },
  },
  {
    id: 'ib-garantia', zona: 'IB', clase: 'aval', nombre: 'Garantía hipotecaria del IBAVI',
    que: 'El Govern garantiza hasta el 20 % del precio para que el banco te preste más del 80 %. Cuesta el 0,5 % de lo garantizado.',
    para: ['Menores de 40 años, familias numerosas o monoparentales y personas con discapacidad. Los demás pueden pedir hasta el 15 %.', 'Cinco años de residencia en las islas.', 'Ingresos de hasta 60.666 € (una persona) o 68.250 € (dos o más).', 'Precio de hasta 382.744 €.'],
    donde: 'En un banco colaborador.', url: 'https://www.caib.es/sites/nova_hipoteca_jove/es/requisitos/',
    regla: { precio: 382_744 },
  },
  {
    id: 'ib-entrada', zona: 'IB', clase: 'dinero', nombre: 'Ayuda para la primera casa',
    que: '10.000 € por casa, que no se devuelven.',
    para: ['Hasta 40 años.', 'Contrato firmado desde el 1 de enero de 2026.', 'Cinco años de residencia; basta con uno de los compradores.', 'Precio de hasta 382.000 € y vivir en ella cinco años.'],
    donde: 'En el Govern, hasta que se acabe el dinero.', url: 'https://laadministracionaldia.inap.es/noticia.asp?id=1267773',
    regla: { edad: 40, precio: 382_000, primera: true },
  },
  {
    id: 'cn-hipoteca', zona: 'CN', clase: 'aval', nombre: 'Hipoteca Joven Canaria',
    que: 'Una garantía pública para poder pedir hasta el 95 % del precio.',
    para: ['Hasta 40 años, o familias con hijos menores.', 'Precio de hasta 250.000 €.', 'Patrimonio de hasta 150.000 €.'],
    donde: 'Aún no hay bancos donde pedirla.', estado: 'pendiente', url: 'https://www.gobiernodecanarias.org/vivienda/destacados/hipoteca_joven_canaria.html',
    regla: { edad: 40, o: ['hijos', 'numerosa', 'monoparental'], precio: 250_000 },
  },
  {
    id: 'cn-compra', zona: 'CN', clase: 'dinero', nombre: 'Subvención de compra para jóvenes',
    que: 'Dinero para pagar parte del precio, que no se devuelve.',
    para: ['Hasta 35 años.', 'Ingresos de hasta 3 veces el IPREM; más para familias numerosas o con discapacidad.', 'Precio de hasta 170.000 €, o 200.000 € para familias numerosas y en las islas no capitalinas.', 'Hipoteca de al menos la mitad del coste y vivir en ella cinco años.'],
    donde: 'En el Gobierno de Canarias, cuando abra otra convocatoria.', estado: 'cerrada', nota: 'La de 2026 se cerró en mayo.', url: 'https://www.gobiernodecanarias.org/vivienda/destacados/Adquisicion_VVDA_J_2026_V2.html',
    regla: { edad: 35, precio: 200_000, primera: true },
  },
  {
    id: 'cb-aval', zona: 'CB', clase: 'aval', nombre: 'Aval para la primera casa (ICAF)',
    que: 'El Gobierno de Cantabria avala el 20 % para que el banco te preste hasta el 100 %.',
    para: ['Hasta 45 años.', 'Primera casa.', 'Ingresos de hasta 50.400 €.', 'Precio de hasta 300.000 €.'],
    donde: 'Información en la Dirección General de Vivienda y en los bancos adheridos.', url: 'https://www.viviendadecantabria.es/',
    regla: { edad: 45, precio: 300_000, primera: true },
  },
  {
    id: 'cl-aval', zona: 'CL', clase: 'aval', nombre: 'Mi primera vivienda',
    que: 'La Junta garantiza el 20 % para que el banco te preste hasta el 100 %.',
    para: ['Hasta 40 años.', 'Primera casa.'],
    donde: 'En un banco colaborador, hasta que se acabe el dinero.', hasta: '2027-12-15', url: 'https://laadministracionaldia.inap.es/noticia.asp?id=1272131',
    regla: { edad: 40, primera: true },
  },
  {
    id: 'cm-acceso', zona: 'CM', clase: 'aval', nombre: 'Acceso joven a la vivienda',
    que: 'La Junta garantiza el 20 % del préstamo y te da una ayuda equivalente a los intereses de esa parte.',
    para: ['Hasta 36 años; basta con que los tenga uno.', 'Precio de hasta 280.000 €.', 'Dos años de empadronamiento, salvo en zonas despobladas.'],
    donde: 'Está aprobado, pero no hemos encontrado la orden que lo abre. Pregunta en la Consejería.', estado: 'pendiente', url: 'https://laadministracionaldia.inap.es/noticia.asp?id=1268081',
    regla: { edad: 36, precio: 280_000, primera: true },
  },
  {
    id: 'ct-emancipacion', zona: 'CT', clase: 'prestamo', nombre: 'Préstamo Emancipación (ICF)',
    que: 'Hasta el 20 % del precio, con un máximo de 50.000 €, prestado al 0 %. Se devuelve cuando acabas de pagar la hipoteca.',
    para: ['De 18 a 40 años y con empadronamiento en Cataluña.', 'Primera casa.', 'Ingresos de hasta unos 83.400 a 86.000 €, según la zona.', 'Cuidado: la casa queda como vivienda protegida para siempre, y eso limita el precio si la vendes.'],
    donde: 'En un banco adherido, junto con la hipoteca.', url: 'https://laadministracionaldia.inap.es/noticia.asp?id=1266239',
    regla: { edad: 40, primera: true },
  },
  {
    id: 'ex-aval', zona: 'EX', clase: 'aval', nombre: 'Aval Joven',
    que: 'La Junta avala el 15 % para que el banco te preste hasta el 95 %.',
    para: ['Hasta 35 años.', 'Primera casa.', 'Precio de hasta 210.000 €, o 252.000 € con calificación energética A o B.'],
    donde: 'En un banco adherido.', nota: 'Está aprobado ampliarlo a los 40 años y a familias numerosas y monoparentales, pero aún no se puede pedir así.', url: 'https://avaljoven.es/',
    regla: { edad: 35, precio: 252_000, primera: true },
  },
  {
    id: 'ex-entrada', zona: 'EX', clase: 'dinero', nombre: 'Ayuda para la entrada de una vivienda protegida nueva',
    que: 'De 3.000 a 9.000 € según los ingresos, y 1.000 € más en algunos casos.',
    para: ['Vivienda protegida nueva.', 'Ingresos dentro de los límites de la vivienda protegida.'],
    donde: 'En la Junta de Extremadura, cuando abra otra convocatoria.', estado: 'cerrada', nota: 'La de 2025-2026 se ha quedado sin dinero.', url: 'https://doe.juntaex.es/pdfs/doe/2025/2120o/25063920.pdf',
    regla: { es: ['protegida'] },
  },
  {
    id: 'ga-aval', zona: 'GA', clase: 'aval', nombre: 'Avales para jóvenes (IGVS)',
    que: 'La Xunta avala el 20 % para que el banco te preste hasta el 100 %.',
    para: ['Menores de 36 años con empadronamiento en Galicia.', 'Ingresos de 16.800 a 46.200 € (hasta 54.600 € entre dos).', 'Precio de hasta 260.000, 210.000 o 180.000 €, según la zona.'],
    donde: 'En el Instituto Galego da Vivenda e Solo, cuando abra otra convocatoria.', estado: 'cerrada', nota: 'La de 2026 se cerró el 30 de octubre. La Xunta ha anunciado que subirá la edad a 45 años.', url: 'https://igvs.xunta.gal/gl/axudas/programa-de-avais-para-adquisicion-de-vivenda-2026-vi402b',
    regla: { edad: 35, precio: 260_000, primera: true },
  },
  {
    id: 'ga-pueblos', zona: 'GA', clase: 'dinero', nombre: 'Compra en municipios de hasta 10.000 habitantes',
    que: 'La versión gallega de la ayuda del Plan Estatal para pueblos.',
    para: ['Menores de 36 años.', 'Ingresos de hasta 4,5 veces el IPREM.'],
    donde: 'En la Xunta, cuando abra otra convocatoria.', estado: 'cerrada', nota: 'La de 2026 se cerró el 16 de noviembre.', url: 'https://www.xunta.gal/dog/Publicados/2026/20260819/AnuncioC3Q2-110826-0002_es.html',
    regla: { edad: 35, es: ['pueblo'], precio: 'tabla', primera: true },
  },
  {
    id: 'md-primera', zona: 'MD', clase: 'aval', nombre: 'Mi Primera Vivienda',
    que: 'La Comunidad garantiza la parte que pasa del 80 %. El banco puede prestarte hasta el 100 % (el 95 % entre los 41 y los 45 años, y el 90 % entre los 46 y los 50).',
    para: ['Hasta 50 años. Las familias numerosas, monoparentales o con hijos menores llegan al 100 %.', 'Primera casa y vivir en ella cinco años.', 'Dos años de residencia legal en Madrid.', 'Precio de hasta 425.000 €.'],
    donde: 'En un banco adherido.', url: 'https://www.comunidad.madrid/servicios/vivienda/mi-primera-vivienda',
    regla: { edad: 50, o: ['hijos', 'numerosa', 'monoparental'], precio: 425_000, primera: true },
  },
  {
    id: 'mc-aval', zona: 'MC', clase: 'aval', nombre: 'Aval Joven (ICREF)',
    que: 'La Región avala el 20 % para que el banco te preste hasta el 100 %.',
    para: ['Hasta 40 años.', 'Ingresos de hasta 45.360 €.', 'Precio de hasta 220.000 €.'],
    donde: 'En un banco adherido.', hasta: '2026-12-31', nota: 'El plazo publicado acababa el 31 de diciembre de 2026. Pregunta si lo han prorrogado.', url: 'https://www.borm.es/services/anuncio/844469/pdf',
    regla: { edad: 40, precio: 220_000, primera: true },
  },
  {
    id: 'nc-protegida', zona: 'NC', clase: 'dinero', nombre: 'Subvención por comprar vivienda protegida',
    que: 'El 16, el 12 o el 7 % del precio, según los ingresos; más para familias numerosas.',
    para: ['Vivienda protegida nueva, hasta 90 m².', 'Ingresos dentro de los límites.'],
    donde: 'En el Gobierno de Navarra.', url: 'https://www.navarra.es/es/vivienda/subvenciones-por-la-compra-de-vivienda-protegida',
    regla: { es: ['protegida'] },
  },
  {
    id: 'nc-usada', zona: 'NC', clase: 'dinero', nombre: 'Compra de vivienda usada en pueblos',
    que: 'Una subvención por comprar una casa usada en un municipio de hasta 5.000 habitantes.',
    para: ['Menores de 35 años.', 'Se pide antes de firmar la escritura.', 'Hay que mantener la casa diez años.'],
    donde: 'En el Gobierno de Navarra.', url: 'https://www.navarra.es/es/tramites/on/-/line/subvencion-por-la-compra-de-vivienda-usada-para-menores-de-35-anos',
    regla: { edad: 34, es: ['pueblo'] },
  },
  {
    id: 'pv-gazteaval', zona: 'PV', clase: 'aval', nombre: 'Gazteaval',
    que: 'El Gobierno Vasco avala la parte de la hipoteca que pasa del 80 %, hasta el 100 % del precio.',
    para: ['Menores de 40 años.', 'Primera casa.', 'Ingresos de hasta 50.400 € (una persona) o 86.400 € (dos).', 'Precio de hasta 340.000 €.'],
    donde: 'En un banco adherido.', url: 'https://www.euskadi.eus/bopv2/datos/2025/08/2503402a.pdf',
    regla: { edad: 39, precio: 340_000, primera: true },
  },
  {
    id: 'ri-avala', zona: 'RI', clase: 'aval', nombre: 'AvaLa Rioja',
    que: 'El Gobierno avala la parte que pasa del 80 %, hasta el 100 % del precio. Sin comisiones y sin límite de ingresos.',
    para: ['Menores de 35 años; basta con uno de los compradores.', 'Primera casa.', 'Precio de hasta 300.000 €.'],
    donde: 'Con la aprobación del banco, se pide el certificado al IRVI.', hasta: '2028-12-30', url: 'https://laadministracionaldia.inap.es/noticia.asp?id=1257305',
    regla: { edad: 34, precio: 300_000, primera: true },
  },
  {
    id: 'vc-ivf', zona: 'VC', clase: 'aval', nombre: 'Garantías del IVF para comprar vivienda',
    que: 'La Generalitat garantiza la parte de la hipoteca que pasa del 80 %, hasta el 100 % del precio. No tiene coste.',
    para: ['Hasta 50 años.', 'Dos años de residencia en la Comunitat, o cinco en total a lo largo de la vida.', 'No tener otra casa, con algunas excepciones.', 'Precio de hasta 351.000 €. Vale nueva, usada, libre o protegida.'],
    donde: 'Primero consigue la oferta de un banco colaborador y después pídelo en la web del IVF.', url: 'https://prestamos.ivf.es/prestamos/programa-garantias-compra-vivienda',
    regla: { edad: 50, precio: 351_000 },
  },
  {
    id: 'vc-pueblos', zona: 'VC', clase: 'dinero', nombre: 'Compra en municipios de hasta 10.000 habitantes',
    que: 'La versión valenciana de la ayuda del Plan Estatal para pueblos.',
    para: ['Hasta 35 años.', 'Las mismas condiciones de ingresos y precio que la del Estado.'],
    donde: 'En la Generalitat, cuando abra otra convocatoria.', estado: 'cerrada', nota: 'La de 2026 se cerró el 4 de noviembre.', url: 'https://dogv.gva.es/datos/2026/10/06/pdf/2026_31267_es.pdf',
    regla: { edad: 35, es: ['pueblo'], precio: 'tabla', primera: true },
  },
];

const HACIENDA = 'https://www.hacienda.gob.es/SGFAL/FinanciacionTerritorial/Autonomica/Capitulo-IV-Tributacion-Autonomica-2026.pdf';
const boe = (id: string) => `https://www.boe.es/buscar/act.php?id=${id}`;
const FAMILIAS = ['numerosa', 'monoparental'] as const;
const VASCO: readonly Deduccion[] = [
  { quien: 'Quien compra su vivienda habitual', que: 'El 18 % del capital y los intereses que pagas, hasta 1.530 € al año y 36.000 € en total.', si: 'Base de hasta 68.000 €, con alguna ampliación según el territorio.' },
  { quien: 'Menores de 36 años y familias numerosas', que: 'El 23 %, hasta 1.955 € al año. El año de la compra no hay límite anual.', regla: { edad: 35, o: ['numerosa'] } },
  { quien: 'Menores de 36 años en municipios de Álava de menos de 4.000 habitantes', que: 'El 25 %, hasta 2.346 € al año.', regla: { edad: 35, es: ['pueblo'] } },
];
const MITAD_CIUDAD: AyudasZona = {
  revisada: '2026-11-24', ley: { texto: 'Ley del impuesto', url: boe('BOE-A-1993-25359') }, rebajas: [],
  notas: ['El 3 % en vivienda usada ya incluye la rebaja del 50 % que tienen Ceuta y Melilla.'], renta: [],
};

export const AYUDAS: Readonly<Record<string, AyudasZona>> = {
  AN: {
    revisada: '2026-12-23', ley: { texto: 'Ley 5/2026, en el BOJA', url: 'https://www.juntadeandalucia.es/boja/2026/525/1' },
    rebajas: [
      { quien: 'Cualquiera', usada: 6, nueva: 1, regla: { precio: 200_000 } },
      { quien: 'Menores de 35 años', usada: 3.5, nueva: 0.3, regla: { edad: 34, precio: 200_000 } },
      { quien: 'Familias numerosas o con discapacidad', usada: 3.5, nueva: 0.1, regla: { es: ['numerosa', 'discapacidad'], precio: 300_000 } },
      { quien: 'Casas en municipios con problemas de despoblación', usada: 3.5, nueva: 0.3, si: 'También para víctimas de violencia doméstica o del terrorismo, en cualquier municipio.', regla: { es: ['pueblo'], precio: 200_000 } },
    ],
    notas: ['Si la casa cuesta más que el límite, se paga el impuesto general por todo el precio.'],
    renta: [{ quien: 'Menores de 35 años o vivienda protegida', que: 'El 6 % de lo que pagas por tu casa.', si: 'Bases de hasta 25.000 €, o 30.000 € en declaración conjunta.', regla: { edad: 34, o: ['protegida'] } }],
  },
  AR: {
    revisada: '2026-12-22', ley: { texto: 'Ley 1/2026, en el BOA', url: 'https://www.boe.es/ccaa/boa/2026/250/d00001-00207.pdf' },
    rebajas: [
      { quien: 'Familias numerosas', usada: { menos: 50 }, nueva: { menos: 70 }, si: 'Renta de la familia de hasta 55.000 €, y 6.000 € más por cada hijo de más. La casa anterior se vende en dos años.', regla: { es: ['numerosa'] } },
      { quien: 'Menores de 36 años en su primera casa', nueva: { menos: 50 }, regla: { edad: 35, precio: 225_000, primera: true } },
      { quien: 'Personas con una discapacidad del 65 %', nueva: { menos: 50 }, si: 'También para mujeres víctimas de violencia de género.', regla: { es: ['discapacidad'], precio: 225_000 } },
      { quien: 'Menores de 35 años o con una discapacidad del 65 %', usada: { menos: 12.5 }, si: 'También para mujeres víctimas de violencia de género.', regla: { edad: 34, o: ['discapacidad'], precio: 100_000 } },
    ],
    renta: [{ quien: 'Menores de 36 años en pueblos de menos de 3.000 habitantes', que: 'El 5 % de lo que pagas, o el 7,5 % donde hay riesgo de despoblación.', si: 'Bases de hasta 21.000 €, o 35.000 € en declaración conjunta.', regla: { edad: 35, es: ['pueblo'] } }],
  },
  AS: {
    revisada: '2026-12-28', ley: { texto: 'Ley 10/2026, en el BOPA', url: 'https://miprincipado.asturias.es/bopa/2026/12/31/2026-10969.pdf' },
    rebajas: [
      { quien: 'Primera casa, a cualquier edad', usada: { tramos: [[150_000, 0], [SIN, 8]] }, nueva: { tramos: [[150_000, 0], [SIN, 1.2]] }, si: 'No haber tenido otra casa y vivir en ella al menos tres años. Los primeros 150.000 € no pagan nada.', regla: { precio: 300_000, primera: true } },
      { quien: 'Primera casa y además hasta 35 años, familia numerosa o monoparental', usada: { tramos: [[150_000, 0], [SIN, 6]] }, nueva: { tramos: [[150_000, 0], [SIN, 1.2]] }, regla: { edad: 35, o: FAMILIAS, precio: 300_000, primera: true } },
      { quien: 'Hasta 35 años, familias numerosas o monoparentales y zonas rurales en riesgo', usada: { tramos: [[150_000, 4], [SIN, 6]], unico: true }, si: 'También para mujeres víctimas de violencia de género.', regla: { edad: 35, o: [...FAMILIAS, 'pueblo'] } },
    ],
    notas: ['Por una segunda casa se paga más: el 10 % si pasas a tener dos, el 12 % con tres y el 14 % con cuatro o más.'],
    renta: [
      { quien: 'Primera casa, a cualquier edad', que: 'Hasta 5.000 € el año de la compra y hasta 1.000 € cada año después.', si: 'Bases de hasta 36.750 €, o 54.000 € en declaración conjunta. Entre esas cifras y 50.000 o 73.500 €, la mitad.', regla: { primera: true } },
      { quien: 'Hasta 35 años', que: 'El 5 % de lo que pagas; el 10 % en concejos en riesgo de despoblación. No se suma a la anterior por el mismo dinero.', si: 'Bases de hasta 35.000 €, o 45.000 € en declaración conjunta.', regla: { edad: 35, precio: 250_000 } },
    ],
  },
  IB: {
    revisada: '2026-06-11', ley: { texto: 'Ley de tributos cedidos, en el BOE', url: boe('BOE-A-2014-6925') },
    rebajas: [
      { quien: 'Quien no tiene otra casa', usada: { tramos: [[270_151.2, 4], [SIN, 8]] }, nueva: { tramos: [[270_151.2, 1], [SIN, 1.5]] }, si: 'Precio de hasta 331.859 € en Mallorca y Menorca, y 378.211 € en Ibiza y Formentera.', regla: { precio: 378_211, primera: true } },
      { quien: 'Menores de 36 años en su primera casa, familias numerosas o monoparentales y personas con discapacidad', usada: { tramos: [[270_151.2, 2], [SIN, 8]] }, nueva: { tramos: [[270_151.2, 0.5], [SIN, 1.5]] }, si: 'Con los mismos precios máximos; más para algunas familias numerosas.', regla: { edad: 35, o: [...FAMILIAS, 'discapacidad'], precio: 378_211, primera: true } },
      { quien: 'Menores de 30 años y personas con una discapacidad del 33 %', usada: 0, nueva: 0, si: 'Con los mismos precios máximos, tres años de residencia, primera casa y una hipoteca de al menos el 60 % de la tasación.', regla: { edad: 29, o: ['discapacidad'], precio: 378_211, primera: true } },
    ],
    notas: ['El Govern anunció más rebajas para 2027, pero a 31 de diciembre de 2026 no estaban aprobadas.'],
    renta: [],
  },
  CN: {
    revisada: '2026-07-27', ley: { texto: 'Ley de tributos cedidos, en el BOE', url: boe('BOC-j-2009-90008') },
    rebajas: [
      { quien: 'Quien no tiene otra casa, o la vende en dos años', usada: 5, regla: { precio: 200_000 } },
      { quien: 'Hasta 40 años', usada: 4, si: 'Renta de hasta 46.455 €, y 6.825 € más por cada persona a cargo.', regla: { edad: 40, precio: 200_000 } },
      { quien: 'Familias numerosas o monoparentales y personas con una discapacidad del 65 %', usada: 1, nueva: 0.4, si: 'Renta de hasta 46.455 €, y más por cada hijo o persona a cargo.', regla: { es: [...FAMILIAS, 'discapacidad'] } },
      { quien: 'Vivienda protegida que sea tu primera casa', usada: 0, regla: { es: ['protegida'], primera: true } },
    ],
    notas: ['En vivienda nueva el IGIC general es del 7 %, pero hay tipos más bajos para la vivienda habitual. Pide la cifra exacta a la promotora.'],
    renta: [
      { quien: 'Quien compra su vivienda habitual', que: 'Del 3,5 al 5,5 % de lo que pagas, según la renta y la edad, sobre un máximo de 6.000 € al año.', si: 'Renta de hasta 46.455 €.' },
    ],
  },
  CB: {
    ley: { texto: 'Resumen de Hacienda (2026)', url: HACIENDA },
    rebajas: [
      { quien: 'Cualquiera', usada: { tramos: [[300_000, 7], [SIN, 9]] }, nueva: 1, regla: {} },
      { quien: 'Menores de 40 años, familias numerosas o monoparentales, discapacidad, vivienda protegida y pueblos en riesgo de despoblación', usada: 4, nueva: 0.1, regla: { edad: 39, o: [...FAMILIAS, 'discapacidad', 'protegida', 'pueblo'] } },
      { quien: 'Personas con una discapacidad del 65 %', usada: 3, nueva: 0.05, regla: { es: ['discapacidad'] } },
    ],
    notas: ['Si vas a reformar la casa nada más comprarla, puedes pagar el 5 %. Las obras tienen que costar al menos el 25 % del precio.'],
    renta: [
      { quien: 'Menores de 36 años', que: 'El 15 % de lo que pagas, sobre un máximo de 9.000 € al año, el año de la compra y los dos siguientes.', si: 'Bases de hasta 22.946 €, o 31.485 € en declaración conjunta. Hay un proyecto para subir la edad a 40 años.', regla: { edad: 35 } },
      { quien: 'Menores de 36 años que ahorran para comprar', que: 'El 15 % de lo que metes en una cuenta ahorro vivienda, sobre un máximo de 6.000 € al año.', regla: { edad: 35, primera: true } },
    ],
  },
  CM: {
    revisada: '2026-12-03', ley: { texto: 'Ley 10/2026, en el DOCM', url: 'https://www.boe.es/ccaa/docm/2026/236/q42191-42240.pdf' },
    rebajas: [
      { quien: 'Primera casa, a cualquier edad', usada: 6, nueva: 0.75, si: 'Pedir una hipoteca de más de la mitad del precio.', regla: { precio: 240_000, primera: true } },
      { quien: 'Familias numerosas o monoparentales y personas con una discapacidad del 65 %', usada: 5, nueva: 0.5, si: 'También con hipoteca de más de la mitad del precio.', regla: { es: [...FAMILIAS, 'discapacidad'], precio: 240_000 } },
      { quien: 'Menores de 36 años en su primera casa', usada: 3, nueva: 0.25, si: 'También con hipoteca de más de la mitad del precio.', regla: { edad: 35, precio: 240_000, primera: true } },
    ],
    notas: ['En zonas despobladas hay tipos aún más bajos: del 3 al 5 %.'],
    renta: [
      { quien: 'Casa en zonas rurales', que: 'El 15 % de lo que pagas, sobre un máximo de 12.000 € al año y 240.000 € en total.', regla: { es: ['pueblo'] } },
      { quien: 'Menores de 36 años que ahorran para comprar', que: 'El 15 % de lo que metes en una cuenta ahorro vivienda, hasta 750 € al año y 3.000 € en total.', si: 'Bases de hasta 27.000 €, o 36.000 € en declaración conjunta.', regla: { edad: 35, primera: true } },
      { quien: 'Menores de 40 años con hipoteca variable', que: 'De 100 a 150 € al año por los intereses.', si: 'Bases de hasta 34.020 €, o 45.360 € en declaración conjunta.', regla: { edad: 39, primera: true } },
    ],
  },
  CL: {
    revisada: '2026-12-23', ley: { texto: 'Ley 1/2026, en el BOCYL', url: 'https://www.boe.es/ccaa/bocl/2026/249/h00006-00103.pdf' },
    rebajas: [
      { quien: 'Menores de 36 años (todos los compradores), familias numerosas, discapacidad del 65 % y vivienda protegida', usada: 3.75, nueva: 0.5, si: 'También para víctimas de violencia contra la mujer.', regla: { edad: 35, o: ['numerosa', 'discapacidad', 'protegida'] } },
      { quien: 'Casa en un pueblo, a cualquier edad', usada: 0.01, nueva: 0.01, si: 'Municipios de hasta 20.000 habitantes, o de hasta 3.000 si están a menos de 30 km de la capital.', regla: { es: ['pueblo'], precio: 200_000 } },
    ],
    renta: [
      { quien: 'Menores de 40 años que ahorran para comprar', que: 'El 15 % de lo que metes en una cuenta ahorro vivienda, hasta 1.500 € al año durante cinco años.', si: 'También vale lo que pagas a la promotora mientras construye.', regla: { edad: 39, primera: true } },
      { quien: 'Menores de 36 años en un pueblo', que: 'El 15 % de lo que pagas por una casa nueva o muy reformada, hasta 1.500 € al año.', regla: { edad: 35, es: ['pueblo'], precio: 200_000, primera: true } },
    ],
  },
  CT: {
    ley: { texto: 'Resumen de Hacienda (2026)', url: HACIENDA },
    rebajas: [
      { quien: 'Hasta 35 años, familias numerosas o monoparentales y personas con discapacidad', usada: 5, si: 'Bases de hasta 36.000 €, y 14.000 € más por cada hijo de más. También para víctimas de violencia machista.', regla: { edad: 35, o: [...FAMILIAS, 'discapacidad'] } },
      { quien: 'Vivienda protegida', usada: 7, nueva: 0.1, regla: { es: ['protegida'] } },
      { quien: 'Familias con hijos de hasta 16 años en un municipio rural', usada: 4, si: 'Bases de hasta 36.000 €. El 3 % en los municipios de atención especial.', regla: { es: ['pueblo'] } },
    ],
    renta: [{ quien: 'Familias con hijos de hasta 16 años en un municipio rural', que: 'El 15 % de lo que pagas (el 20 % en los de atención especial), sobre un máximo de 6.000 € al año durante quince años.', si: 'Bases de hasta 36.000 € e hijos escolarizados allí.', regla: { es: ['pueblo'] } }],
  },
  EX: {
    revisada: '2026-08-03', ley: { texto: 'Ley de tributos cedidos, en el BOE', url: boe('BOE-A-2018-8159') },
    rebajas: [
      { quien: 'Cualquiera', usada: 7, nueva: 0.5, si: 'Bases de hasta 30.000 €, o 55.000 € en declaración conjunta.', regla: { precio: 200_000 } },
      { quien: 'Menores de 36 años, familias numerosas, discapacidad del 65 % y pueblos de menos de 3.000 habitantes', usada: 4, si: 'Con los mismos límites de renta.', regla: { edad: 35, o: ['numerosa', 'discapacidad', 'pueblo'], precio: 200_000 } },
      { quien: 'Vivienda protegida', usada: 4, nueva: 0.1, si: 'Con los mismos límites de renta.', regla: { es: ['protegida'], precio: 200_000 } },
    ],
    notas: ['Los presupuestos de 2027, aprobados en diciembre, bajan el 4 % al 3,5 %. A 31 de diciembre aún no habían salido en el boletín: comprueba si ya se aplica.'],
    renta: [
      { quien: 'Menores de 36 años', que: 'El 25 % de los intereses de la hipoteca, hasta 1.000 € al año.', si: 'Bases de hasta 30.000 €, o 55.000 € en declaración conjunta.', regla: { edad: 35 } },
      { quien: 'Casa en un pueblo de menos de 3.000 habitantes', que: 'El 10 % de lo que pagas, sobre un máximo de 9.040 € al año.', regla: { es: ['pueblo'] } },
      { quien: 'Menores de 36 años con vivienda protegida', que: 'El 6 % de lo que pagas, o el 10 % en pueblos de menos de 3.000 habitantes.', regla: { edad: 35, es: ['protegida'] } },
    ],
  },
  GA: {
    revisada: '2026-12-28', ley: { texto: 'Ley 8/2026, en el DOG', url: 'https://www.xunta.gal/dog/Publicados/2026/20261231/AnuncioC3B0-231226-0002_es.html' },
    rebajas: [
      { quien: 'Cualquiera', usada: 7, nueva: 1, si: 'Ni la casa ni tu patrimonio pasan de 240.000 €, y 30.000 € más por cada miembro de la familia.', regla: { precio: 360_000 } },
      { quien: 'Menores de 36 años y familias monoparentales', usada: 3, nueva: 0.5, si: 'Con los mismos límites de precio y patrimonio.', regla: { edad: 35, o: ['monoparental'], precio: 360_000 } },
      { quien: 'Familias numerosas', usada: 3, nueva: 0.5, si: 'Precio y patrimonio de hasta 400.000 €, y 50.000 € más por cada miembro de más.', regla: { es: ['numerosa'], precio: 500_000 } },
      { quien: 'Personas con una discapacidad del 65 %', usada: 3, nueva: 0.5, regla: { es: ['discapacidad'] } },
      { quien: 'Zonas poco pobladas', usada: 6, si: 'El 5 % si cumples los límites de precio y patrimonio. Los menores de 36 años, las familias numerosas y los demás grupos anteriores no pagan nada.', regla: { es: ['pueblo'] } },
      { quien: 'Vivienda protegida nueva', nueva: 0, regla: { es: ['protegida'] } },
    ],
    notas: ['En vivienda nueva, el AJD sube del 1,2 al 1,5 % si la casa cuesta más de 350.000 € o si ya tienes otra.'],
    renta: [{ quien: 'Casa en una «aldea modelo»', que: 'El 15 % de lo que pagas, sobre un máximo de 9.000 €.', regla: { es: ['pueblo'] } }],
  },
  MD: {
    revisada: '2026-12-28', ley: { texto: 'Ley 12/2026, en el BOCM', url: 'https://www.boe.es/ccaa/bocm/2026/311/m00010-00999.pdf' },
    rebajas: [
      { quien: 'Menores de 40 años', usada: 4, nueva: 0.4, si: 'Vivir en ella tres años y, si tienes otra vivienda habitual, venderla en dos.', regla: { edad: 39, precio: 450_000 } },
      { quien: 'Familias numerosas', usada: 4, nueva: { menos: 95 }, si: 'Vender la casa anterior en dos años.', regla: { es: ['numerosa'] } },
      { quien: 'Cualquiera', usada: { menos: 10 }, nueva: { menos: 10 }, regla: { precio: 250_000 } },
      { quien: 'Menores de 35 años en municipios de menos de 2.500 habitantes', usada: 0, nueva: 0, regla: { edad: 34, es: ['pueblo'], precio: 250_000 } },
    ],
    notas: ['Estas rebajas no se suman: se elige una.', 'En vivienda nueva, el AJD general también baja con el precio: 0,4 % hasta 120.000 € y 0,5 % hasta 180.000 €.'],
    renta: [
      { quien: 'Menores de 30 años', que: 'El 25 % de los intereses de la hipoteca, hasta 1.031 € al año.', regla: { edad: 29 } },
      { quien: 'Al nacer o adoptar un hijo', que: 'El 10 % del precio de la casa repartido en diez años, hasta 1.546 € al año.', regla: { es: ['hijos', ...FAMILIAS] } },
      { quien: 'Menores de 35 años en municipios de menos de 2.500 habitantes', que: 'El 10 % del precio en diez años, hasta 1.546 € al año, y 1.000 € por mudarte.', regla: { edad: 34, es: ['pueblo'] } },
      { quien: 'Con hipoteca variable, si suben los intereses', que: 'El 25 % de la subida, hasta 300 € al año.', regla: { precio: 390_000 } },
    ],
  },
  MC: {
    revisada: '2025-07-23', ley: { texto: 'Ley de tributos cedidos, en el BOE', url: boe('BOE-A-2011-10542') },
    rebajas: [
      { quien: 'Hasta 40 años', usada: 3, nueva: 0.1, si: 'Base de menos de 40.000 €.', regla: { edad: 40 } },
      { quien: 'Familias numerosas en su primera casa', usada: 3, nueva: 0.1, si: 'Bases de menos de 44.000 €, y 6.000 € más por cada hijo de más.', regla: { es: ['numerosa'], primera: true } },
      { quien: 'Personas con una discapacidad del 65 %', usada: 3, nueva: 0.1, si: 'Base de menos de 40.000 €.', regla: { es: ['discapacidad'] } },
      { quien: 'Vivienda protegida de régimen especial', usada: 4, regla: { es: ['protegida'] } },
    ],
    renta: [
      { quien: 'Hasta 40 años, en vivienda nueva', que: 'El 5 % de lo que pagas, hasta 300 € al año.', si: 'Base de menos de 40.000 €.', regla: { edad: 40 } },
      { quien: 'Familias numerosas', que: 'El 10 % de lo que pagas (el 15 % las de categoría especial), sobre un máximo de 5.000 € al año.', regla: { es: ['numerosa'] } },
    ],
  },
  NC: {
    ley: { texto: 'Ley Foral 22/2026, en el BON', url: 'https://bon.navarra.es/es/anuncio/-/texto/2026/263/1' },
    rebajas: [
      { quien: 'Quien no tiene más del 35 % de otra casa', usada: 3, si: 'Precio de hasta 250.000 €, o 350.000 € en las zonas declaradas tensionadas.', regla: { precio: 350_000 } },
      { quien: 'Lo mismo, en un municipio en riesgo de despoblación', usada: 2, si: 'Con los mismos precios máximos.', regla: { es: ['pueblo'], precio: 350_000 } },
    ],
    notas: ['Quien ya tiene tres casas o más paga del 8 al 15 %.'],
    renta: [{ quien: 'Menores de 35 años en su primera casa', que: 'El 15 % de lo que pagas, sobre un máximo de 15.000 € al año y 90.000 € en total.', si: 'Rentas de hasta 45.000 €, o 65.000 € entre toda la familia. Vivir en ella diez años y comprarla entre 2027 y 2031.', regla: { edad: 34, precio: 300_000, primera: true } }],
  },
  PV: {
    ley: { texto: 'Resumen de las normas de Bizkaia y Álava', url: 'https://www.garrigues.com/sites/default/files/noticias/files/garrigues-bizkaia-y-alava-normas-forales-para-la-revision-fiscal-de-sus-sistemas-tributarios.pdf' },
    rebajas: [{ quien: 'Quien no tiene otra casa en el municipio, o la vende en dos años', usada: 2.5, si: 'En viviendas de tamaño limitado: cada diputación pone sus metros y sus reglas.', regla: {} }],
    renta: VASCO,
  },
  RI: {
    revisada: '2025-12-29', ley: { texto: 'Ley de tributos cedidos, en el BOE', url: boe('BOE-A-2017-13750') },
    rebajas: [
      { quien: 'Menores de 40 años en su primera casa', usada: 4, regla: { edad: 39, primera: true } },
      { quien: 'Lo mismo, en los municipios pequeños de la lista oficial', usada: 3, regla: { edad: 39, es: ['pueblo'], primera: true } },
      { quien: 'Familias numerosas y personas con una discapacidad del 33 %', usada: 5, nueva: 0.1, si: 'Las numerosas pueden bajar al 3 % si compran poco después de nacer un hijo y ganan poco.', regla: { es: ['numerosa', 'discapacidad'] } },
      { quien: 'Vivienda protegida que sea tu primera casa', usada: 5, si: 'Bases de hasta 18.030 €, o 30.050 € en declaración conjunta.', regla: { es: ['protegida'], primera: true } },
    ],
    renta: [
      { quien: 'Menores de 36 años', que: 'El 15 % de lo que pagas, sobre un máximo de 9.000 € al año.', si: 'Bases de hasta 18.030 €, o 30.050 € en declaración conjunta.', regla: { edad: 35 } },
      { quien: 'Casa en un municipio pequeño', que: 'El 5 % de lo que pagas, hasta 452 € al año.', regla: { es: ['pueblo'] } },
    ],
  },
  VC: {
    revisada: '2026-07-31', ley: { texto: 'Ley de tributos cedidos, en el BOE', url: boe('BOE-A-1998-8202') },
    rebajas: [
      { quien: 'Cualquiera, en vivienda nueva', nueva: 0.1, regla: {} },
      { quien: 'Menores de 35 años en su primera casa', usada: { tramos: [[180_000, 6], [SIN, 8]], unico: true }, si: 'Bases de hasta 30.000 €, o 47.000 € en declaración conjunta.', regla: { edad: 34, primera: true } },
      { quien: 'Familias numerosas o monoparentales', usada: { tramos: [[180_000, 3], [SIN, 4]], unico: true }, si: 'Con los mismos límites de renta. También para mujeres víctimas de violencia de género.', regla: { es: FAMILIAS } },
      { quien: 'Personas con una discapacidad del 65 %', usada: { tramos: [[180_000, 3], [SIN, 4]], unico: true }, si: 'O del 33 % si es intelectual o mental.', regla: { es: ['discapacidad'] } },
      { quien: 'Vivienda protegida', usada: { tramos: [[180_000, 6], [SIN, 8]], unico: true }, si: 'En las de régimen especial, el 3 o el 4 %.', regla: { es: ['protegida'], primera: true } },
    ],
    renta: [
      { quien: 'Hasta 35 años en su primera casa', que: 'El 5 % de lo que pagas, sin contar los intereses.', si: 'Con límite de renta.', regla: { edad: 35, primera: true } },
      { quien: 'Personas con una discapacidad del 65 %', que: 'El 5 % de lo que pagas, sin contar los intereses.', si: 'O del 33 % si es intelectual o mental. Con límite de renta.', regla: { es: ['discapacidad'] } },
      { quien: 'Con hipoteca variable, si suben los intereses', que: 'La mitad de la subida, hasta 100 €.' },
    ],
  },
  CE: MITAD_CIUDAD,
  ML: MITAD_CIUDAD,
};
