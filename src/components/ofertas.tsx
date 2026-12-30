// Piezas para enseñar y elegir las ofertas publicadas por los bancos.
import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { ofertas, type Oferta } from '../datos/index.ts';
import { recordar, useRecordado } from '../estado.tsx';
import { aplicarOferta, textoCondiciones } from '../lib/caso.ts';
import { euros } from '../lib/formato.ts';
import { COMUNIDADES } from '../lib/impuestos.ts';
import type { Hipoteca, TipoHipoteca } from '../lib/motor.ts';

export const PLURALES: Record<TipoHipoteca, string> = { fija: 'Fijas', mixta: 'Mixtas', variable: 'Variables' };
export const ZONAS = [{ valor: 'todas', texto: 'Toda España' }, ...COMUNIDADES.map((c) => ({ valor: c.id, texto: c.nombre }))];

export const enZona = (o: Oferta, zona: string) => zona === 'todas' || !o.zona || o.zona.includes(zona);

/** «2,40 % 5 años, luego E + 0,60 %» */
export const condiciones = (o: Oferta, sinProductos = false) => textoCondiciones({
  tipo: o.tipo, meses: o.meses, tin: sinProductos ? o.tinSin ?? o.tin : o.tin, dif: sinProductos ? o.difSin ?? o.dif : o.dif,
}, true);

/** Por qué una oferta no sirve para este préstamo, si es que no sirve. */
export function noEncaja(o: Oferta, capital: number, meses: number): string | undefined {
  if (o.minimo && capital < o.minimo) return `Presta desde ${euros(o.minimo)}`;
  if (o.plazoMax && meses > o.plazoMax * 12) return `Como mucho, a ${o.plazoMax} años`;
  return undefined;
}

/** Nombre que se le pone a la simulación al cargar una oferta */
export const nombreOferta = (o: Oferta) => `${o.banco} ${o.tipo}`;
/** Al abrir el simulador desde otra pantalla, su lista sale con esta oferta marcada */
export const marcarEnSimulador = (o: Oferta) => recordar('oferta-simulador', o.id);

/** ¿La hipoteca sigue teniendo las condiciones de la oferta (con sus rebajas o sin ellas), o ya se ha tocado algo? */
function sigueIgual(h: Hipoteca, o: Oferta, sinProductos = false): boolean {
  const x = aplicarOferta(h, o, { sinProductos });
  // La apertura mínima en euros cambia de porcentaje al pedir más o menos dinero
  const mirar = ['diferencial', 'mesesIniciales', 'comisionAmortFijo', 'comisionAmortVariable', ...(o.tin ? ['tin'] as const : []), ...(o.aperturaMin ? [] : ['comisionApertura'] as const)] as const;
  return h.tipo === o.tipo && mirar.every((k) => Math.abs(h[k] - x[k]) < 1e-6);
}

/**
 * Lista para cargar una oferta: solo las de bancos que trabajan en esa comunidad. Se queda marcada
 * mientras no se cambien sus condiciones. «onElegir» devuelve cómo dejarlo todo como estaba.
 */
export function SelectorOferta({ clave, h, nombre, zona, tipos = ['fija', 'mixta', 'variable'], etiqueta, ayuda, onElegir }: {
  clave: string; h: Hipoteca; nombre?: string; zona: string; tipos?: readonly TipoHipoteca[]; etiqueta: string; ayuda?: ReactNode; onElegir: (o: Oferta) => () => void;
}) {
  const id = useId();
  const [puesta, setPuesta] = useRecordado(`oferta-${clave}`, '');
  const [cambio, setCambio] = useState<{ id: string; deshacer: () => void; productos: number }>();
  const disponibles = ofertas.ofertas.filter((o) => tipos.includes(o.tipo) && enZona(o, zona) && (sigueIgual(h, o) || sigueIgual(h, o, true)));
  // Si se ha cargado desde otra pantalla, se reconoce por el nombre que se le puso
  const actual = puesta === '-' ? undefined : disponibles.find((o) => o.id === puesta) ?? disponibles.find((o) => nombre === nombreOferta(o));
  const falla = actual && noEncaja(actual, h.capital, h.meses);
  const elegir = (valor: string) => {
    const o = ofertas.ofertas.find((x) => x.id === valor);
    setPuesta(o ? o.id : '-');
    setCambio(o && { id: o.id, productos: h.vinculaciones.filter((v) => v.activa).length, deshacer: onElegir(o) });
  };
  return (
    <div>
      <label htmlFor={id} className="block font-semibold leading-tight">{etiqueta}</label>
      <div className="relative mt-1.5">
        <select id={id} className="entrada appearance-none pr-10" value={actual?.id ?? ''} onChange={(e) => elegir(e.target.value)}>
          <option value="">{actual ? 'Ninguna: pongo yo las condiciones' : 'Elige un banco…'}</option>
          {tipos.map((t) => (
            <optgroup key={t} label={PLURALES[t]}>
              {ofertas.ofertas.filter((o) => o.tipo === t && enZona(o, zona)).sort((a, b) => a.banco.localeCompare(b.banco, 'es'))
                .map((o) => <option key={o.id} value={o.id}>{`${o.banco} · ${condiciones(o)}`}</option>)}
            </optgroup>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-tinta-2" />
      </div>
      {actual && (
        <p role="status" className="mt-2 rounded-xl bg-marca-suave px-3.5 py-2.5 text-[0.95rem] leading-snug">
          <strong>Oferta puesta: {actual.banco}, {condiciones(actual, !sigueIgual(h, actual))}.</strong>{' '}
          {falla && <>Ojo: este préstamo no encaja. {falla}. </>}
          {cambio?.id === actual.id && cambio.productos > 0 && 'Hemos quitado los productos que tenías, porque ese interés ya cuenta con las rebajas. '}
          {cambio?.id === actual.id && <button type="button" className="enlace" onClick={() => { cambio.deshacer(); setPuesta('-'); setCambio(undefined); }}>Deshacer</button>}
        </p>
      )}
      {ayuda && <p className="mt-1.5 text-[0.9375rem] leading-snug text-tinta-2">{ayuda}</p>}
    </div>
  );
}
