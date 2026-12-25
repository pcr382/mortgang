// Productos que el banco pide a cambio de bajar el interés, y comprobación de una oferta en firme
import { CircleCheck, CircleX, Plus } from 'lucide-react';
import { useState } from 'react';
import { nuevoId, PRODUCTOS_TIPICOS, redondearTipo } from '../lib/caso.ts';
import { duracion, euros, eurosCent, pct } from '../lib/formato.ts';
import { bonificacionActiva, valorarVinculacion, type CaminoEuribor, type Hipoteca, type Resultado, type Vinculacion } from '../lib/motor.ts';
import { BotonQuitar, Campo, CampoTexto, Casilla, Nota, Termino } from './ui.tsx';

const SUGERENCIAS = ['Nómina', 'Seguro de hogar', 'Seguro de vida', 'Otro producto'] as const;

function Veredicto({ h, v, camino }: { h: Hipoteca; v: Vinculacion; camino: CaminoEuribor }) {
  if (!v.bonificacion && !v.costeAnual && !v.pagoUnico) return <p className="mt-3 text-[0.98rem] text-tinta-2">Escribe cuánto rebaja y cuánto cuesta, y verás si compensa.</p>;
  const r = valorarVinculacion(h, v.id, camino);
  return (
    <p className="mt-3 text-[0.98rem]">
      {r.neto >= 0 ? <><strong className="text-bien">Compensa:</strong> ahorras {euros(r.ahorro)} {r.coste ? <>y cuesta {euros(r.coste)} en toda la hipoteca</> : 'en toda la hipoteca y no cuesta nada'}.</>
        : <><strong className="text-mal">No compensa:</strong> ahorras {euros(r.ahorro)}, pero cuesta {euros(r.coste)} en toda la hipoteca.</>}
      {r.neto > 0 && !!v.pagoUnico && r.recuperas !== undefined && <> Recuperas el pago inicial en {duracion(r.recuperas)}.</>}
    </p>
  );
}

/** Interés sin rebajas y con las marcadas: se puede escribir cualquiera de los dos. */
function Intereses({ h, onCambio }: { h: Hipoteca; onCambio: (h: Partial<Hipoteca>) => void }) {
  const bon = bonificacionActiva(h);
  const pareja = (nombre: string, valor: number, max: number, cambia: (v: number) => void) => (
    <div className="grid grid-cols-2 items-end gap-3">
      <Campo compacto etiqueta={`${nombre} sin rebajas`} valor={valor} min={0} max={max} unidad="%" onCambio={(v) => cambia(redondearTipo(v))} />
      <Campo compacto etiqueta={`${nombre} con lo marcado`} valor={redondearTipo(Math.max(0, valor - bon))} min={0} max={max} unidad="%" onCambio={(v) => cambia(redondearTipo(v + bon))} />
    </div>
  );
  return (
    <div className="space-y-3">
      {(h.tipo !== 'variable' || h.mesesIniciales > 0) && pareja('Interés', h.tin, 25, (tin) => onCambio({ tin }))}
      {h.tipo !== 'fija' && pareja('Euríbor +', h.diferencial, 15, (diferencial) => onCambio({ diferencial }))}
      <p className="text-[0.95rem] text-tinta-2">Escribe el que ponga tu oferta: el otro se calcula solo.</p>
    </div>
  );
}

export function FormProductos({ h, camino, onCambio }: { h: Hipoteca; camino: CaminoEuribor; onCambio: (h: Partial<Hipoteca>) => void }) {
  const vs = h.vinculaciones;
  const editar = (id: string, c: Partial<Vinculacion>) => onCambio({ vinculaciones: vs.map((v) => (v.id === id ? { ...v, ...c } : v)) });
  const anadir = (
    <div>
      <p className="mb-2 font-semibold leading-tight">Añadir</p>
      <div className="flex flex-wrap gap-2">
        {SUGERENCIAS.map((nombre) => (
          <button key={nombre} type="button" className="boton boton-mini" onClick={() => onCambio({ vinculaciones: [...vs, { id: nuevoId(), nombre, bonificacion: 0, costeAnual: 0, activa: true }] })}>
            <Plus aria-hidden className="size-4" />{nombre}
          </button>
        ))}
      </div>
    </div>
  );

  if (!vs.length) {
    return (
      <div className="space-y-4">
        <p className="text-[0.98rem] text-tinta-2">Muchos bancos bajan el interés, normalmente hasta 1 punto, si llevas la nómina o contratas sus seguros. Añade cada producto con lo que rebaja y lo que cuesta, y verás si compensa.</p>
        {anadir}
        <div>
          <button type="button" className="enlace text-left" onClick={() => {
            const total = PRODUCTOS_TIPICOS.reduce((s, p) => s + p.bonificacion, 0);
            onCambio({ vinculaciones: PRODUCTOS_TIPICOS.map((p) => ({ ...p })), tin: redondearTipo(h.tin + total), diferencial: redondearTipo(h.diferencial + total) });
          }}>Ver un ejemplo típico</button>
          <p className="mt-1 text-[0.95rem] text-tinta-2">Tres productos que rebajan 1 punto entre todos. Lo que pagas ahora no cambia.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <Intereses h={h} onCambio={onCambio} />
      {vs.map((v) => (
        <div key={v.id} className="rounded-xl border border-linea bg-fondo p-4">
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1"><CampoTexto etiqueta="Nombre del producto" valor={v.nombre} onCambio={(nombre) => editar(v.id, { nombre })} /></div>
            <div className="pb-1"><BotonQuitar texto={`Quitar ${v.nombre || 'este producto'}`} onClick={() => onCambio({ vinculaciones: vs.filter((x) => x.id !== v.id) })} /></div>
          </div>
          <div className="mt-1.5"><Casilla etiqueta="Lo contrato" activa={v.activa} onCambio={(activa) => editar(v.id, { activa })} /></div>
          <div className="mt-2 grid grid-cols-2 items-end gap-3">
            <Campo compacto etiqueta="Rebaja el interés" valor={v.bonificacion} min={0} max={5} unidad="pts" onCambio={(bonificacion) => editar(v.id, { bonificacion: redondearTipo(bonificacion) })} />
            <Campo compacto etiqueta="Cuesta al año" valor={v.costeAnual} min={0} max={20_000} unidad="€" onCambio={(costeAnual) => editar(v.id, { costeAnual })} />
          </div>
          <div className="mt-3">
            <Campo compacto etiqueta={<><Termino id="prima-unica">Pago único</Termino> al firmar</>} valor={v.pagoUnico ?? 0} min={0} max={200_000} unidad="€" onCambio={(x) => editar(v.id, { pagoUnico: x || undefined })}
              ayuda="Si el banco te pide un pago de una sola vez a cambio de la rebaja. Lo normal es 0." />
          </div>
          <Veredicto h={h} v={v} camino={camino} />
        </div>
      ))}
      {anadir}
      <button type="button" className="boton boton-mini" onClick={() => {
        const total = bonificacionActiva(h);
        onCambio({ vinculaciones: [], tin: redondearTipo(Math.max(0, h.tin - total)), diferencial: redondearTipo(Math.max(0, h.diferencial - total)) });
      }}>Quitar todos</button>
      <p className="text-[0.95rem] text-tinta-2">Si ibas a pagar un seguro de hogar de todos modos, pon solo lo que cuesta de más el del banco.</p>
    </div>
  );
}

/** Compara lo que dice el papel del banco con lo que sale aquí. */
export function ComprobarOferta({ h, r, tae }: { h: Hipoteca; r: Resultado; tae?: number }) {
  const [cuota, setCuota] = useState(0);
  const [taeBanco, setTaeBanco] = useState(0);
  const linea = (nombre: string, banco: number, aqui: number, margen: number, f: (x: number) => string, diferencia = f) => {
    const bien = Math.abs(banco - aqui) <= margen;
    const Icono = bien ? CircleCheck : CircleX;
    return (
      <li className="flex gap-2.5">
        <Icono aria-hidden className={`mt-0.5 size-5 shrink-0 ${bien ? 'text-bien' : 'text-mal'}`} />
        <span>{nombre}: {bien ? <><strong>cuadra</strong>. Aquí sale {f(aqui)}.</> : <><strong>no cuadra</strong>. Aquí sale {f(aqui)}, {diferencia(Math.abs(banco - aqui))} {aqui > banco ? 'más' : 'menos'}.</>}</span>
      </li>
    );
  };
  const maleCuota = cuota > 0 && Math.abs(cuota - r.cuotaInicial) > 0.05;
  const malaTae = taeBanco > 0 && tae !== undefined && Math.abs(taeBanco - tae) > 0.02;
  return (
    <div className="space-y-4">
      <p className="text-[0.98rem] text-tinta-2">Coge la oferta del banco (la <Termino id="fein">FEIN</Termino>) y copia arriba el préstamo, el plazo, el interés, los productos con su nombre y las comisiones. Después escribe aquí lo que pone el papel:</p>
      <div className="grid grid-cols-2 items-end gap-3">
        <Campo compacto etiqueta="Cuota que te dicen" valor={cuota} min={0} max={200_000} unidad="€" onCambio={setCuota} />
        <Campo compacto etiqueta={<><Termino id="tae">TAE</Termino> que te dicen</>} valor={taeBanco} min={0} max={40} unidad="%" onCambio={setTaeBanco} />
      </div>
      {(cuota > 0 || taeBanco > 0) && (
        <div role="status" className="space-y-3">
          <ul className="space-y-1.5">
            {cuota > 0 && linea('Cuota', cuota, r.cuotaInicial, 0.05, eurosCent)}
            {taeBanco > 0 && tae !== undefined && linea('TAE', taeBanco, tae, 0.02, pct, (x) => pct(x).replace('%', 'puntos'))}
          </ul>
          {maleCuota && <p className="text-[0.98rem]">Repasa el préstamo, el plazo y el interés con las rebajas. Si todo está igual, pregunta al banco por qué la cuota es otra.</p>}
          {malaTae && !maleCuota && <p className="text-[0.98rem]">Suele ser por un gasto que falta o sobra: tasación, apertura, seguros o pagos únicos{h.tipo === 'fija' ? '' : ', o por el Euríbor que ha usado el banco'}. Pídele el desglose.</p>}
        </div>
      )}
      <Nota>Compara siempre con el mismo plazo y el mismo préstamo. La FEIN obliga al banco: no puede cambiarla mientras esté en vigor, al menos 10 días.</Nota>
    </div>
  );
}
