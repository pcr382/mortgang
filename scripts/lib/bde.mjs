// Banco de España: «Comisiones y tipos de interés de los servicios financieros más frecuentes».
// Cada trimestre, cada entidad declara el tipo y la TAE de su hipoteca más habitual
// (Circular 5/2012, anejo 1). No hay API: se sigue el mismo recorrido que hace la web
// pública y se lee el fichero que ofrece su botón «Exportar comparación a Excel».
import { leerXls } from './xls.mjs';

const BASE = 'https://app.bde.es/csfwciu/';
const OPERACION = 'becsfwciu_LanzadorCompararEntidadesSFF';
export const FUENTE_BDE = 'https://app.bde.es/csfwciu/csfwciuias/pub/InicioMenuWeb2.html';

/** Tipos de entidad que pueden dar hipotecas. */
const TIPOS = { BP: 'banco', CA: 'caja', CC: 'cooperativa', SECC: 'sucursal', EFC: 'financiera' };
const EPIGRAFE_HIPOTECAS = 'A01';

const dato = (xml, nombre) => xml.match(new RegExp(`<Dato Nombre="${nombre}">([^<]*)</Dato>`))?.[1] ?? '';

/** Una sesión con la aplicación: guarda las cookies y el paso en el que está. */
class Sesion {
  #cookies = new Map();
  #paso = '';
  #ruta = '';
  #id = '';

  async pedir(url, cuerpo) {
    let destino = url;
    let metodo = cuerpo === undefined ? 'GET' : 'POST';
    let body = cuerpo || undefined;
    for (let i = 0; i < 8; i++) {
      const headers = {};
      if (this.#cookies.size) headers.cookie = [...this.#cookies].map(([k, v]) => `${k}=${v}`).join('; ');
      if (body) headers['content-type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
      const r = await fetch(destino, { method: metodo, body, headers, redirect: 'manual', signal: AbortSignal.timeout(30_000) });
      for (const c of r.headers.getSetCookie()) {
        const par = c.split(';')[0];
        const p = par.indexOf('=');
        this.#cookies.set(par.slice(0, p), par.slice(p + 1));
      }
      if (r.status >= 300 && r.status < 400) {
        destino = new URL(r.headers.get('location'), destino).href;
        metodo = 'GET';
        body = undefined;
        continue;
      }
      if (!r.ok) throw new Error(`Banco de España: HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    }
    throw new Error('Banco de España: demasiadas redirecciones');
  }

  #leer(xml) {
    this.#paso = dato(xml, 'flowExecutionKey');
    this.#ruta = dato(xml, 'flowUrl');
    this.#id = xml.match(/<IdUnico>([^<]+)/)?.[1] ?? this.#id;
    // La pantalla inicial trae avisos de validación inofensivos: solo cuentan los errores graves
    const error = this.#ruta.includes('PInfoError') || dato(xml, 'sevError') === 'C' ? dato(xml, 'descError') || 'error interno' : '';
    if (!this.#paso || error) throw new Error(`Banco de España: ${error || 'respuesta inesperada'}`);
    return xml;
  }

  async abrir() {
    return this.#leer((await this.pedir(`${BASE}InicioXml?IdOperacion=${OPERACION}`, '')).toString('utf8'));
  }

  async evento(nombre, campos = {}) {
    const cuerpo = new URLSearchParams({ ...campos, IdOperacion: OPERACION, _eventId: nombre, IdUnico: this.#id, idioma: 'es', paisIdioma: '' });
    const url = `${BASE}${this.#ruta.replace(/\/Entrada$/, `/${nombre}`)}?execution=${this.#paso}`;
    return this.#leer((await this.pedir(url, cuerpo.toString())).toString('utf8'));
  }

  fichero(nombre) {
    return this.pedir(`${BASE}gestiondeficheros/${this.#id}/${nombre}`);
  }
}

/** Descarga el Excel de hipotecas de todas las entidades de un tipo. */
async function descargar(tipo) {
  const s = new Sesion();
  const inicio = await s.abrir();
  const periodo = inicio.match(/<Dato Nombre="valor">(20\d\d\/\d)</)?.[1];
  if (!periodo) throw new Error('Banco de España: no encuentro el trimestre');
  const listas = { _$ListaEntidadesSeleccionadas: 'empty', _$ListaServiciosSeleccionados: 'empty', fechaComparacion: periodo };
  const entidad = { tipo_entidad: tipo, entidad_seleccionada: '', nombre_entidad: '', _$listaEntidadesSeleccionadas: 'empty' };
  const servicio = { epigrafe_seleccionado: EPIGRAFE_HIPOTECAS, _$listaServiciosSeleccionados: 'empty' };

  await s.evento('SeleccionarEntidad', listas);
  await s.evento('Buscar', entidad);
  await s.evento('SeleccionarTodas', entidad);
  await s.evento('SeleccionarServicio', listas);
  await s.evento('Buscar', servicio);
  await s.evento('SelTodosServicios', servicio);
  const listo = await s.evento('ExportarExcel', listas);
  const nombre = dato(listo, 'Fichero');
  await s.evento('muestraFicheroIAS');
  return { periodo, xls: await s.fichero(nombre.replaceAll('.', '_')) };
}

/** «2,41» → 2.41; «*» (no practicado) → null */
export function numero(x) {
  if (typeof x === 'number') return x;
  const t = String(x ?? '').trim();
  return /^-?\d+(\.\d{3})*(,\d+)?$/.test(t) ? Number(t.replaceAll('.', '').replace(',', '.')) : null;
}

const CONCEPTOS = {
  'Tipo de interés anual modal': 'tipo',
  'Diferencial sobre el Euribor': 'diferencial',
  'Comisión de apertura': 'apertura',
  'TAE(%)': 'tae',
};

/** Convierte la hoja del Banco de España en una lista de entidades con sus hipotecas. */
export function leerComparativa(filas, clase) {
  const iCodigos = filas.findIndex((f) => f?.some((c) => /^\d{4}$/.test(String(c ?? ''))));
  if (iCodigos < 0) throw new Error('Banco de España: ha cambiado el formato de la tabla');
  const columnas = filas[iCodigos].flatMap((c, i) => (/^\d{4}$/.test(String(c ?? '')) ? [i] : []));
  const entidades = new Map(columnas.map((c) => [c, {
    codigo: String(filas[iCodigos][c]), nombre: String(filas[iCodigos + 1][c] ?? '').trim(), clase, fija: null, variable: null,
  }]));

  let producto = null;
  for (const f of filas.slice(iCodigos + 2)) {
    if (!f) continue;
    const titulo = String(f[0] ?? '').trim();
    if (titulo) producto = /tipo de interés fijo/.test(titulo) ? 'fija' : /tipo de interés variable/.test(titulo) ? 'variable' : null;
    const concepto = f.slice(1, columnas[0]).find((c) => typeof c === 'string' && c.trim())?.trim() ?? '';
    const clave = Object.entries(CONCEPTOS).find(([k]) => concepto.startsWith(k))?.[1];
    if (!producto || !clave) continue;
    for (const [c, e] of entidades) {
      const v = numero(f[c]);
      if (v !== null) (e[producto] ??= {})[clave] = v;
    }
  }
  return [...entidades.values()].filter((e) => e.fija?.tae !== undefined || e.variable?.tae !== undefined);
}

export async function hipotecasPorEntidad() {
  // Una sesión por tipo de entidad, en paralelo: la web no deja comparar todas a la vez
  const partes = await Promise.all(Object.entries(TIPOS).map(async ([tipo, clase]) => {
    const { periodo, xls } = await descargar(tipo);
    return { periodo, entidades: leerComparativa(leerXls(xls)[0].filas, clase) };
  }));
  const entidades = partes.flatMap((p) => p.entidades).sort((a, b) => a.codigo.localeCompare(b.codigo));
  return { periodo: partes[0].periodo, fuente: FUENTE_BDE, entidades };
}
