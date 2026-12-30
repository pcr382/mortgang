// Lo que paga un hijo o una hija por el dinero que le dan sus padres para comprar casa.
// Es una aproximación: sin otras donaciones de los tres años anteriores y sin un gran patrimonio.

type Tramos = readonly (readonly [number, number])[];
const SIN = Infinity;

/** Tarifa de la ley estatal (art. 21 de la Ley 29/1987). Varias comunidades tienen una propia muy parecida. */
export const ESTATAL: Tramos = [
  [7_993.46, 7.65], [15_980.91, 8.5], [23_968.36, 9.35], [31_955.81, 10.2], [39_943.26, 11.05], [47_930.72, 11.9], [55_918.17, 12.75], [63_905.62, 13.6],
  [71_893.07, 14.45], [79_880.52, 15.3], [119_757.67, 16.15], [159_634.83, 18.7], [239_389.13, 21.25], [398_777.54, 25.5], [797_555.08, 29.75], [SIN, 34],
];

export interface Donacion {
  /** Tarifa si se cumplen los requisitos (sin ella, la estatal) */
  tarifa?: Tramos;
  /** Tarifa si no se cumplen (sin ella, la estatal) */
  tarifaSin?: Tramos;
  /** Parte del dinero que no paga, por ser para la primera casa o para cualquier cosa */
  reducciones?: readonly { hasta: number; pct: number; casa?: true; edad?: number }[];
  /** Descuento en el impuesto: [hasta qué cantidad, %] */
  bonificacion?: Tramos;
  /** Lo que hay que hacer para pagar tan poco */
  como: string;
}

const PV: Tramos = [[SIN, 1.5]];
/** Cataluña y Galicia, con escritura */
const ESCRITURA: Tramos = [[200_000, 5], [600_000, 7], [SIN, 9]];
const MITAD: Donacion = { bonificacion: [[SIN, 50]], como: 'Solo se rebaja la mitad, y viviendo allí. Por eso aquí un préstamo suele salir mejor.' };

export const DONACIONES: Readonly<Record<string, Donacion>> = {
  AN: {
    tarifa: [[8000, 7], [15_000, 8], [30_000, 10], [50_000, 12], [70_000, 14], [100_000, 16], [150_000, 18], [200_000, 20], [400_000, 22], [800_000, 24], [SIN, 26]],
    tarifaSin: [[8000, 7], [15_000, 8], [30_000, 10], [50_000, 12], [70_000, 14], [100_000, 16], [150_000, 18], [200_000, 20], [400_000, 22], [800_000, 24], [SIN, 26]],
    bonificacion: [[SIN, 99]], como: 'Si pasa de 5.000 € en tres años, hace falta escritura en el mes siguiente a la entrega, y que diga de dónde sale el dinero.',
  },
  AR: { reducciones: [{ hasta: 100_000, pct: 100 }], bonificacion: [[500_000, 99], [SIN, 0]], como: 'Los primeros 100.000 € no pagan (se suman los de cinco años). Hay que presentar el impuesto en plazo. Para la primera casa hay otra reducción, hasta 300.000 €.' },
  AS: {
    tarifa: [[150_000, 2], [300_000, 15], [450_000, 25], [600_000, 30], [SIN, 36.5]], reducciones: [{ hasta: 150_000, pct: 100, casa: true }],
    como: 'Hasta 150.000 € no pagan si son para la primera casa, de hasta 300.000 €: con escritura que lo diga, antes de comprar y comprando en seis meses. Para otra cosa, con escritura se paga el 2 %.',
  },
  IB: { bonificacion: [[SIN, 100]], como: 'No se paga nada, con escritura que diga de dónde sale el dinero.' },
  CN: { bonificacion: [[SIN, 99.9]], como: 'Hace falta escritura, y no haber usado esta rebaja en los tres años anteriores.' },
  CB: { bonificacion: [[SIN, 100]], como: 'No se paga nada, pero hay que presentar el impuesto en plazo.' },
  CL: { reducciones: [{ hasta: 180_000, pct: 99, casa: true, edad: 35 }], bonificacion: [[SIN, 99]], como: 'Con escritura que diga de dónde sale el dinero.' },
  CM: {
    reducciones: [{ hasta: 120_000, pct: 100, casa: true, edad: 35 }], bonificacion: [[120_000, 95], [240_000, 90], [SIN, 85]],
    como: 'Con escritura o por transferencia. Los menores de 36 años no pagan por los primeros 120.000 € si son para su primera casa: solo por transferencia, con límite de renta y comprando en seis meses.',
  },
  CT: {
    tarifa: ESCRITURA, tarifaSin: [[50_000, 7], [150_000, 11], [400_000, 17], [800_000, 24], [SIN, 32]], reducciones: [{ hasta: 60_000, pct: 95, casa: true, edad: 36 }],
    como: 'Con escritura en el mes siguiente a la entrega. Hasta los 36 años casi no pagan los primeros 60.000 € para la primera casa, con bases de hasta 36.000 € y comprando en seis meses.',
  },
  EX: {
    reducciones: [{ hasta: 200_000, pct: 100, casa: true, edad: 35 }], bonificacion: [[300_000, 99], [600_000, 50], [SIN, 0]],
    como: 'Por transferencia y presentando el impuesto en un mes. Los menores de 36 años no pagan hasta 200.000 € para su primera casa, con límite de renta, escritura si pasa de 10.000 € y comprando en seis meses.',
  },
  GA: {
    tarifa: ESCRITURA, reducciones: [{ hasta: 60_000, pct: 95, casa: true, edad: 34 }],
    como: 'Con escritura. Los menores de 35 años casi no pagan los primeros 60.000 € para su primera casa, con base de hasta 30.000 € y comprando en seis meses.',
  },
  MD: {
    reducciones: [{ hasta: 250_000, pct: 100, casa: true }], bonificacion: [[SIN, 99]],
    como: 'Si pasa de 10.000 € en tres años, con escritura que diga de dónde sale el dinero. Hasta 250.000 € no pagan si en un año se usan para comprar la vivienda habitual, también si los da un hermano.',
  },
  MC: { bonificacion: [[SIN, 99]], como: 'Hay que presentar el impuesto en plazo. También vale entre hermanos, tíos y sobrinos.' },
  NC: {
    tarifa: [[250_000, 0.8]], tarifaSin: [[250_000, 0.8]], reducciones: [{ hasta: 50_000, pct: 100, casa: true }],
    como: 'Se paga el 0,8 % hasta 250.000 €. Los primeros 50.000 € para tu vivienda habitual no pagan, si el documento lo dice y compras en un año. El plazo es de dos meses, con el modelo 661.',
  },
  PV: { tarifa: PV, tarifaSin: PV, como: 'Se paga siempre el 1,5 %, sin límite ni requisitos especiales. Se presenta en tu diputación.' },
  RI: { bonificacion: [[SIN, 99]], como: 'Con escritura, o con un contrato privado si el dinero va por transferencia y presentas el impuesto en plazo.' },
  VC: { reducciones: [{ hasta: 100_000, pct: 100 }], bonificacion: [[SIN, 99]], como: 'Los primeros 100.000 € no pagan. Hace falta escritura dentro del plazo del impuesto.' },
  CE: MITAD,
  ML: MITAD,
};

function cuota(tarifa: Tramos, base: number): number {
  let desde = 0;
  let total = 0;
  for (const [hasta, tipo] of tarifa) {
    if (base <= desde) break;
    total += ((Math.min(base, hasta) - desde) * tipo) / 100;
    desde = hasta;
  }
  return total;
}

export interface Regalo {
  comunidad: string;
  importe: number;
  /** Es para la primera casa de quien lo recibe */
  casa: boolean;
  edad: number;
  /** Cuántas personas lo dan, a partes iguales: cada una es una donación distinta */
  donantes: 1 | 2;
}

/** Impuesto de la donación cumpliendo los requisitos y sin cumplirlos. */
export function impuestoDonacion({ comunidad, importe, casa, edad, donantes }: Regalo): { bien: number; mal: number } {
  const d = DONACIONES[comunidad];
  const parte = importe / donantes;
  // Los límites se reparten entre quienes donan, que es lo que hacen las leyes que lo aclaran
  const reducido = Math.max(0, ...(d.reducciones ?? []).filter((r) => (!r.casa || casa) && (r.edad === undefined || edad <= r.edad))
    .map((r) => (Math.min(parte, r.hasta / donantes) * r.pct) / 100));
  const base = parte - reducido;
  const pct = d.bonificacion?.find(([hasta]) => base <= hasta)?.[1] ?? 0;
  return {
    bien: donantes * cuota(d.tarifa ?? ESTATAL, base) * (1 - pct / 100),
    mal: donantes * cuota(d.tarifaSin ?? ESTATAL, parte),
  };
}

/** Lo que paga con la ley estatal alguien que no es hijo: un hermano (grupo III) o un amigo (grupo IV). */
export const donacionLejana = (importe: number, quien: 'hermano' | 'amigo') => cuota(ESTATAL, importe) * (quien === 'hermano' ? 1.5882 : 2);
