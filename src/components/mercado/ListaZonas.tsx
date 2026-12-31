// Las mismas zonas del mapa en una tabla: para ordenar, para quien no usa el mapa y para Excel
import { ArrowDown, ArrowUp, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { descargarTabla } from '../../descargar.ts';
import { datoDe, nombreClaro, TIPOS_COMPRA, ventasDe, type Almacen, type Contrato, type Vista } from '../../lib/vivienda.ts';
import { cambioPct, cuantos, esEstimacion, importe, NOMBRES_COMPRA } from './comun.ts';

type Orden = 'nombre' | 'valor' | 'cambio' | 'cuantos';
const PRIMERAS = 12;

/** Todo lo que se publica de cada zona, no solo lo que se está viendo */
function exportar(a: Almacen, ids: string[], v: Vista, titulo: string) {
  const vista = (c: Partial<Vista>): Vista => ({ ...v, ...c });
  const filas = v.operacion === 'compra'
    ? [
      ['Código', 'Zona', ...TIPOS_COMPRA.flatMap((t) => [`${NOMBRES_COMPRA[t]}: € por m²`, ...(t === 'protegida' ? [] : [`${NOMBRES_COMPRA[t]}: precio medio €`]), `${NOMBRES_COMPRA[t]}: ventas en 12 meses`])],
      ...ids.map((z) => [z, nombreClaro(z, a.buscador), ...TIPOS_COMPRA.flatMap((t) => [
        datoDe(a, z, vista({ medida: 'm2', compra: t }))?.valor, ...(t === 'protegida' ? [] : [datoDe(a, z, vista({ medida: 'precio', compra: t }))?.valor]), ventasDe(a, z, t)?.ventas])]),
    ]
    : [
      ['Código', 'Zona', ...['Pisos', 'Casas'].flatMap((t) => ['contrato nuevo, € al mes', 'contrato nuevo, € por m² al mes', 'contrato nuevo, de dónde sale', 'en vigor, € al mes', 'en vigor, € por m² al mes', 'en vigor, cuarto más barato por m²', 'en vigor, cuarto más caro por m²', 'm²', 'alquileres en vigor'].map((x) => `${t}: ${x}`))],
      ...ids.map((z) => [z, nombreClaro(z, a.buscador), ...(['piso', 'casa'] as const).flatMap((t) => {
        const de = (contrato: Contrato, medida: Vista['medida']) => datoDe(a, z, vista({ contrato, medida, alquiler: t }));
        const [mes, m] = [de('nuevo', 'precio'), de('vigente', 'm2')];
        return [mes?.valor, de('nuevo', 'm2')?.valor, mes && (esEstimacion(mes) ? 'Estimación' : 'Contratos publicados'), de('vigente', 'precio')?.valor, m?.valor, m?.rango?.[0], m?.rango?.[1], m?.tamano, m?.casos];
      })]),
    ];
  return descargarTabla(`${titulo.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-')}-${v.operacion}.csv`, filas);
}

export function ListaZonas({ a, ids, v, titulo, seleccion, alElegir }: { a: Almacen; ids: string[]; v: Vista; titulo: string; seleccion?: string; alElegir: (z: string) => void }) {
  const [{ orden, alReves }, setOrden] = useState<{ orden: Orden; alReves: boolean }>({ orden: 'valor', alReves: false });
  const [todas, setTodas] = useState(false);
  const filas = useMemo(() => ids.map((id) => {
    const d = datoDe(a, id, v);
    return { id, nombre: nombreClaro(id, a.buscador), valor: d?.valor, estimado: esEstimacion(d), cambio: d?.variacion, cuantos: v.operacion === 'compra' ? ventasDe(a, id, v.compra)?.ventas : d?.casos };
  }), [a, ids, v]);
  const conDato = filas.filter((f) => f.valor !== undefined).length;
  const nuevos = v.operacion === 'alquiler' && v.contrato === 'nuevo';
  const estimados = filas.filter((f) => f.estimado).length;
  const hay = (k: 'cambio' | 'cuantos') => filas.some((f) => f[k] !== undefined);
  // Si ningún municipio de la lista tiene precio, por lo menos se ordena por ventas
  const real: Orden = orden === 'valor' && !conDato ? 'cuantos' : orden;
  const ordenadas = useMemo(() => {
    const signo = alReves ? -1 : 1;
    return [...filas].sort((x, y) => {
      if (real === 'nombre') return signo * x.nombre.localeCompare(y.nombre, 'es', { numeric: true });
      const [p, q] = [x[real], y[real]];
      // Las que no tienen dato, siempre al final
      if (p === undefined || q === undefined) return Number(p === undefined) - Number(q === undefined) || x.nombre.localeCompare(y.nombre, 'es', { numeric: true });
      return signo * (q - p);
    });
  }, [filas, real, alReves]);
  const visibles = todas ? ordenadas : ordenadas.slice(0, PRIMERAS);
  const cab = (o: Orden, texto: string) => {
    const Icono = alReves ? ArrowUp : ArrowDown;
    return (
      <button type="button" aria-pressed={real === o} onClick={() => setOrden((x) => ({ orden: o, alReves: x.orden === o && !x.alReves }))} className="-my-1.5 inline-flex min-h-9 items-center gap-1 font-semibold leading-tight aria-pressed:text-tinta">
        {o === 'nombre' && texto}{real === o && <Icono aria-hidden className="size-4 shrink-0" />}{o !== 'nombre' && texto}
      </button>
    );
  };
  const orden_ = (o: Orden) => (real === o ? (alReves === (o === 'nombre') ? 'descending' : 'ascending') : undefined);
  if (!ids.length) return null;
  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2>{titulo}</h2>
        <button type="button" className="boton boton-mini" onClick={() => void exportar(a, ids, v, titulo)}><Download aria-hidden className="size-4" />Descargar para Excel</button>
      </div>
      {nuevos && conDato > 0 && <p className="mt-2 max-w-[68ch] text-tinta-2">Lo que cuesta un contrato nuevo. {estimados === conDato ? 'Son estimaciones nuestras.' : estimados ? `En ${cuantos(conDato - estimados)} sale de los contratos firmados; las que llevan un asterisco son estimaciones nuestras.` : 'Sale de los contratos firmados.'}{conDato < ids.length && ` De ${cuantos(ids.length - conDato)} no hay datos.`}</p>}
      {!(nuevos && conDato > 0) && conDato < ids.length && <p className="mt-2 max-w-[68ch] text-tinta-2">{conDato ? `Hay precio oficial en ${cuantos(conDato)} de ${cuantos(ids.length)}.` : 'Ninguna tiene un precio propio publicado.'}</p>}
      <div className="panel mt-4 overflow-x-auto px-2 py-1 sm:px-4">
        <table className="tabla">
          <thead><tr>
            <th aria-sort={orden_('nombre')}>{cab('nombre', 'Zona')}</th><th aria-sort={orden_('valor')}>{cab('valor', v.medida === 'm2' ? 'Por m²' : v.operacion === 'compra' ? 'Vivienda' : 'Al mes')}</th>
            {hay('cambio') && <th aria-sort={orden_('cambio')}>{cab('cambio', 'En un año')}</th>}
            {hay('cuantos') && <th aria-sort={orden_('cuantos')} className="max-sm:hidden">{cab('cuantos', v.operacion === 'compra' ? 'Ventas en un año' : nuevos ? 'Contratos' : 'Alquileres')}</th>}
          </tr></thead>
          <tbody>
            {visibles.map((f) => (
              <tr key={f.id} className={f.id === seleccion ? 'bg-marca-suave' : undefined}>
                <td><button type="button" className="enlace min-h-9 text-left leading-tight" onClick={() => alElegir(f.id)}>{f.nombre}</button></td>
                <td className="font-semibold">{f.valor === undefined ? '—' : importe(f.valor, v)}{f.estimado && estimados < conDato && <span className="font-normal text-tinta-2">*</span>}</td>
                {hay('cambio') && <td>{f.cambio === undefined ? '—' : cambioPct(f.cambio)}</td>}
                {hay('cuantos') && <td className="max-sm:hidden">{f.cuantos === undefined ? '—' : cuantos(f.cuantos)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filas.length > PRIMERAS && <button type="button" className="boton mt-4" onClick={() => setTodas(!todas)}>{todas ? 'Ver menos' : `Ver las ${cuantos(filas.length)}`}</button>}
    </section>
  );
}
