// Formato español de números y fechas.
export const crearFormato = (o: Intl.NumberFormatOptions) => new Intl.NumberFormat('es-ES', { useGrouping: 'always', ...o });
const fEuros = crearFormato({ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const fCentimos = crearFormato({ style: 'currency', currency: 'EUR' });
const fPct = crearFormato({ minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fPct3 = crearFormato({ minimumFractionDigits: 2, maximumFractionDigits: 3 });
const fNumero = crearFormato({ maximumFractionDigits: 2 });
const fNumero3 = crearFormato({ maximumFractionDigits: 3 });

/** Evita el «-0». */
const cero = (x: number, d: number) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x);

export const euros = (x: number): string => fEuros.format(cero(x, 0));
export const eurosCent = (x: number): string => fCentimos.format(cero(x, 2));
export const pct = (x: number): string => `${fPct.format(cero(x, 2))}\u00a0%`;
/** Para los tipos que escribe la persona: hay ofertas con tres decimales (1,925 %). */
export const pctExacto = (x: number): string => `${fPct3.format(cero(x, 3))}\u00a0%`;
export const numero = (x: number): string => fNumero.format(x);
export const numeroExacto = (x: number): string => fNumero3.format(x);
export const conSigno = (x: number, f: (x: number) => string): string => (x > 0 ? `+${f(x)}` : f(x));

/** 1.234.567 → «1,2 M€»; 12.345 → «12 mil €». Para los ejes de las gráficas. */
export function eurosEje(x: number, maximo: number): string {
  if (maximo >= 2_000_000) return `${fNumero.format(x / 1e6)} M€`;
  if (maximo >= 10_000) return x === 0 ? '0 €' : `${fNumero.format(x / 1000)} mil €`;
  return fEuros.format(x);
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** 209 → «17 años y 5 meses» */
export function duracion(meses: number): string {
  const a = Math.floor(meses / 12);
  const m = meses % 12;
  if (!a) return plural(m, 'mes', 'meses');
  return plural(a, 'año', 'años') + (m ? ` y ${plural(m, 'mes', 'meses')}` : '');
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** «2026-10» → «octubre de 2026» */
export function mesLargo(m: string): string {
  const [a, n] = m.split('-').map(Number);
  return `${MESES[n - 1]} de ${a}`;
}
export function mesCorto(m: string): string {
  const [a, n] = m.split('-').map(Number);
  return `${MESES[n - 1].slice(0, 3)} ${a}`;
}
/** «2026-12-25» → «25 de diciembre de 2026» */
export function fechaLarga(f: string): string {
  const [a, m, d] = f.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

/** Suma meses a «2027-01». Trabaja con años y meses, así que no falla a fin de mes. */
export function sumarMeses(inicio: string, n: number): string {
  const [a, m] = inicio.split('-').map(Number);
  const t = a * 12 + m - 1 + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

export function mesSiguiente(hoy = new Date()): string {
  return sumarMeses(`${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`, 1);
}
