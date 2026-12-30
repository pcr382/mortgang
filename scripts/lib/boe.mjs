// BOE: cuál es la última reforma de la ley de impuestos cedidos de cada comunidad. Las cifras de
// la web se revisan a mano; así, si una ley cambia después, la página avisa sola.

/** Norma consolidada de cada comunidad. Cantabria, Cataluña, Navarra y el País Vasco no la tienen en el BOE. */
export const NORMAS = {
  AN: 'BOE-A-2021-17915', AR: 'BOA-d-2005-90006', AS: 'BOE-A-2015-945', IB: 'BOE-A-2014-6925', CN: 'BOC-j-2009-90008', CL: 'BOCL-h-2013-90254', CM: 'BOE-A-2014-1368',
  EX: 'BOE-A-2018-8159', GA: 'BOE-A-2011-18161', MD: 'BOCM-m-2010-90068', MC: 'BOE-A-2011-10542', RI: 'BOE-A-2017-13750', VC: 'BOE-A-1998-8202',
  CE: 'BOE-A-1993-25359', ML: 'BOE-A-1993-25359',
  // Plan Estatal de Vivienda 2026-2030
  ES: 'BOE-A-2026-8872',
};

const cabecera = { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; actualizador-de-datos)' };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/**
 * «SE MODIFICA determinados preceptos, por Ley 1/2026, de 22 de diciembre» → { ley: 'Ley 1/2026', cambio: '2026-12-22' }.
 * Sirve la más reciente de todas las reformas que el BOE tiene anotadas, aunque aún no las haya pasado al texto.
 */
export function ultimaReforma(posteriores) {
  let ultima;
  for (const { texto = '' } of posteriores) {
    // En la misma anotación puede haber varias leyes
    for (const [, ley, anio, dia, mes, otroAnio] of texto.matchAll(/((?:Ley|Real Decreto-ley|Decreto-ley|Real Decreto|Decreto Legislativo|Orden)(?: Foral| Orgánica)? (?:[A-Z]+\/)?\d+\/(\d{4})), de (\d{1,2}) de ([a-zé]+)(?: de (\d{4}))?/gi)) {
      const m = MESES.indexOf(mes.toLowerCase()) + 1;
      if (!m) continue;
      const cambio = `${otroAnio ?? anio}-${String(m).padStart(2, '0')}-${dia.padStart(2, '0')}`;
      if (!ultima || cambio > ultima.cambio) ultima = { ley, cambio };
    }
  }
  return ultima;
}

async function pedir(id, que) {
  const r = await fetch(`https://www.boe.es/datosabiertos/api/legislacion-consolidada/id/${id}/${que}`, { headers: cabecera, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`BOE: HTTP ${r.status}`);
  return [(await r.json()).data].flat()[0];
}

/** Última reforma de cada norma; si no ha tenido ninguna, la fecha de la propia norma. */
export async function normasBoe() {
  const hechas = new Map();
  for (const id of new Set(Object.values(NORMAS))) {
    const { referencias } = await pedir(id, 'analisis');
    const reforma = ultimaReforma([referencias?.posteriores ?? []].flat().flatMap((p) => p?.posterior ?? []));
    const f = reforma ? undefined : (await pedir(id, 'metadatos')).fecha_disposicion;
    hechas.set(id, { id, ...(reforma ?? { cambio: `${f.slice(0, 4)}-${f.slice(4, 6)}-${f.slice(6)}` }) });
  }
  return Object.fromEntries(Object.entries(NORMAS).map(([c, id]) => [c, hechas.get(id)]));
}
