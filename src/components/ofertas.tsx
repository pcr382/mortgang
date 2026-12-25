// Piezas para enseñar y elegir las ofertas publicadas por los bancos.
import { ChevronDown } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { ofertas, type Oferta } from '../datos/index.ts';
import { textoCondiciones } from '../lib/caso.ts';
import { COMUNIDADES } from '../lib/impuestos.ts';
import type { TipoHipoteca } from '../lib/motor.ts';

export const PLURALES: Record<TipoHipoteca, string> = { fija: 'Fijas', mixta: 'Mixtas', variable: 'Variables' };
export const ZONAS = [{ valor: 'todas', texto: 'Toda España' }, ...COMUNIDADES.map((c) => ({ valor: c.id, texto: c.nombre }))];

export const enZona = (o: Oferta, zona: string) => zona === 'todas' || !o.zona || o.zona.includes(zona);

/** «2,40 % 5 años, luego E + 0,60 %» */
export const condiciones = (o: Oferta, sinProductos = false) => textoCondiciones({
  tipo: o.tipo, meses: o.meses, tin: sinProductos ? o.tinSin ?? o.tin : o.tin, dif: sinProductos ? o.difSin ?? o.dif : o.dif,
}, true);

/** Lista para cargar una oferta: solo las de bancos que trabajan en esa comunidad. */
export function SelectorOferta({ zona, tipos = ['fija', 'mixta', 'variable'], etiqueta, ayuda, onElegir }: {
  zona: string; tipos?: readonly TipoHipoteca[]; etiqueta: string; ayuda?: ReactNode; onElegir: (o: Oferta) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block font-semibold leading-tight">{etiqueta}</label>
      <div className="relative mt-1.5">
        <select id={id} className="entrada appearance-none pr-10" value="" onChange={(e) => { const o = ofertas.ofertas.find((x) => x.id === e.target.value); if (o) onElegir(o); }}>
          <option value="">Elige un banco…</option>
          {tipos.map((t) => (
            <optgroup key={t} label={PLURALES[t]}>
              {ofertas.ofertas.filter((o) => o.tipo === t && enZona(o, zona)).sort((a, b) => a.banco.localeCompare(b.banco, 'es'))
                .map((o) => <option key={o.id} value={o.id}>{`${o.banco} · ${condiciones(o)}`}</option>)}
            </optgroup>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-tinta-2" />
      </div>
      {ayuda && <p className="mt-1.5 text-[0.9375rem] leading-snug text-tinta-2">{ayuda}</p>}
    </div>
  );
}
