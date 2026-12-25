// Motor de cálculo de hipotecas (sistema francés).
// No depende de React ni del navegador: se puede probar con «npm test».
//
// Convenciones:
// - Los tipos de interés van en porcentaje anual (2,5 significa 2,5 %).
// - Los meses se cuentan desde 1 (primera cuota).
// - Cuotas e intereses se redondean al céntimo cada mes, como hace un banco. Los seguros
//   se reparten entre 12 sin redondear, para que el total del año sea exacto.
// - El Euríbor aplicado en cada revisión es el del propio mes de la revisión
//   (los contratos suelen usar el de uno o dos meses antes).

export type TipoHipoteca = 'fija' | 'variable' | 'mixta';
export type ModoAmortizacion = 'plazo' | 'cuota';

export interface Vinculacion {
  id: string;
  nombre: string;
  /** Puntos que resta al interés (0,30 = 0,30 puntos porcentuales). */
  bonificacion: number;
  /** Lo que cuesta al año (0 si es gratis, como domiciliar la nómina). */
  costeAnual: number;
  /** Lo que se paga una sola vez, al firmar (una prima única, por ejemplo). */
  pagoUnico?: number;
  activa: boolean;
}

export interface Amortizacion {
  id: string;
  importe: number;
  /** El importe es lo que pongo en total ese mes (cuota, seguros y comisión incluidos): se amortiza lo que sobra. */
  total?: boolean;
  /** Mes en el que se hace (o empieza). */
  mes: number;
  /** 0 = una sola vez; 1 = cada mes; 12 = cada año… */
  cadaMeses: number;
  /** Último mes en el que se repite; sin valor, hasta terminar de pagar. */
  hastaMes?: number;
  modo: ModoAmortizacion;
}

export interface Hipoteca {
  tipo: TipoHipoteca;
  capital: number;
  meses: number;
  /** Interés del préstamo (fija) o de la primera etapa (mixta y variable), sin bonificar. */
  tin: number;
  /** Mixta: meses a tipo fijo. Variable: meses con el tipo de salida. No se usa en la fija. */
  mesesIniciales: number;
  /** Primeros meses en los que solo se pagan intereses. */
  mesesCarencia?: number;
  /** Lo que se suma al Euríbor en la etapa variable, sin bonificar. */
  diferencial: number;
  /** Cada cuántos meses se revisa la etapa variable. */
  revisionMeses: number;
  vinculaciones: Vinculacion[];
  amortizaciones: Amortizacion[];
  /** Porcentajes. */
  comisionApertura: number;
  comisionAmortFijo: number;
  comisionAmortVariable: number;
  /** Meses durante los que se cobra la comisión de la etapa variable. */
  mesesComisionVariable: number;
  tasacion: number;
}

export interface Fila {
  mes: number;
  tin: number;
  cuota: number;
  interes: number;
  principal: number;
  amortizado: number;
  comision: number;
  productos: number;
  saldo: number;
}

export interface Resultado {
  filas: Fila[];
  meses: number;
  cuotaInicial: number;
  cuotaMaxima: number;
  /** Primera vez que la cuota cambia sola: por una revisión o por acabarse la carencia. */
  primerCambio?: { mes: number; cuota: number };
  intereses: number;
  amortizado: number;
  comisiones: number;
  productos: number;
  /** Lo que se paga al firmar: comisión de apertura, tasación y pagos únicos de los productos. */
  iniciales: number;
  /** Todo lo que pagas además de devolver el capital. */
  coste: number;
}

/** Euríbor (en %) que se aplicaría en cada mes del préstamo. */
export type CaminoEuribor = (mes: number) => number;

export const euriborConstante = (valor: number): CaminoEuribor => () => valor;

/** Repite un trozo real de la historia; al acabarse los datos, mantiene el último. */
export function euriborHistorico(serie: readonly { mes: string; valor: number }[], inicio: string): CaminoEuribor {
  const i0 = Math.max(0, serie.findIndex((p) => p.mes >= inicio));
  return (mes) => serie[Math.min(i0 + mes - 1, serie.length - 1)]?.valor ?? 0;
}

/**
 * Redondeo al céntimo, con el medio céntimo hacia arriba. El ordenador guarda 545,675 como
 * 545,67499…, así que se le suma una pizca para que no lo redondee hacia abajo.
 */
export const centimos = (x: number): number => (Math.sign(x) * Math.round(Math.abs(x) * 100 + 1e-6)) / 100 || 0;

/** Cuota del sistema francés. */
export function cuotaFrancesa(capital: number, tin: number, meses: number): number {
  if (meses <= 0) return capital;
  const i = tin / 1200;
  if (Math.abs(i) < 1e-9) return capital / meses;
  return (capital * i) / (1 - (1 + i) ** -meses);
}

/** Meses que hacen falta para devolver un capital pagando una cuota dada. */
export function mesesNecesarios(capital: number, tin: number, cuota: number): number {
  const i = tin / 1200;
  if (Math.abs(i) < 1e-9) return Math.ceil(capital / cuota - 1e-6);
  const x = 1 - (capital * i) / cuota;
  if (x <= 0) return Infinity;
  return Math.ceil(-Math.log(x) / Math.log(1 + i) - 1e-6);
}

export function bonificacionActiva(h: Pick<Hipoteca, 'vinculaciones'>): number {
  return h.vinculaciones.reduce((s, v) => s + (v.activa ? v.bonificacion : 0), 0);
}

export function costeProductosAnual(h: Pick<Hipoteca, 'vinculaciones'>): number {
  return h.vinculaciones.reduce((s, v) => s + (v.activa ? v.costeAnual : 0), 0);
}

/** Lo que cuestan al firmar los productos que se pagan de una sola vez. */
export function pagoUnicoProductos(h: Pick<Hipoteca, 'vinculaciones'>): number {
  return h.vinculaciones.reduce((s, v) => s + (v.activa ? v.pagoUnico ?? 0 : 0), 0);
}

/** ¿El mes pertenece a la etapa a tipo fijo? */
export function esTramoFijo(h: Hipoteca, mes: number): boolean {
  return h.tipo === 'fija' || (h.tipo === 'mixta' && mes <= h.mesesIniciales);
}

/** Interés (%) que se aplica en un mes, ya bonificado. Nunca baja de 0. */
export function tinDelMes(h: Hipoteca, mes: number, euribor: CaminoEuribor): number {
  const bon = bonificacionActiva(h);
  if (h.tipo === 'fija' || mes <= h.mesesIniciales) return Math.max(0, h.tin - bon);
  const desde = h.mesesIniciales + 1;
  const revision = desde + Math.floor((mes - desde) / h.revisionMeses) * h.revisionMeses;
  return Math.max(0, euribor(revision) + h.diferencial - bon);
}

/**
 * Comisión (%) por amortizar antes de tiempo en un mes. A tipo fijo, la ley baja el máximo
 * del 2 % al 1,5 % a partir del año 11; una comisión mayor del 2 % se deja como está.
 */
export function comisionDelMes(h: Hipoteca, mes: number): number {
  if (esTramoFijo(h, mes)) return mes > 120 && h.comisionAmortFijo <= 2 ? Math.min(h.comisionAmortFijo, 1.5) : h.comisionAmortFijo;
  return mes <= h.mesesComisionVariable ? h.comisionAmortVariable : 0;
}

/** Máximo legal de esa comisión (Ley 5/2019, art. 23), en %. */
export function limiteLegalComision(h: Hipoteca, mes: number): number {
  if (esTramoFijo(h, mes)) return mes <= 120 ? 2 : 1.5;
  if (mes <= 36) return 0.25;
  return mes <= 60 ? 0.15 : 0;
}

function amortizacionDelMes(a: Amortizacion, mes: number): boolean {
  if (a.importe <= 0 || mes < a.mes) return false;
  if (a.cadaMeses <= 0) return mes === a.mes;
  if (a.hastaMes !== undefined && mes > a.hastaMes) return false;
  return (mes - a.mes) % a.cadaMeses === 0;
}

export interface OpcionesSimulacion {
  /**
   * Presupuesto mensual total (cuota + seguros + amortización + comisión). Lo que sobra
   * tras pagar la cuota y los seguros se amortiza cada mes reduciendo plazo.
   */
  presupuesto?: number | ((mes: number, cuota: number, productos: number) => number);
}

export function simular(h: Hipoteca, euribor: CaminoEuribor, op: OpcionesSimulacion = {}): Resultado {
  const filas: Fila[] = [];
  const productosMes = costeProductosAnual(h) / 12;
  const iniciales = centimos((h.capital * h.comisionApertura) / 100 + h.tasacion + pagoUnicoProductos(h));

  let saldo = centimos(h.capital);
  let quedan = Math.max(1, Math.round(h.meses));
  const carencia = Math.min(Math.max(0, Math.round(h.mesesCarencia ?? 0)), quedan - 1);
  let tin = NaN;
  let cuota = 0;
  let cuotaInicial = 0;
  let cuotaMaxima = 0;
  let primerCambio: Resultado['primerCambio'];

  for (let mes = 1; saldo > 0 && quedan > 0; mes++) {
    const t = tinDelMes(h, mes, euribor);
    const revisa = t !== tin;
    tin = t;
    const interes = centimos((saldo * tin) / 1200);
    if (mes <= carencia) cuota = interes;
    else if (revisa || mes === carencia + 1) cuota = centimos(cuotaFrancesa(saldo, tin, quedan));
    if (mes === 1) cuotaInicial = cuota;
    else if (revisa || (carencia > 0 && mes === carencia + 1)) primerCambio ??= { mes, cuota };
    cuotaMaxima = Math.max(cuotaMaxima, cuota);

    // La última cuota ajusta los céntimos que falten
    const pago = quedan === 1 || saldo + interes <= cuota ? centimos(saldo + interes) : cuota;
    const principal = centimos(pago - interes);
    saldo = centimos(saldo - principal);
    quedan--;

    let amortizado = 0;
    let comision = 0;
    const pct = comisionDelMes(h, mes);
    const amortizar = (importe: number, modo: ModoAmortizacion) => {
      const x = centimos(Math.min(importe, saldo));
      if (x <= 0) return;
      saldo = centimos(saldo - x);
      amortizado = centimos(amortizado + x);
      comision = centimos(comision + (x * pct) / 100);
      if (saldo <= 0) return;
      if (mes < carencia) {
        // En carencia no hay cuota que mantener: se toma la que tocaría al acabarla
        const falta = carencia - mes;
        if (modo === 'plazo') quedan = Math.min(quedan, falta + mesesNecesarios(saldo, tin, cuotaFrancesa(saldo + x, tin, quedan - falta)));
      } else if (modo === 'cuota') cuota = centimos(cuotaFrancesa(saldo, tin, quedan));
      else quedan = Math.min(quedan, mesesNecesarios(saldo, tin, mes === carencia ? cuotaFrancesa(saldo + x, tin, quedan) : cuota));
    };
    /** Lo que se puede amortizar si se gasta «total» en el mes, comisión incluida. */
    const sobra = (total: number) => (total - pago - productosMes) / (1 + pct / 100);

    for (const a of h.amortizaciones) if (amortizacionDelMes(a, mes)) amortizar(a.total ? sobra(a.importe) : a.importe, a.modo);
    if (op.presupuesto !== undefined) {
      amortizar(sobra(typeof op.presupuesto === 'number' ? op.presupuesto : op.presupuesto(mes, pago, productosMes)), 'plazo');
    }

    filas.push({ mes, tin, cuota: pago, interes, principal, amortizado, comision, productos: productosMes, saldo });
  }

  const suma = (f: (x: Fila) => number) => centimos(filas.reduce((s, x) => s + f(x), 0));
  const intereses = suma((x) => x.interes);
  const comisiones = suma((x) => x.comision);
  const productos = suma((x) => x.productos);
  return {
    filas,
    meses: filas.length,
    cuotaInicial,
    cuotaMaxima,
    primerCambio,
    intereses,
    amortizado: suma((x) => x.amortizado),
    comisiones,
    productos,
    iniciales,
    coste: centimos(intereses + comisiones + productos + iniciales),
  };
}

/** Tasa mensual que iguala lo recibido con lo pagado. */
function tasaInterna(recibido: number, pagos: readonly number[]): number {
  const vna = (r: number) => {
    let v = 0;
    let f = 1;
    for (const p of pagos) { f /= 1 + r; v += p * f; }
    return v - recibido;
  };
  let lo = -0.02;
  let hi = 0.1;
  for (let i = 0; i < 100; i++) {
    const x = (lo + hi) / 2;
    if (vna(x) > 0) lo = x;
    else hi = x;
  }
  return (lo + hi) / 2;
}

/**
 * TAE estimada: intereses, comisión de apertura, tasación y productos contratados para
 * conseguir la bonificación, tanto si se pagan cada año como de una vez. Como la oficial, supone que no amortizas antes de tiempo.
 * En las mixtas y variables depende del Euríbor supuesto («TAE variable»).
 * Sin valor si los gastos iniciales se comen el préstamo entero.
 */
export function tae(h: Hipoteca, euribor: CaminoEuribor): number | undefined {
  const r = simular({ ...h, amortizaciones: [] }, euribor);
  if (h.capital - r.iniciales <= 0) return undefined;
  const mensual = tasaInterna(h.capital - r.iniciales, r.filas.map((f) => f.cuota + f.productos));
  return ((1 + mensual) ** 12 - 1) * 100;
}

export interface ValoracionVinculacion {
  ahorro: number;
  coste: number;
  neto: number;
  /** Primer mes en el que ya has ahorrado más de lo que llevas pagado por el producto. */
  recuperas?: number;
}

/** Compara la hipoteca con y sin un producto, dejando los demás como están. */
export function valorarVinculacion(h: Hipoteca, id: string, euribor: CaminoEuribor): ValoracionVinculacion {
  const con = (activa: boolean): Hipoteca => ({
    ...h,
    vinculaciones: h.vinculaciones.map((v) => (v.id === id ? { ...v, activa } : v)),
  });
  const a = simular(con(true), euribor);
  const b = simular(con(false), euribor);
  // Solo lo que cuesta este producto: si cambia el plazo, el efecto en los demás va al ahorro
  const v = h.vinculaciones.find((x) => x.id === id);
  const coste = centimos(((v?.costeAnual ?? 0) / 12) * a.meses + (v?.pagoUnico ?? 0));
  const neto = centimos(b.coste - a.coste);

  // Se va comparando lo pagado hasta cada mes, sin contar el capital, que no es un coste
  const gasto = (r: Resultado, i: number) => { const f = r.filas[i]; return f ? f.interes + f.productos + f.comision : 0; };
  let ventaja = b.iniciales - a.iniciales;
  let recuperas: number | undefined;
  for (let i = 0; i < Math.max(a.meses, b.meses); i++) {
    ventaja += gasto(b, i) - gasto(a, i);
    if (ventaja < -0.005) recuperas = undefined;
    else recuperas ??= i + 1;
  }
  return { ahorro: centimos(neto + coste), coste, neto, recuperas };
}

export interface FilaAnual {
  anio: number;
  cuota: number;
  interes: number;
  principal: number;
  amortizado: number;
  comision: number;
  saldo: number;
  tin: number;
}

/** Agrupa el cuadro por años de hipoteca (no por años naturales). */
export function porAnios(filas: readonly Fila[]): FilaAnual[] {
  const anios: FilaAnual[] = [];
  for (const f of filas) {
    const i = Math.floor((f.mes - 1) / 12);
    const a = (anios[i] ??= { anio: i + 1, cuota: 0, interes: 0, principal: 0, amortizado: 0, comision: 0, saldo: 0, tin: f.tin });
    a.cuota += f.cuota;
    a.interes += f.interes;
    a.principal += f.principal;
    a.amortizado += f.amortizado;
    a.comision += f.comision;
    a.saldo = f.saldo;
    a.tin = f.tin;
  }
  return anios;
}
