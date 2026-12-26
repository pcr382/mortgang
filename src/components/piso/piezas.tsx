// Piezas pequeñas de «Este piso»
import { euros } from '../../lib/formato.ts';

/** Letra del certificado energético, con los colores de la etiqueta oficial */
const FONDOS: Readonly<Record<string, string>> = { A: '#00843d', B: '#3f9c35', C: '#a4c639', D: '#ffe000', E: '#fbb034', F: '#ee6c1f', G: '#c8202f' };
export function Letra({ letra, grande }: { letra: string; grande?: boolean }) {
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-md font-bold leading-none ${grande ? 'size-10 text-[1.35rem]' : 'size-6 text-[0.95rem]'}`} style={{ background: FONDOS[letra], color: 'AG'.includes(letra) ? '#fff' : '#14201b' }}>{letra}</span>;
}

/** Barras para comparar precios por metro, cada una con su cifra */
export function Barras({ filas }: { filas: { nombre: string; valor: number; color: string }[] }) {
  const maximo = Math.max(...filas.map((f) => f.valor));
  return (
    <dl className="space-y-3">
      {filas.map((f) => (
        <div key={f.nombre}>
          <div className="flex items-baseline justify-between gap-4"><dt>{f.nombre}</dt><dd className="shrink-0 font-semibold tabular-nums">{euros(f.valor)}</dd></div>
          <div aria-hidden className="mt-1 h-3 rounded-r-[4px]" style={{ width: `${Math.max(1, (f.valor / maximo) * 100)}%`, background: f.color }} />
        </div>
      ))}
    </dl>
  );
}

/** «un 12 % más que la media» */
export function respectoA(d: number): string {
  const n = Math.round(Math.abs(d));
  return n === 0 ? 'igual que' : `un ${n}\u00a0% ${d > 0 ? 'más' : 'menos'} que`;
}
