// Lista de papeles para el banco: se adapta a cada caso, se marca y se imprime
import { Printer } from 'lucide-react';
import { useEffect } from 'react';
import { DETALLES, GRUPOS_PAPELES, papelesPara, SITUACIONES, type Detalle, type Situacion } from '../datos/papeles.ts';
import { puedeImprimir } from '../descargar.ts';
import { useGuardado } from '../estado.tsx';
import { Casilla, Desplegable, EnlaceExterno, Opciones } from './ui.tsx';

const textos = (x: unknown) => Array.isArray(x) && x.every((y) => typeof y === 'string');
const TODOS = GRUPOS_PAPELES.flatMap((g) => g.papeles);

export function ListaPapeles() {
  const [caso, setCaso] = useGuardado<{ trabajo: Situacion; detalles: Detalle[]; tengo: string[] }>('papeles', { trabajo: 'contrato', detalles: [], tengo: [] },
    (x) => x.trabajo in SITUACIONES && textos(x.detalles) && x.detalles.every((d) => d in DETALLES) && textos(x.tengo));
  const { trabajo, detalles, tengo } = caso;
  const grupos = papelesPara(trabajo, detalles);
  const visibles = grupos.flatMap((g) => g.papeles);
  const listos = visibles.filter((p) => tengo.includes(p.id)).length;
  const marcar = (id: string, v: boolean) => setCaso((c) => ({ ...c, tengo: v ? [...c.tengo, id] : c.tengo.filter((x) => x !== id) }));

  // Al imprimir desde aquí sale solo este capítulo, no la guía entera
  useEffect(() => {
    const fin = () => { delete document.documentElement.dataset.imprimir; };
    addEventListener('afterprint', fin);
    return () => { removeEventListener('afterprint', fin); fin(); };
  }, []);

  return (
    <div className="mt-6 max-w-[68ch]">
      <div className="panel no-imprimir space-y-4 p-5">
        <Opciones etiqueta="¿Cómo te ganas la vida?" valor={trabajo} opciones={(Object.keys(SITUACIONES) as Situacion[]).map((s) => ({ valor: s, texto: SITUACIONES[s] }))} onCambio={(t) => setCaso((c) => ({ ...c, trabajo: t }))} />
        <Desplegable titulo="Más sobre tu caso" resumen={detalles.length ? `${detalles.length} ${detalles.length === 1 ? 'cosa marcada' : 'cosas marcadas'}` : 'Marca lo que te toque y saldrán más papeles'}>
          <div className="grid gap-y-1 sm:grid-cols-2 sm:gap-x-4">
            {(Object.keys(DETALLES) as Detalle[]).map((d) => <Casilla key={d} etiqueta={DETALLES[d]} activa={detalles.includes(d)} onCambio={(v) => setCaso((c) => ({ ...c, detalles: v ? [...c.detalles, d] : c.detalles.filter((x) => x !== d) }))} />)}
          </div>
        </Desplegable>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linea pt-4">
          <p role="status" className="!mt-0"><strong>{listos} de {visibles.length}</strong> {listos === visibles.length ? 'papeles: lo tienes todo' : 'papeles listos'}</p>
          <div className="flex flex-wrap gap-2">
            {listos > 0 && <button type="button" className="boton boton-mini" onClick={() => setCaso((c) => ({ ...c, tengo: c.tengo.filter((id) => !TODOS.some((p) => p.id === id)) }))}>Desmarcar</button>}
            {puedeImprimir && <button type="button" className="boton boton-mini" onClick={() => { document.documentElement.dataset.imprimir = 'papeles'; window.print(); }}><Printer aria-hidden className="size-4" />Imprimir la lista</button>}
          </div>
        </div>
      </div>
      {grupos.map((g) => (
        <div key={g.id}>
          <h3>{g.titulo}</h3>
          <p>{g.texto}</p>
          <ul className="!mt-3 !list-none divide-y divide-linea border-y border-linea !pl-0">
            {g.papeles.map((p) => {
              const hecho = tengo.includes(p.id);
              return (
                <li key={p.id} className="!mt-0 grid grid-cols-[auto_1fr] gap-x-3 py-3.5">
                  <input id={`papel-${p.id}`} type="checkbox" className="mt-0.5 size-5 accent-(--marca)" checked={hecho} onChange={(e) => marcar(p.id, e.target.checked)} />
                  <div className="min-w-0">
                    <label htmlFor={`papel-${p.id}`} className={`block cursor-pointer font-semibold leading-snug ${hecho ? 'text-tinta-2 line-through' : ''}`}>{p.nombre}</label>
                    <p className="!mt-1 text-[0.98rem]">{p.que}</p>
                    <p className="!mt-1 text-[0.98rem] text-tinta-2"><strong>Dónde:</strong> {p.donde} {p.enlace && <EnlaceExterno href={p.enlace.url}>{p.enlace.texto}</EnlaceExterno>}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
