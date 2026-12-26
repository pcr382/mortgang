// Datos públicos de cada inmueble en el Catastro: metros, año y uso. No cubre País Vasco ni
// Navarra. https://www.catastro.hacienda.gob.es/ws/Webservices_Libres.pdf
const API = 'https://ovc.catastro.meh.es/OVCServWeb/OVCWcfCallejero/COVCCallejero.svc/json/';

export interface Inmueble {
  /** Referencia catastral, 20 caracteres */
  ref: string;
  /** «Escalera 2, planta 3, puerta B» */
  nombre: string;
  /** m² construidos, con su parte de las zonas comunes salvo que ponga lo contrario */
  metros: number;
  anio?: number;
  /** Código de la planta en el Catastro: «00», «03», «AT»… */
  planta?: string;
  sinComunes?: true;
}
export interface Edificio { viviendas: Inmueble[]; anio?: number }

interface Situacion { es?: string; pt?: string; pu?: string }
interface Debi { luso?: string; sfc?: string; ant?: string }
interface Rc { pc1: string; pc2: string; car: string; cc1: string; cc2: string }
interface Lourb { loint?: Situacion }
interface Dt { locs?: { lous?: { lourb?: Lourb } } }
interface Construccion { lcd?: string; dt?: { lourb?: Lourb }; dfcons?: { stl?: string }; dvcons?: { dtip?: string } }
interface Respuesta {
  consulta_dnprcResult?: {
    lrcdnp?: { rcdnp?: { rc: Rc; dt?: Dt; debi?: Debi }[] };
    bico?: { bi: { idbi: { rc: Rc }; dt?: Dt; debi?: Debi }; lcons?: Construccion[] };
    lerr?: { cod: string; des: string }[];
  };
}

/** Una casa, sin planta ni puerta */
export const ENTERA = 'La vivienda entera';

const PLANTAS: Readonly<Record<string, string>> = {
  '0': 'planta baja', BJ: 'planta baja', BA: 'planta baja', EN: 'entresuelo', PR: 'principal', AT: 'ático', SM: 'semisótano', SS: 'sótano', ST: 'sótano',
};
/** «03» → «planta 3»; «00» → «planta baja» */
export function nombrePlanta(pt: string | undefined): string | undefined {
  if (!pt || pt === 'OD') return undefined; // «OD» y «OS» son «TODOS» partido en dos
  const n = /^\+?\d+$/.test(pt) ? String(Number(pt)) : pt;
  if (/^-\d+$/.test(n)) return `sótano ${n.slice(1)}`;
  return PLANTAS[n] ?? `planta ${n}`;
}

function nombrar(s: Situacion | undefined): string {
  const escalera = s?.es && !['T', '1', 'E'].includes(s.es) ? `escalera ${s.es}` : undefined;
  const planta = nombrePlanta(s?.pt);
  const puerta = s?.pu && s.pu !== 'OS' ? `puerta ${s.pu.replace(/^0+(?=.)/, '')}` : undefined;
  const t = [escalera, planta, puerta].filter(Boolean).join(', ');
  return t ? t[0].toUpperCase() + t.slice(1) : ENTERA;
}

const referencia = (r: Rc) => r.pc1 + r.pc2 + r.car + r.cc1 + r.cc2;
const entero = (t: string | undefined) => { const n = Number(t); return Number.isFinite(n) && n > 0 ? Math.round(n) : 0; };
const anioDe = (t: string | undefined) => { const n = entero(t); return n >= 1000 && n <= 2100 ? n : undefined; };
const poner = (ref: string, s: Situacion | undefined, metros: number, anio: number | undefined): Inmueble => ({
  ref, nombre: nombrar(s), metros, ...(anio && { anio }), ...(nombrePlanta(s?.pt) && { planta: s!.pt }),
});

const orden = new Intl.Collator('es', { numeric: true });

export function leerEdificio(r: Respuesta): Edificio {
  const x = r.consulta_dnprcResult;
  const lista = x?.lrcdnp?.rcdnp;
  let viviendas: Inmueble[] = [];
  if (lista) {
    // Edificio dividido en pisos: aparte van los garajes, trasteros y locales
    viviendas = lista.filter((i) => i.debi?.luso === 'Residencial').map((i) => poner(referencia(i.rc), i.dt?.locs?.lous?.lourb?.loint, entero(i.debi?.sfc), anioDe(i.debi?.ant)));
    // El número de escalera solo se enseña si hay más de una
    const escaleras = new Set(lista.map((i) => i.dt?.locs?.lous?.lourb?.loint?.es).filter(Boolean));
    if (escaleras.size > 1) {
      viviendas = lista.filter((i) => i.debi?.luso === 'Residencial').map((i, k) => {
        const s = i.dt?.locs?.lous?.lourb?.loint;
        const v = viviendas[k];
        return s?.es && ['1', 'E'].includes(s.es) ? { ...v, nombre: `Escalera ${s.es}, ${v.nombre[0].toLowerCase()}${v.nombre.slice(1)}` } : v;
      });
    }
  } else if (x?.bico) {
    const { bi, lcons = [] } = x.bico;
    const ref = referencia(bi.idbi.rc);
    const anio = anioDe(bi.debi?.ant);
    const pisos = lcons.filter((c) => c.lcd === 'VIVIENDA' && /COLECTIVA/i.test(c.dvcons?.dtip ?? ''));
    // Un edificio con un solo dueño: sus metros son los de todo el edificio, así que se miran piso a piso
    if (pisos.length > 1) viviendas = pisos.map((c) => ({ ...poner(ref, c.dt?.lourb?.loint, entero(c.dfcons?.stl), anio), sinComunes: true }));
    else if (bi.debi?.luso === 'Residencial') viviendas = [poner(ref, bi.dt?.locs?.lous?.lourb?.loint, entero(bi.debi.sfc), anio)];
  }
  viviendas = viviendas.filter((v) => v.metros > 0).sort((a, b) => orden.compare(a.nombre.replace('baja', '0'), b.nombre.replace('baja', '0')));
  return { viviendas, ...(viviendas[0]?.anio && { anio: viviendas[0].anio }) };
}

/** Las viviendas de una parcela, por los 14 primeros caracteres de su referencia. */
export async function pedirEdificio(refCatastral: string, signal?: AbortSignal): Promise<Edificio> {
  const r = await fetch(`${API}Consulta_DNPRC?RefCat=${encodeURIComponent(refCatastral.slice(0, 14))}`, { signal: signal ?? AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`Catastro: HTTP ${r.status}`);
  return leerEdificio(await r.json() as Respuesta);
}
