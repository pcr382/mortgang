// Estrategias: qué pasa si amortizas, a qué ritmo, y si te conviene más otra hipoteca.
import { centimos, euriborConstante, pagoUnicoProductos, simular, type CaminoEuribor, type Hipoteca, type Resultado } from './motor.ts';

/**
 * Presupuesto mensual total (cuota + seguros + amortización) para terminar en «meses».
 * Devuelve undefined si la cuota normal ya termina antes.
 */
export function presupuestoParaTerminar(h: Hipoteca, euribor: CaminoEuribor, meses: number): { mensual: number; resultado: Resultado } | undefined {
  const sin = { ...h, amortizaciones: [] };
  if (simular(sin, euribor).meses <= meses) return undefined;
  let lo = 0;
  let hi = h.capital * 1.2 + 1000;
  for (let i = 0; i < 40 && hi - lo > 0.01; i++) {
    const x = (lo + hi) / 2;
    if (simular(sin, euribor, { presupuesto: x }).meses <= meses) hi = x;
    else lo = x;
  }
  const mensual = Math.ceil(hi * 100) / 100;
  return { mensual, resultado: simular(sin, euribor, { presupuesto: mensual }) };
}

/** Euríbor constante con el que dos hipotecas cuestan lo mismo pagando igual cada mes. */
export function euriborDeEquilibrio(a: Hipoteca, b: Hipoteca, presupuesto?: number): number | undefined {
  const dif = (e: number) => {
    const c = euriborConstante(e);
    return simular(a, c, { presupuesto }).coste - simular(b, c, { presupuesto }).coste;
  };
  let lo = -0.5;
  let hi = 10;
  const dLo = dif(lo);
  if (Math.sign(dLo) === Math.sign(dif(hi))) return undefined;
  for (let i = 0; i < 30; i++) {
    const x = (lo + hi) / 2;
    if (Math.sign(dif(x)) === Math.sign(dLo)) lo = x;
    else hi = x;
  }
  return (lo + hi) / 2;
}

/** Cuánto se ahorra metiendo una misma cantidad en distintos años. */
export function amortizarSegunAnio(h: Hipoteca, euribor: CaminoEuribor, importe: number, anios: readonly number[]) {
  const base = simular({ ...h, amortizaciones: [] }, euribor);
  const con = (anio: number, modo: 'plazo' | 'cuota') =>
    simular({ ...h, amortizaciones: [{ id: 'x', importe, mes: anio * 12, cadaMeses: 0, modo }] }, euribor);
  return anios
    .filter((a) => a * 12 < base.meses)
    .map((anio) => {
      const p = con(anio, 'plazo');
      const c = con(anio, 'cuota');
      return {
        anio,
        ahorroPlazo: centimos(base.intereses + base.productos - p.intereses - p.productos - p.comisiones),
        mesesMenos: base.meses - p.meses,
        ahorroCuota: centimos(base.intereses - c.intereses - c.comisiones),
        cuotaMenos: centimos((base.filas[anio * 12]?.cuota ?? 0) - (c.filas[anio * 12]?.cuota ?? 0)),
      };
    });
}

/** Deducción por vivienda habitual comprada antes de 2013: 15 % de lo pagado, hasta 9.040 € por persona y año. */
export const DEDUCCION = { porcentaje: 15, base: 9040 } as const;

export interface EntradaAhorro {
  hipoteca: Hipoteca;
  euribor: CaminoEuribor;
  /** Dinero extra que podrías poner cada mes. */
  extra: number;
  /** Rentabilidad anual del ahorro antes de impuestos, en %. */
  rentabilidad: number;
  /** Impuesto sobre los intereses del ahorro, en %. */
  impuesto: number;
  /** Año en el que se comparan las opciones. */
  anios: number;
  /** Personas que aplican la deducción por vivienda habitual (compras anteriores a 2013). */
  deduccion?: number;
}

export interface OpcionAhorro {
  /** Ahorro menos deuda, mes a mes. */
  neto: number[];
  deuda: number;
  ahorro: number;
  /** Lo que devuelve Hacienda por la deducción en ese tiempo. */
  devuelto: number;
  mesFin?: number;
}

/**
 * Tres formas de usar el mismo dinero cada mes:
 * - amortizar: todo el extra va a la hipoteca.
 * - guardar: el extra va a una cuenta o a Letras y la hipoteca sigue su curso.
 * - esperar: se guarda y, al acabar la etapa a tipo fijo, se amortiza todo de golpe.
 */
export function amortizarOAhorrar(e: EntradaAhorro): { amortizar: OpcionAhorro; guardar: OpcionAhorro; esperar?: OpcionAhorro; equilibrio?: number } {
  const h: Hipoteca = { ...e.hipoteca, amortizaciones: [] };
  const base = simular(h, e.euribor);
  const horizonte = Math.min(h.meses, Math.round(e.anios * 12));
  const gasto = (mes: number) => (base.filas[mes - 1]?.cuota ?? 0) + (base.filas[mes - 1]?.productos ?? 0) + e.extra;
  // La rentabilidad es anual (TAE): el impuesto se descuenta cada año y el resto se reinvierte
  const mensual = (rentabilidad: number) => (1 + (rentabilidad * (1 - e.impuesto / 100)) / 100) ** (1 / 12) - 1;
  const r = mensual(e.rentabilidad);

  /** Lleva la cuenta del ahorro a partir de lo que de verdad se pagó cada mes. */
  const contar = (res: Resultado, tasa: number) => {
    const neto: number[] = [];
    let ahorro = 0;
    let devuelto = 0;
    let delAnio = 0;
    for (let mes = 1; mes <= horizonte; mes++) {
      const f = res.filas[mes - 1];
      const pagado = f ? f.cuota + f.productos + f.amortizado + f.comision : 0;
      ahorro = ahorro * (1 + tasa) + gasto(mes) - pagado;
      delAnio += pagado;
      if (mes % 12 === 0 && e.deduccion) {
        const x = (Math.min(delAnio, DEDUCCION.base * e.deduccion) * DEDUCCION.porcentaje) / 100;
        ahorro += x;
        devuelto += x;
        delAnio = 0;
      }
      neto.push(ahorro - (f?.saldo ?? 0));
    }
    return { neto, ahorro, devuelto };
  };

  // Lo que se amortiza en cada mes según el plan; el resto del dinero se guarda
  const recorrer = (plan: (mes: number, disponible: number, ahorro: number) => number): OpcionAhorro & { res: Resultado } => {
    let previsto = 0;
    const res = simular(h, e.euribor, {
      presupuesto: (mes, cuota, productos) => {
        previsto *= 1 + r;
        const disponible = gasto(mes) - cuota - productos;
        const usar = Math.max(0, plan(mes, disponible, previsto));
        previsto += disponible - usar;
        return cuota + productos + usar;
      },
    });
    return {
      ...contar(res, r),
      res,
      deuda: res.filas[horizonte - 1]?.saldo ?? 0,
      mesFin: res.meses <= horizonte && res.meses < base.meses ? res.meses : undefined,
    };
  };

  const amortizar = recorrer((_, disponible) => disponible);
  const guardar = recorrer(() => 0);
  const finFijo = h.tipo === 'mixta' ? h.mesesIniciales + 1 : undefined;
  const esperar = finFijo && finFijo < horizonte
    ? recorrer((mes, disponible, ahorro) => (mes < finFijo ? 0 : mes === finFijo ? disponible + ahorro : disponible))
    : undefined;

  // Rentabilidad con la que amortizar y guardar quedan igual en ese plazo. Los pagos de la
  // hipoteca no dependen de ella, así que basta con rehacer la cuenta del ahorro.
  const ventaja = (rentabilidad: number) => {
    const t = mensual(rentabilidad);
    return contar(amortizar.res, t).neto[horizonte - 1] - contar(guardar.res, t).neto[horizonte - 1];
  };
  let equilibrio: number | undefined;
  if (e.extra > 0 && ventaja(0) > 0 && ventaja(40) < 0) {
    let lo = 0;
    let hi = 40;
    for (let i = 0; i < 40; i++) {
      const x = (lo + hi) / 2;
      if (ventaja(x) > 0) lo = x;
      else hi = x;
    }
    equilibrio = (lo + hi) / 2;
  }

  return { amortizar, guardar, esperar, equilibrio };
}

export interface EntradaCambio {
  /** La hipoteca que ya tienes: capital = lo que debes; meses = los que te quedan. */
  actual: Hipoteca;
  nueva: Hipoteca;
  euribor: CaminoEuribor;
  /** Comisión de tu banco por irte, en % de la deuda. */
  comision: number;
  /** Tasación, notaría y demás gastos del cambio, en euros. */
  gastos: number;
}

export interface ValoracionCambio {
  seguir: Resultado;
  cambiar: Resultado;
  /** Lo que cuesta el cambio el primer día (con la apertura y los pagos únicos de la nueva). */
  gastos: number;
  /** Lo que ahorras hasta terminar de pagar, ya descontados los gastos. */
  ahorro: number;
  /** Primer mes en el que ya has recuperado lo que costó cambiar. */
  recuperas?: number;
}

/** ¿Compensa cambiar la hipoteca que ya tienes por otra? */
export function valorarCambio(e: EntradaCambio): ValoracionCambio {
  // Lo que se paga al firmar va aparte, en los gastos; lo que pagaste por la actual ya no cuenta
  const limpia = (h: Hipoteca): Hipoteca => ({ ...h, tasacion: 0, comisionApertura: 0, amortizaciones: [], vinculaciones: h.vinculaciones.map((v) => ({ ...v, pagoUnico: 0 })) });
  const seguir = simular(limpia(e.actual), e.euribor);
  const cambiar = simular(limpia({ ...e.nueva, capital: e.actual.capital }), e.euribor);
  const gastos = centimos(e.gastos + pagoUnicoProductos(e.nueva) + (e.actual.capital * (e.comision + e.nueva.comisionApertura)) / 100);
  const ahorro = centimos(seguir.coste - cambiar.coste - gastos);

  // Se comparan los costes acumulados (intereses y productos): devolver capital no es un coste
  const coste = (r: Resultado, mes: number) => (r.filas[mes]?.interes ?? 0) + (r.filas[mes]?.productos ?? 0);
  let ventaja = -gastos;
  let recuperas: number | undefined;
  for (let i = 0; i < Math.max(seguir.meses, cambiar.meses); i++) {
    ventaja += coste(seguir, i) - coste(cambiar, i);
    if (ventaja < 0) recuperas = undefined;
    else recuperas ??= i + 1;
  }
  return { seguir, cambiar, gastos, ahorro, recuperas };
}
