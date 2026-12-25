// Banco Central Europeo: API pública de datos, sin clave.
// https://data.ecb.europa.eu/help/api/overview
const BASE = 'https://data-api.ecb.europa.eu/service/data/';

/** Convierte el CSV del BCE en filas { clave, periodo, valor }. */
export function leerCsv(texto) {
  const [cabecera, ...lineas] = texto.trim().split(/\r?\n/);
  const cols = cabecera.split(',');
  const iPeriodo = cols.indexOf('TIME_PERIOD');
  const iValor = cols.indexOf('OBS_VALUE');
  if (iPeriodo < 0 || iValor < 0) throw new Error('BCE: ha cambiado el formato');
  return lineas.flatMap((l) => {
    const c = l.split(',');
    const valor = Number(c[iValor]);
    return c[iValor] && Number.isFinite(valor) ? [{ clave: c[0], periodo: c[iPeriodo], valor }] : [];
  });
}

async function serie(clave, parametros) {
  const r = await fetch(`${BASE}${clave}?format=csvdata&detail=dataonly&${parametros}`, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`BCE: HTTP ${r.status} en ${clave}`);
  const filas = leerCsv(await r.text());
  if (!filas.length) throw new Error(`BCE: serie vacía ${clave}`);
  return filas;
}

const redondear = (x) => Math.round(x * 1000) / 1000;

export async function datosBce() {
  const [euribor, oficial, hipotecas, deposito] = await Promise.all([
    // Euríbor a 12 meses, media mensual: el que usan las hipotecas
    serie('FM/M.U2.EUR.RT.MM.EURIBOR1YD_.HSTA', 'startPeriod=1999-01'),
    // Facilidad de depósito: el tipo oficial que hoy marca el paso
    serie('FM/D.U2.EUR.4F.KR.DFR.LEV', 'lastNObservations=1'),
    // Hipotecas nuevas en España: todas (A), a tipo variable (F) y a más de 10 años fijos (P)
    serie('MIR/M.ES.B.A2C.A+F+P.R.A.2250.EUR.N', 'lastNObservations=1'),
    // Lo que pagan los depósitos a un año en España
    serie('MIR/M.ES.B.L22.F.R.A.2250.EUR.N', 'lastNObservations=1'),
  ]);
  const nuevas = (letra) => hipotecas.find((f) => f.clave.includes(`.A2C.${letra}.`))?.valor;
  return {
    euribor: euribor.map((f) => ({ mes: f.periodo, valor: redondear(f.valor) })),
    tipoOficial: oficial[0].valor,
    hipotecasNuevas: { mes: hipotecas[0].periodo, media: nuevas('A'), variable: nuevas('F'), fija: nuevas('P') },
    deposito: { mes: deposito[0].periodo, valor: deposito[0].valor },
  };
}
