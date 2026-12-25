// Instituto Nacional de Estadística: API JSON pública (Tempus3), sin clave.
// https://www.ine.es/dyngs/DAB/index.htm?cid=1099
const BASE = 'https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/';

/** Nombre de cada comunidad en el INE → código corto que usa la web. */
export const COMUNIDADES = {
  'Andalucía': 'AN', 'Aragón': 'AR', 'Asturias, Principado de': 'AS', 'Balears, Illes': 'IB', 'Canarias': 'CN',
  'Cantabria': 'CB', 'Castilla - La Mancha': 'CM', 'Castilla y León': 'CL', 'Cataluña': 'CT', 'Comunitat Valenciana': 'VC',
  'Extremadura': 'EX', 'Galicia': 'GA', 'Madrid, Comunidad de': 'MD', 'Murcia, Región de': 'MC',
  'Navarra, Comunidad Foral de': 'NC', 'País Vasco': 'PV', 'Rioja, La': 'RI', 'Ceuta': 'CE', 'Melilla': 'ML',
};

async function tabla(id, n) {
  const r = await fetch(`${BASE}${id}?nult=${n}`, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`INE: HTTP ${r.status} en la tabla ${id}`);
  const series = await r.json();
  if (!Array.isArray(series) || !series.length) throw new Error(`INE: tabla ${id} vacía`);
  return series;
}

const limpio = (s) => s.Nombre.replace(/\s+/g, ' ').trim();

function buscar(series, ...trozos) {
  const s = series.find((x) => trozos.every((t) => limpio(x).includes(t)));
  if (!s?.Data?.length) throw new Error(`INE: no encuentro la serie «${trozos.join(' / ')}»`);
  // El INE da primero el periodo más reciente
  return [...s.Data].sort((a, b) => b.Fecha - a.Fecha);
}

const mes = (d) => `${d.Anyo}-${String(d.FK_Periodo).padStart(2, '0')}`;

export async function datosIne() {
  const [tipos, reparto, plazo, porComunidad, precios] = await Promise.all([
    tabla(24457, 1), tabla(24456, 1), tabla(24458, 1), tabla(76316, 13), tabla(80270, 1),
  ]);
  const valor = (series, ...t) => buscar(series, ...t)[0].Valor;

  const region = (nombre) => {
    const n = buscar(porComunidad, 'Viviendas.', `${nombre}. `, 'Número de hipotecas');
    const importe = buscar(porComunidad, 'Viviendas.', `${nombre}. `, 'Importe de hipotecas');
    return {
      hipotecas: n[0].Valor,
      // El INE da el importe en miles de euros
      importeMedio: Math.round((importe[0].Valor * 1000) / n[0].Valor),
      variacionHipotecas: n[12] ? Math.round((n[0].Valor / n[12].Valor - 1) * 1000) / 10 : null,
      variacionPrecio: valor(precios, `${nombre}. General. Variación anual`),
    };
  };

  const trimestre = buscar(precios, 'Nacional. General. Variación anual')[0];
  const nacionalN = buscar(porComunidad, 'Viviendas.', 'Número de hipotecas. Total Nacional');
  const nacionalImporte = buscar(porComunidad, 'Viviendas.', 'Importe de hipotecas. Total Nacional');
  return {
    nacional: {
      mes: mes(buscar(tipos, 'Viviendas', 'Total.')[0]),
      tipoMedio: valor(tipos, 'Viviendas', 'Mensual. Total.'),
      tipoFijo: valor(tipos, 'Viviendas', 'Mensual. Fijo.'),
      tipoVariable: valor(tipos, 'Viviendas', 'Mensual. Variable.'),
      porcentajeFijo: valor(reparto, 'Viviendas', 'Mensual. Fijo.'),
      plazoMedio: valor(plazo, 'Viviendas'),
      hipotecas: nacionalN[0].Valor,
      importeMedio: Math.round((nacionalImporte[0].Valor * 1000) / nacionalN[0].Valor),
      variacionHipotecas: Math.round((nacionalN[0].Valor / nacionalN[12].Valor - 1) * 1000) / 10,
      variacionPrecio: trimestre.Valor,
    },
    mesHipotecas: mes(nacionalN[0]),
    // En el INE los trimestres son los periodos 19 a 22
    trimestrePrecio: `${trimestre.Anyo}T${trimestre.FK_Periodo - 18}`,
    comunidades: Object.fromEntries(Object.entries(COMUNIDADES).map(([nombre, id]) => [id, region(nombre)])),
  };
}
