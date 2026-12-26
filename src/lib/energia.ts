// Certificados energéticos de la Comunidad de Madrid. Los prepara scripts/lib/energia.mjs.
export interface Certificado {
  /** Letra del consumo de energía, si consta */
  consumo?: string;
  /** Letra de las emisiones de CO₂, si consta */
  emisiones?: string;
  /** «2023-06» */
  mes: string;
}
export interface Energia {
  propio?: Certificado;
  /** Certificado del edificio completo */
  edificio?: Certificado;
  /** Letras de las demás viviendas del edificio, de más a menos repetida */
  vecinos: [letra: string, cuantas: number][];
}
/** Edificio (14 caracteres) → certificados seguidos: 4 de la vivienda, 2 letras y «AAMM» */
export type FicheroEnergia = Record<string, string>;

export const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;
export const letraDe = (c: Certificado): string => c.consumo ?? c.emisiones!;

const leer = (t: string): Certificado => ({
  ...(t[4] !== '-' && { consumo: t[4] }), ...(t[5] !== '-' && { emisiones: t[5] }), mes: `20${t.slice(6, 8)}-${t.slice(8, 10)}`,
});

export function energiaDe(fichero: FicheroEnergia, ref: string): Energia | undefined {
  const t = fichero[ref.slice(0, 14)];
  if (!t) return undefined;
  const todos = new Map((t.match(/.{10}/g) ?? []).map((x) => [x.slice(0, 4), leer(x)]));
  const casa = ref.slice(14, 18);
  const letras = new Map<string, number>();
  for (const [c, x] of todos) if (c !== '0000' && c !== casa) letras.set(letraDe(x), (letras.get(letraDe(x)) ?? 0) + 1);
  const [propio, edificio] = [casa && todos.get(casa), todos.get('0000')];
  return { ...(propio && { propio }), ...(edificio && { edificio }), vecinos: [...letras].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)) };
}

/**
 * Hasta cuándo vale: 10 años, o 5 si tiene una G y es de después del Real Decreto 390/2021
 * (en vigor desde junio de 2021).
 */
export function caduca(c: Certificado): string {
  const [a, m] = c.mes.split('-');
  return `${Number(a) + (c.consumo === 'G' && c.mes >= '2021-06' ? 5 : 10)}-${m}`;
}
export const haCaducado = (c: Certificado, hoy = new Date()): boolean => caduca(c) < `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
