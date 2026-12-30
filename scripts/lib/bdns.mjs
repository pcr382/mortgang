// Base de Datos Nacional de Subvenciones: convocatorias de ayudas para comprar la primera
// vivienda, también las de ayuntamientos y diputaciones. No necesita clave.
import { COMUNIDADES } from '../../src/lib/zonas.ts';

const API = 'https://www.infosubvenciones.es/bdnstrans/api/convocatorias';
/** Cuántos meses atrás se miran: casi todas se convocan una vez al año */
const MESES = 15;
/** La búsqueda es por palabras: varias consultas, y después se filtra */
export const BUSQUEDAS = [
  'adquisición vivienda', 'compra vivienda', 'primera vivienda', 'vivienda jóvenes', 'autopromoción vivienda', 'vivienda protegida', 'notaría vivienda', 'opción compra vivienda',
  'emancipación vivienda', 'habitatge adquisició', 'vivenda adquisición', 'hipoteca vivienda',
];

const llano = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');

/** ¿La convocatoria ayuda a alguien a comprar o hacerse su casa? Por el título se descarta casi todo lo demás. */
export function interesa(titulo) {
  const t = llano(titulo);
  if (!/viviend|vivenda|habitatge/.test(t)) return false;
  if (!/adqui|compra|compravent|autopromo|autoconstru|notari|primera viviend|entrada de viviend|hipotec/.test(t)) return false;
  // Alquiler, obras, muebles, y dinero para ayuntamientos o empresas en vez de para personas
  if (/alquil|arrenda|lloguer|alugue/.test(t) && !/opcion de compra|adquisicion|compraventa/.test(t)) return false;
  return !/convenio|nominativ|subv\.? nom|a(l| los?)? (ayuntamiento|ayto|municipio)s?\b|\bayto\b|ajuntaments|a ayuntamientos|diez ayunt|suelo|terreno|solar\b|titularidad municipal|politic|publica\b.{0,20}promoc|empresa municipal|bateri|derribo|dependencias|primera necesidad|suministro|reconstruc|perdida|hundimiento|adaptacion|productos de apoyo|equipa|electrodomes|mobiliario|eficiencia|accesibilidad|desahuci|violencia/.test(t);
}

/** Comunidades a las que afecta: «ES707 - La Palma» → CN. Los códigos son las regiones europeas (NUTS). */
const NUTS = { 11: 'GA', 12: 'AS', 13: 'CB', 21: 'PV', 22: 'NC', 23: 'RI', 24: 'AR', 30: 'MD', 41: 'CL', 42: 'CM', 43: 'EX', 51: 'CT', 52: 'VC', 53: 'IB', 61: 'AN', 62: 'MC', 63: 'CE', 64: 'ML', 70: 'CN' };
export function comunidadesDe(regiones) {
  return [...new Set((regiones ?? []).flatMap((r) => { const c = NUTS[/^ES(\d\d)/.exec(r.descripcion)?.[1]]; return c ? [c] : []; }))];
}

const PEQUENAS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'i', 'a', 'en', 'd', 'l', 'dels', 'des', 'les', 'do', 'da', 'dos', 'das', 'o', 'os', 'as']);
/** «NUCIA, LA» → «La Nucia»; «DIPUTACIÓN PROV. DE JAÉN» → «Diputación Prov. de Jaén» */
export function nombrePropio(t) {
  const [, resto, articulo] = /^(.+), (\p{L}+'?)$/u.exec(t.trim()) ?? [undefined, t.trim()];
  const orden = articulo ? `${articulo} ${resto}` : resto;
  return orden.toLowerCase().split(/\s+/).map((p, i) => (i && PEQUENAS.has(p) ? p : p.replace(/(^|[-/(«'’])(\p{L})/gu, (_, a, l) => a + l.toUpperCase()))).join(' ')
    .replace(/\bProv\./, 'Provincial').replace(/\bde la (Palma|Gomera|Laguna)\b/, 'de La $1');
}

/** «Resolución de 1 de octubre por la que se establecen las bases reguladoras de las ayudas para…» → «Ayudas para…» */
function sinTramite(t) {
  let x = t.replace(/^(resoluci|decreto|orden|acuerdo|extracto|bases)[^]{0,260}?\bque se (establecen|convocan|convoca|aprueban|aprueba|regulan)\b/i, '').replace(/\b(excmo|ilmo)\.? |\bilustre /gi, '').replace(/\.?\s*BDNS:?\s*\d*$/i, '');
  // Se quita de delante todo lo que solo habla del trámite
  for (let antes; antes !== x;) { antes = x; x = x.replace(/^\s*(?:(?:y|e|las|los|la|el|as|os|a|de|del|do|da|para|en|régimen|concurrencia competitiva|materia|anualidad|año|20\d\d)(?![\p{L}\d])\s*)*(?:bases(?: reguladoras| específicas)?|convocatoria(?: pública| abierta)?|concesión(?: directa)?|resolución|decreto)(?!\p{L})[\s,:]*/iu, ''); }
  x = x.replace(/^\s*(?:(?:de|del|do|da|para|las|los|la|el|as|os|a)(?!\p{L})\s*)+/iu, '').replace(/^subv\. /i, 'Subvenciones ');
  return x.length > 15 ? x : t;
}

/** Los títulos vienen en mayúsculas y con erratas de codificación: se dejan como una frase normal. */
export function tituloLegible(t, organismo) {
  let x = t.replace(/\s+/g, ' ').replaceAll('¿', '’').replace(/^x?20\d{8,}\s+/i, '').trim().replace(/[.,;]+$/, '');
  const letras = x.replace(/[^\p{L}]/gu, '');
  if (letras.replace(/[^\p{Lu}]/gu, '').length > letras.length * 0.6) {
    x = x.toLowerCase();
    // Los nombres propios que se conocen: el del organismo y los de las comunidades
    const nombres = [...new Set([nombrePropio(organismo).replace(/^(Diputación|Cabildo Insular|Consell).*? de /, ''), ...Object.values(COMUNIDADES).map((c) => c.nombre)])];
    for (const n of nombres) x = x.replace(new RegExp(`(?<!\\p{L})${n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'gu'), n);
    x = x.replace(/\b(bdns|iprem|ivi)\b/g, (s) => s.toUpperCase());
  }
  x = sinTramite(x).trim().replace(/\p{Lu}{5,}/gu, (p) => p.toLowerCase());
  // La base corta los títulos largos a media palabra
  if (t.length >= 240 && !/[.)\]]$/.test(t)) x = `${x.replace(/[\s,]+\S*$/, '')}…`;
  x = (x[0].toUpperCase() + x.slice(1)).replace(/\. \p{Ll}/gu, (p) => p.toUpperCase()).replace(/\bjovenes\b/g, 'jóvenes').replace(/\bnotaria y\b|\by notaria\b/g, (p) => p.replace('notaria', 'notaría'));
  return x.length > 260 ? `${x.slice(0, 257).replace(/\s+\S*$/, '')}…` : x;
}

const fechaBuena = (x) => (/^20\d\d-\d\d-\d\d$/.test(x ?? '') ? x : undefined);
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** A veces la fecha final está escrita en el texto: «15/12/2026» o «30 de septiembre de 2026». */
export function fechaEnTexto(t) {
  const [, d, m, a] = /^\D{0,40}\b(\d{1,2})(?:\/| de )(\d{1,2}|\p{L}+)(?:\/| de )(20\d\d)\b.{0,3}$/iu.exec(t?.trim() ?? '') ?? [];
  const mes = Number(m) || MES.indexOf(m?.toLowerCase()) + 1;
  return a && mes >= 1 && mes <= 12 && Number(d) <= 31 ? `${a}-${String(mes).padStart(2, '0')}-${d.padStart(2, '0')}` : undefined;
}
const texto = (x) => {
  const t = x?.replace(/\s+/g, ' ').trim().replace(/\p{Lu}{3,}(?:\s+\p{Lu}+)+|\p{Lu}{5,}/gu, (p) => p.toLowerCase()).replace(/\bbop\b/g, 'BOP');
  return t ? (t[0].toUpperCase() + t.slice(1)).slice(0, 220) : undefined;
};

/** Lo que se guarda de cada una */
export function preparar(c, d) {
  const quien = c.nivel1 === 'LOCAL' ? c.nivel2 : c.nivel3 && c.nivel1 !== 'AUTONOMICA' ? c.nivel3 : c.nivel2;
  const zonas = comunidadesDe(d.regiones);
  const hasta = fechaBuena(d.fechaFinSolicitud) ?? fechaEnTexto(d.textFin);
  return {
    id: c.numeroConvocatoria, titulo: tituloLegible(d.descripcion ?? c.descripcion, quien), quien: nombrePropio(quien), nivel: c.nivel1 === 'LOCAL' ? 'local' : c.nivel1 === 'AUTONOMICA' ? 'autonomica' : 'estatal',
    ...(zonas.length && zonas.length < 19 && { zonas }), publicada: c.fechaRecepcion,
    ...(fechaBuena(d.fechaInicioSolicitud) && { desde: d.fechaInicioSolicitud }), ...(hasta && { hasta }),
    ...(!hasta && texto(d.textFin) && { plazo: texto(d.textFin) }),
    ...(d.presupuestoTotal > 0 && { dinero: Math.round(d.presupuestoTotal) }),
  };
}

const esperar = (ms) => new Promise((r) => { setTimeout(r, ms); });
/** De una en una y con pausas: si no, la base responde «429, demasiadas peticiones». */
async function pedir(url) {
  for (let i = 0; ; i++) {
    await esperar(i ? 4000 * i : 400);
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; actualizador-de-datos)', accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
    if (r.ok) return r.json();
    if (i === 3 || (r.status !== 429 && r.status < 500)) throw new Error(`BDNS: HTTP ${r.status}`);
  }
}

export async function convocatoriasVivienda(hoy = new Date()) {
  const desde = new Date(hoy);
  desde.setMonth(desde.getMonth() - MESES);
  const fechaDesde = desde.toISOString().slice(0, 10).split('-').reverse().join('/');
  const vistas = new Map();
  for (const descripcion of BUSQUEDAS) {
    const q = new URLSearchParams({ page: 0, pageSize: 200, descripcion, descripcionTipoBusqueda: 1, vpd: 'GE', order: 'fechaRecepcion', direccion: 'desc', fechaDesde });
    for (const c of (await pedir(`${API}/busqueda?${q}`)).content ?? []) vistas.set(c.numeroConvocatoria, c);
  }
  const lista = [];
  for (const c of [...vistas.values()].filter((x) => interesa(x.descripcion))) {
    const d = await pedir(`${API}?vpd=GE&numConv=${c.numeroConvocatoria}`);
    if (d.tiposBeneficiarios?.some((b) => /^PERSONAS F.SICAS QUE NO/.test(b.descripcion))) lista.push(preparar(c, d));
  }
  lista.sort((a, b) => b.publicada.localeCompare(a.publicada) || b.id.localeCompare(a.id));
  // De las que se repiten cada año, solo la última
  const parecida = (c) => `${c.quien}|${llano(c.titulo).replace(/[^a-z]/g, '').slice(0, 32)}`;
  const claves = lista.map(parecida);
  return lista.filter((_, i) => claves.indexOf(claves[i]) === i);
}
