// Los pisos guardados, uno al lado de otro
import { Download } from 'lucide-react';
import { descargarTabla } from '../../descargar.ts';
import { euros } from '../../lib/formato.ts';
import { cuentas, diferencia, type Piso } from '../../lib/piso.ts';
import { cambioPct } from '../mercado/comun.ts';
import { BotonQuitar } from '../ui.tsx';
import { Letra } from './piezas.tsx';

const nombrePiso = (p: Piso, i: number) => p.nombre || `Piso ${i + 1}`;
const ASCENSOR = { si: 'Sí', no: 'No', nose: '—' } as const;

export function Comparacion({ pisos, actual, alAbrir, alQuitar }: { pisos: Piso[]; actual: string; alAbrir: (p: Piso) => void; alQuitar: (id: string) => void }) {
  if (!pisos.length) return null;
  const c = pisos.map(cuentas);
  const minimo = pisos.length > 1 ? Math.min(...c.map((x) => x.mes.total)) : -1;
  const frente = (p: Piso, k: number) => (p.media ? cambioPct(diferencia(c[k].porMetro, p.media)) : '—');
  const filas: [string, (p: Piso, k: number) => React.ReactNode][] = [
    ['Precio', (p) => euros(p.precio)],
    ['Metros', (p) => `${Math.round(p.metros)} m²`],
    ['Precio por m²', (_, k) => euros(c[k].porMetro)],
    ['Frente a su zona', frente],
    ['Hipoteca al mes', (_, k) => euros(c[k].mes.hipoteca)],
    ['Comunidad al mes', (p) => (p.comunidad ? euros(p.comunidad) : '—')],
    ['Total al mes', (_, k) => euros(c[k].mes.total)],
    ['Ahorros para comprar', (_, k) => euros(c[k].alEmpezar)],
    ['Planta', (p) => p.planta || '—'],
    ['Ascensor', (p) => ASCENSOR[p.ascensor]],
    ['Garaje', (p) => (p.garaje ? 'Sí' : 'No')],
    ['Año', (p) => p.anio ?? '—'],
    ['Certificado', (p) => (p.letra ? <Letra letra={p.letra} /> : '—')],
  ];
  const exportar = () => descargarTabla('mis-pisos.csv', [
    ['', ...pisos.map(nombrePiso)],
    ['Zona', ...pisos.map((p) => p.media?.nombre)], ['Precio', ...pisos.map((p) => p.precio)], ['Reforma', ...pisos.map((p) => p.reforma)], ['Metros', ...pisos.map((p) => p.metros)],
    ['Precio por m²', ...c.map((x) => Math.round(x.porMetro))], ['Media de la zona por m²', ...pisos.map((p) => p.media && Math.round(p.media.valor))],
    ['Hipoteca al mes', ...c.map((x) => Math.round(x.mes.hipoteca * 100) / 100)], ['Comunidad al mes', ...pisos.map((p) => p.comunidad)], ['IBI al año', ...pisos.map((p) => p.ibi)], ['Seguro al año', ...pisos.map((p) => p.seguro)],
    ['Total al mes', ...c.map((x) => Math.round(x.mes.total * 100) / 100)], ['Ahorros para comprar', ...c.map((x) => Math.round(x.alEmpezar))],
    ['Planta', ...pisos.map((p) => p.planta)], ['Ascensor', ...pisos.map((p) => ASCENSOR[p.ascensor])], ['Garaje', ...pisos.map((p) => (p.garaje ? 'Sí' : 'No'))], ['Año', ...pisos.map((p) => p.anio)], ['Certificado', ...pisos.map((p) => p.letra)],
    ['Referencia catastral', ...pisos.map((p) => p.ref)],
  ]);
  return (
    <section className="mt-12" id="mis-pisos">
      <h2>Tus pisos guardados</h2>
      <p className="mt-2 text-tinta-2">Se quedan en este dispositivo. Toca el nombre para abrirlo.</p>
      <div className="panel mt-4 overflow-x-auto p-2 sm:p-4">
        <table className="tabla text-[0.86rem] sm:text-[0.97rem]">
          <thead>
            <tr><td className="sticky left-0 !border-linea-fuerte bg-papel" />{pisos.map((p, i) => (
              <th key={p.id} scope="col" className="min-w-28 !align-top sm:min-w-36">
                <span className="flex items-start justify-end gap-2">
                  <button type="button" className="enlace min-h-9 text-right leading-tight" aria-current={p.id === actual ? 'true' : undefined} onClick={() => alAbrir(p)}>{nombrePiso(p, i)}</button>
                  <BotonQuitar texto={`Quitar ${nombrePiso(p, i)}`} onClick={() => alQuitar(p.id)} />
                </span>
                {p.situacion && <span className="block font-normal">{p.situacion}</span>}
                {c[i].mes.total === minimo && <span className="mt-1 block text-bien">Menos al mes</span>}
              </th>
            ))}</tr>
          </thead>
          <tbody>{filas.map(([n, f]) => (
            <tr key={n} className={n === 'Total al mes' ? 'bg-hundido font-semibold' : undefined}>
              <th scope="row" className={`sticky left-0 !border-linea !py-2.5 !align-middle sm:whitespace-nowrap ${n === 'Total al mes' ? 'bg-hundido !text-tinta' : 'bg-papel font-normal'}`}>{n}</th>
              {pisos.map((p, k) => <td key={p.id} className="tabular-nums">{f(p, k)}</td>)}
            </tr>
          ))}</tbody>
        </table>
      </div>
      <button type="button" className="boton boton-mini no-imprimir mt-3" onClick={() => void exportar()}><Download aria-hidden className="size-4" />Descargar para Excel</button>
    </section>
  );
}
