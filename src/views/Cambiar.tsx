// Estrategia 5: ya tengo hipoteca, ¿me compensa cambiarla?
import { useDeferredValue, useMemo } from 'react';
import { Lineas, marcas } from '../components/graficos.tsx';
import { SelectorOferta } from '../components/ofertas.tsx';
import { Campo, Casilla, Cifra, Nota, Opciones, Termino } from '../components/ui.tsx';
import { condicionesTipicas } from '../datos/index.ts';
import { useEstado, useRecordado } from '../estado.tsx';
import { aplicarOferta, cambiarTipo, crearCamino, hipotecaNueva, redondearTipo } from '../lib/caso.ts';
import { valorarCambio } from '../lib/estrategias.ts';
import { duracion, euros, eurosCent, eurosEje } from '../lib/formato.ts';
import type { Hipoteca, Resultado, TipoHipoteca } from '../lib/motor.ts';
import { SelectorEuribor } from './Simulador.tsx';

type Via = 'novacion' | 'subrogacion' | 'cancelar';
const VIAS: Record<Via, { texto: string; gastos: number; explica: string }> = {
  novacion: { texto: 'Tu banco', gastos: 0, explica: 'Tu banco te cambia las condiciones (novación). Puede cobrarte una comisión si está en tu contrato, y una tasación.' },
  subrogacion: { texto: 'Otro banco', gastos: 350, explica: 'Otro banco se queda con tu hipoteca (subrogación). Tú pagas la tasación y, si la hay, la comisión de tu banco.' },
  cancelar: { texto: 'Hipoteca nueva', gastos: 1500, explica: 'Cancelas la que tienes y firmas otra. A la tasación se suma quitar la hipoteca vieja del Registro: unos 1.500 € en total.' },
};

const conCoste = (h: Hipoteca, costeAnual: number, pagoUnico = 0): Hipoteca => ({
  ...h, vinculaciones: costeAnual > 0 || pagoUnico > 0 ? [{ id: 'productos', nombre: 'Seguros y productos', bonificacion: 0, costeAnual, ...(pagoUnico > 0 && { pagoUnico }), activa: true }] : [],
});

export function Cambiar() {
  const { caso, cambiar, cambiarHipoteca } = useEstado();
  const [deuda, setDeuda] = useRecordado('cambiar-deuda', 150_000);
  const [quedan, setQuedan] = useRecordado('cambiar-quedan', 22);
  const [actual, setActual] = useRecordado<Hipoteca>('cambiar-actual', () => ({ ...hipotecaNueva('variable'), mesesIniciales: 0, diferencial: 1, tin: 4 }));
  const [costeActual, setCosteActual] = useRecordado('cambiar-seguros', 400);
  const [nueva, setNueva] = useRecordado<Hipoteca>('cambiar-nueva', () => hipotecaNueva('fija'));
  const [costeNuevo, setCosteNuevo] = useRecordado('cambiar-seguros-nueva', 400);
  const [pagoUnico, setPagoUnico] = useRecordado('cambiar-pago-unico', 0);
  const [otroPlazo, setOtroPlazo] = useRecordado('cambiar-otro-plazo', false);
  const [aniosNueva, setAniosNueva] = useRecordado('cambiar-anios', 22);
  const [via, setVia] = useRecordado<Via>('cambiar-via', 'subrogacion', (v) => v in VIAS);
  const [gastos, setGastos] = useRecordado('cambiar-gastos', VIAS.subrogacion.gastos);
  const [comision, setComision] = useRecordado('cambiar-comision', 0);

  const camino = useMemo(() => crearCamino(caso.escenario), [caso.escenario]);
  const entrada = useDeferredValue(useMemo(() => ({
    actual: conCoste({ ...actual, capital: deuda, meses: quedan * 12 }, costeActual),
    nueva: conCoste({ ...nueva, capital: deuda, meses: (otroPlazo ? aniosNueva : quedan) * 12 }, costeNuevo, pagoUnico),
    euribor: camino, comision, gastos,
  }), [actual, nueva, deuda, quedan, costeActual, costeNuevo, pagoUnico, otroPlazo, aniosNueva, camino, comision, gastos]));
  const r = useMemo(() => valorarCambio(entrada), [entrada]);

  const elegirVia = (v: Via) => { setVia(v); setGastos(VIAS[v].gastos); setComision(v !== 'novacion' && actual.tipo === 'fija' ? 2 : 0); };
  const elegirActual = (t: 'fija' | 'variable') => { setActual((h) => ({ ...h, tipo: t })); setComision(t === 'fija' && via !== 'novacion' ? 2 : 0); };

  const pago = (x: Resultado, mes = 0) => (x.filas[mes] ? x.filas[mes].cuota + x.filas[mes].productos : 0);
  const anios = Math.ceil(Math.max(r.seguir.meses, r.cambiar.meses) / 12);
  const xs = Array.from({ length: anios + 1 }, (_, i) => i);
  const acumulado = (x: Resultado, inicial: number) => {
    let s = inicial;
    return xs.map((a) => { if (a) s += x.filas.slice((a - 1) * 12, a * 12).reduce((t, f) => t + f.interes + f.productos, 0); return s; });
  };
  const alarga = entrada.nueva.meses > entrada.actual.meses;
  const compensa = r.ahorro > 0;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(300px,4fr)_8fr]">
      <section className="panel divide-y divide-linea px-5 [&>div]:space-y-5 [&>div]:py-5" aria-label="Datos">
        <div>
          <h2 className="text-[1.25rem]">La que tienes</h2>
          <Campo etiqueta="¿Cuánto debes?" valor={deuda} min={1000} max={20_000_000} unidad="€" deslizador={{ min: 10_000, max: 500_000, paso: 1000 }} onCambio={setDeuda} />
          <Campo etiqueta="¿Cuántos años te quedan?" valor={quedan} min={1} max={40} entero unidad="años" deslizador={{ paso: 1 }} onCambio={setQuedan} />
          <Opciones etiqueta="Ahora pagas un interés" valor={actual.tipo === 'fija' ? 'fija' : 'variable'} onCambio={elegirActual} opciones={[{ valor: 'fija', texto: 'Fijo' }, { valor: 'variable', texto: 'Variable' }]} />
          {actual.tipo === 'fija'
            ? <Campo etiqueta="Interés que pagas" valor={actual.tin} min={0} max={25} unidad="%" onCambio={(v) => setActual({ ...actual, tin: redondearTipo(v) })} />
            : <Campo etiqueta={<>Euríbor + <Termino id="diferencial">diferencial</Termino></>} valor={actual.diferencial} min={0} max={15} unidad="%" onCambio={(v) => setActual({ ...actual, diferencial: redondearTipo(v) })} ayuda="Se supone que te revisan la cuota ahora." />}
          <Campo etiqueta="Seguros que te obliga a tener, al año" valor={costeActual} min={0} max={20_000} unidad="€" onCambio={setCosteActual} />
        </div>
        <div>
          <h2 className="text-[1.25rem]">La que te ofrecen</h2>
          <SelectorOferta clave="cambiar" h={{ ...nueva, capital: deuda, meses: entrada.nueva.meses }} etiqueta="Carga una oferta publicada" zona={caso.comunidad} onElegir={(o) => { const antes = nueva; setNueva(aplicarOferta({ ...nueva, capital: deuda }, o)); return () => setNueva(antes); }} ayuda="O escribe tú las condiciones." />
          <Opciones<TipoHipoteca> etiqueta="Tipo" valor={nueva.tipo} onCambio={(t) => setNueva(cambiarTipo(nueva, t))} opciones={[{ valor: 'fija', texto: 'Fija' }, { valor: 'mixta', texto: 'Mixta' }, { valor: 'variable', texto: 'Variable' }]} />
          {(nueva.tipo !== 'variable' || nueva.mesesIniciales > 0) && <Campo etiqueta={nueva.tipo === 'fija' ? 'Interés' : 'Interés de la primera etapa'} valor={nueva.tin} min={0} max={25} unidad="%" onCambio={(v) => setNueva({ ...nueva, tin: redondearTipo(v) })} />}
          {nueva.tipo !== 'fija' && (
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Dura (años)" valor={nueva.mesesIniciales / 12} min={nueva.tipo === 'mixta' ? 1 : 0} max={40} onCambio={(a) => setNueva({ ...nueva, mesesIniciales: Math.round(a * 12), tin: nueva.tin || condicionesTipicas(nueva.tipo).tin })} />
              <Campo etiqueta="Luego Euríbor +" valor={nueva.diferencial} min={0} max={15} unidad="%" onCambio={(v) => setNueva({ ...nueva, diferencial: redondearTipo(v) })} />
            </div>
          )}
          <Campo etiqueta="Seguros que pide, al año" valor={costeNuevo} min={0} max={20_000} unidad="€" onCambio={setCosteNuevo} />
          <Campo etiqueta={<><Termino id="prima-unica">Pago único</Termino> al firmar</>} valor={pagoUnico} min={0} max={200_000} unidad="€" onCambio={setPagoUnico} ayuda="Si el banco te pide un pago de una sola vez a cambio de bajar el interés. Lo normal es 0." />
          <div>
            <Casilla etiqueta="Cambiar también los años" activa={otroPlazo} onCambio={(si) => { setOtroPlazo(si); setAniosNueva(quedan); }} />
            {otroPlazo && <div className="mt-2"><Campo etiqueta="Años de la nueva" valor={aniosNueva} min={1} max={40} entero unidad="años" onCambio={setAniosNueva} /></div>}
          </div>
        </div>
        <div>
          <h2 className="text-[1.25rem]">El cambio</h2>
          <Opciones<Via> etiqueta="¿Con quién?" valor={via} onCambio={elegirVia} opciones={(Object.keys(VIAS) as Via[]).map((v) => ({ valor: v, texto: VIAS[v].texto }))} />
          <p className="!mt-2 text-[0.95rem] leading-snug text-tinta-2">{VIAS[via].explica}</p>
          <div className="grid grid-cols-2 items-end gap-3">
            <Campo etiqueta="Comisión de tu banco" valor={comision} min={0} max={5} unidad="%" onCambio={setComision} />
            <Campo etiqueta="Otros gastos" valor={gastos} min={0} max={50_000} unidad="€" onCambio={setGastos} />
          </div>
          <Campo etiqueta="Apertura de la nueva" valor={nueva.comisionApertura} min={0} max={5} unidad="%" onCambio={(comisionApertura) => setNueva({ ...nueva, comisionApertura })} />
        </div>
        {(actual.tipo !== 'fija' || nueva.tipo !== 'fija') && <div><SelectorEuribor escenario={caso.escenario} onCambio={(escenario) => cambiar({ escenario })} /></div>}
      </section>

      <div className="min-w-0 space-y-6">
        <section className="panel p-5 sm:p-7" aria-label="Resultado">
          <p className="text-[1.3rem] font-semibold leading-snug">{compensa ? `Cambiar te ahorra ${euros(r.ahorro)} hasta que termines de pagar.` : r.ahorro === 0 ? 'Te da igual cambiar o quedarte.' : `No compensa: cambiar te costaría ${euros(-r.ahorro)} más.`}</p>
          <p className="mt-2 text-tinta-2">{r.gastos > 0 ? <>Ya están {compensa ? 'descontados' : 'incluidos'} los {euros(r.gastos)} que cuesta el cambio.</> : 'No has puesto ningún gasto por el cambio.'}{' '}
            {compensa && r.recuperas !== undefined && r.gastos > 0 && <>Los recuperas en <strong className="text-tinta">{duracion(r.recuperas)}</strong>: si vas a vender la casa antes, no te compensa.</>}</p>
          <div className="mt-6 grid gap-5 border-t border-linea pt-5 sm:grid-cols-3">
            <Cifra etiqueta="Pagas ahora al mes" valor={eurosCent(pago(r.seguir))} nota="Cuota y seguros" />
            <Cifra etiqueta="Pagarías al mes" valor={eurosCent(pago(r.cambiar))} nota={r.cambiar.primerCambio ? `Desde el año ${Math.ceil(r.cambiar.primerCambio.mes / 12)}: ${eurosCent(pago(r.cambiar, r.cambiar.primerCambio.mes - 1))}` : 'Cuota y seguros'} />
            <Cifra etiqueta="Diferencia al mes" valor={eurosCent(Math.abs(pago(r.seguir) - pago(r.cambiar)))} nota={pago(r.cambiar) <= pago(r.seguir) ? 'menos que ahora' : 'más que ahora'} />
          </div>
          <button type="button" className="boton mt-6" onClick={() => { cambiar({ nombre: 'La que me ofrecen' }); cambiarHipoteca({ ...entrada.nueva, amortizaciones: [], tasacion: gastos + Math.round((deuda * comision) / 100) }); location.hash = '#/simulador'; }}>Ver la nueva mes a mes</button>
        </section>
        {alarga && <Nota tipo="aviso">La nueva dura {duracion(entrada.nueva.meses - entrada.actual.meses)} más. Parte de lo que baja la cuota es por eso, no porque sea mejor: fíjate en el ahorro total.</Nota>}
        <section className="panel p-4 sm:p-6">
          <h2 className="mb-1">Lo que te va costando cada una</h2>
          <p className="mb-4 text-tinta-2">Intereses, seguros y gastos que llevas pagados. Donde se cruzan las líneas, ya has recuperado el gasto de cambiar.</p>
          <Lineas descripcion="Coste acumulado de seguir igual y de cambiar." xs={xs} marcasX={marcas(0, anios, 6).filter(Number.isInteger)} titulo={(a) => (a ? `Tras ${a} ${a === 1 ? 'año' : 'años'}` : 'Al empezar')} etiquetaX={String}
            formato={euros} formatoEje={eurosEje} pie="Eje horizontal: años desde hoy."
            series={[{ nombre: 'Seguir igual', color: 'var(--interes)', valores: acumulado(r.seguir, 0) }, { nombre: 'Cambiar', color: 'var(--extra)', valores: acumulado(r.cambiar, r.gastos) }]} />
        </section>
        <Nota>
          <p><strong>Cuánto puede cobrarte tu banco</strong> si firmaste después de junio de 2019 (busca en la escritura «reembolso anticipado»):</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            <li>Interés fijo: hasta el 2 % los 10 primeros años y el 1,5 % después.</li>
            <li>Variable: hasta el 0,25 % los 3 primeros años o el 0,15 % los 5 primeros.</li>
            <li>De variable a fija, o a una mixta con 3 años fijos o más: hasta el 0,05 % los 3 primeros años y nada después.</li>
          </ul>
          <p className="mt-1.5">Y nunca más de lo que pierda. Las hipotecas anteriores tienen las comisiones de su contrato.</p>
        </Nota>
      </div>
    </div>
  );
}
