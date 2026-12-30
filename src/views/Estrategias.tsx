import { useDeferredValue, useMemo, useState } from 'react';
import { Columnas, Lineas } from '../components/graficos.tsx';
import { condiciones, enZona, marcarEnSimulador, noEncaja, nombreOferta, PLURALES, ZONAS } from '../components/ofertas.tsx';
import { Cabecera, Campo, Cifra, Nota, Opciones, Selector, Termino } from '../components/ui.tsx';
import { euriborActual, mercado, ofertas, type Oferta } from '../datos/index.ts';
import { useEstado, useRecordado, useZona } from '../estado.tsx';
import { aplicarOferta, cambiarTipo, crearCamino, describir, hipotecaNueva, redondearTipo, tieneSinProductos } from '../lib/caso.ts';
import { amortizarOAhorrar, amortizarSegunAnio, presupuestoParaTerminar } from '../lib/estrategias.ts';
import { conSigno, duracion, euros, eurosCent, eurosEje, mesLargo, pct } from '../lib/formato.ts';
import { euriborConstante, simular, type Hipoteca, type Resultado, type TipoHipoteca } from '../lib/motor.ts';
import { Cambiar } from './Cambiar.tsx';
import { SelectorEuribor } from './Simulador.tsx';

const PESTANAS = [
  { id: 'rapido', texto: 'Acabar en pocos años' },
  { id: 'guardar', texto: '¿Amortizar o guardar?' },
  { id: 'cuando', texto: '¿Cuándo y cómo amortizar?' },
  { id: 'ofertas', texto: '¿Qué oferta sale mejor?' },
  { id: 'cambiar', texto: '¿Cambiar de hipoteca?' },
] as const;

const NOMBRES: Record<TipoHipoteca, string> = { fija: 'Fija', mixta: 'Mixta', variable: 'Variable' };
const anios = (n: number) => `${n} ${n === 1 ? 'año' : 'años'}`;

/** Condiciones de cada tipo: las del simulador si coincide el tipo; si no, las del mercado. */
function delTipo(h: Hipoteca, tipo: TipoHipoteca): Hipoteca {
  return { ...(h.tipo === tipo ? h : cambiarTipo(h, tipo)), amortizaciones: [] };
}

function DatosPrestamo() {
  const { caso, cambiarHipoteca } = useEstado();
  return (
    <>
      <Campo etiqueta="¿Cuánto pides?" valor={caso.hipoteca.capital} min={1000} max={20_000_000} unidad="€" deslizador={{ min: 20_000, max: 640_000, paso: 5000 }} onCambio={(capital) => cambiarHipoteca({ capital })} />
      <Campo etiqueta="¿A cuántos años la firmas?" valor={caso.hipoteca.meses / 12} min={1} max={50} entero unidad="años" deslizador={{ min: 5, max: 40, paso: 1 }} onCambio={(a) => cambiarHipoteca({ meses: a * 12 })} />
    </>
  );
}

// ── 1. Acabar en pocos años ─────────────────────────────────────────────────

function Rapido() {
  const { caso, cambiar, cambiarHipoteca } = useEstado();
  const [meta, setMeta] = useRecordado('rapido-meta', 7);
  const [comision, setComision] = useRecordado('rapido-comision', 2);
  const [hasta, setParar] = useRecordado('rapido-parar', 3);
  // Si se baja la meta, no se puede parar después de haber acabado
  const parar = Math.min(hasta, Math.max(1, meta - 1));
  const h = useDeferredValue(caso.hipoteca);
  const camino = useMemo(() => crearCamino(caso.escenario), [caso.escenario]);

  const casos = useMemo(() => (['fija', 'mixta', 'variable'] as const).map((tipo) => {
    const x: Hipoteca = { ...delTipo(h, tipo), comisionAmortFijo: comision, comisionAmortVariable: comision > 0 ? 0.25 : 0, mesesComisionVariable: 36 };
    const plan = presupuestoParaTerminar(x, camino, meta * 12);
    return { tipo, h: x, normal: simular(x, camino), plan };
  }), [h, camino, meta, comision]);

  const [fija, mixta] = casos;
  const freno = useMemo(() => {
    if (!mixta.plan) return undefined;
    const { mensual } = mixta.plan;
    return simular(mixta.h, camino, { presupuesto: (mes, cuota, prod) => (mes <= parar * 12 ? mensual : cuota + prod) });
  }, [mixta, camino, parar]);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(300px,4fr)_8fr]">
      <section className="panel space-y-5 p-5" aria-label="Datos">
        <DatosPrestamo />
        <Campo etiqueta="¿En cuántos años quieres acabar?" valor={meta} min={1} max={40} entero unidad="años" deslizador={{ min: 2, max: 25, paso: 1 }} onCambio={setMeta} />
        <Campo etiqueta={<><Termino id="comision-amortizacion">Comisión por amortizar</Termino> a interés fijo</>} valor={comision} min={0} max={2} unidad="%" onCambio={setComision} ayuda="El 2 % es el máximo legal. Muchas hipotecas cobran menos, y si los tipos han subido desde que firmaste no pueden cobrarte." />
        <div className="border-t border-linea pt-5"><SelectorEuribor escenario={caso.escenario} onCambio={(escenario) => cambiar({ escenario })} /></div>
      </section>

      <div className="min-w-0 space-y-6">
        {fija.plan && mixta.plan ? (
          <>
            <section className="panel p-5 sm:p-7" aria-label="Resultado">
              <p className="text-[1.3rem] font-semibold leading-snug">Es posible si puedes poner unos {euros(mixta.plan.mensual)} cada mes durante {anios(meta)}.</p>
              <p className="mt-2 text-tinta-2">La cuota normal de esa mixta es de {eurosCent(mixta.normal.cuotaInicial)}; el resto, unos {euros(mixta.plan.mensual - mixta.normal.cuotaInicial)} al mes, es dinero extra que amortizas. Para que no pase del 35 % de lo que ganáis en casa harían falta unos {euros(mixta.plan.mensual / 0.35)} netos al mes.</p>
              <div className="mt-5 overflow-x-auto">
                <table className="tabla">
                  <thead><tr><th>Hipoteca</th><th>Pones al mes</th><th>Intereses</th><th>Comisión</th><th>Coste en {anios(meta)}</th><th>Coste sin amortizar</th></tr></thead>
                  <tbody>{casos.map((c) => c.plan && (
                    <tr key={c.tipo}>
                      <td><strong>{NOMBRES[c.tipo]}</strong><span className="block text-[0.9rem] leading-tight text-tinta-2">{describir(c.h)}</span></td>
                      <td>{euros(c.plan.mensual)}</td><td>{euros(c.plan.resultado.intereses)}</td><td>{euros(c.plan.resultado.comisiones)}</td>
                      <td className="font-semibold">{euros(c.plan.resultado.coste)}</td><td>{euros(c.normal.coste)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </section>

            <section className="panel p-5 sm:p-7">
              <h2>¿De dónde sale el ahorro?</h2>
              <div className="mt-4 grid gap-6 sm:grid-cols-2">
                <Cifra etiqueta={`Por acabar en ${anios(meta)}`} color="var(--extra)" valor={euros(fija.normal.coste - fija.plan.resultado.coste)} nota="Lo que ahorras con una hipoteca fija normal, solo por devolverla deprisa." />
                <Cifra etiqueta="Por elegir mixta en vez de fija" color="var(--serie-3)" valor={conSigno(fija.plan.resultado.coste - mixta.plan.resultado.coste, euros)} nota="Lo que añade el interés más bajo de los primeros años." />
              </div>
              <p className="mt-5">{fija.normal.coste - fija.plan.resultado.coste > 2 * Math.abs(fija.plan.resultado.coste - mixta.plan.resultado.coste) && <>Casi todo el ahorro viene de <strong>devolver rápido</strong>, no del tipo de hipoteca. </>}
                {mixta.plan.resultado.coste < fija.plan.resultado.coste ? 'La mixta encaja bien porque, cuando llega la etapa variable, ya debes poco y el Euríbor te afecta menos. Pero solo si de verdad mantienes el ritmo.' : 'Con estas condiciones, la fija sale mejor que la mixta incluso pagando rápido.'}</p>
              <button type="button" className="boton boton-marca mt-5" onClick={() => {
                cambiar({ nombre: `Mixta en ${anios(meta)}` });
                cambiarHipoteca({ ...mixta.h, amortizaciones: [{ id: 'plan', importe: mixta.plan!.mensual, mes: 1, cadaMeses: 1, modo: 'plazo', total: true }] });
                location.hash = '#/simulador';
              }}>Ver este plan mes a mes</button>
            </section>

            {freno && (
              <section className="panel p-5 sm:p-7">
                <h2>¿Y si tienes que parar?</h2>
                <div className="mt-4 max-w-xs"><Campo etiqueta="Dejas de amortizar a los" valor={parar} min={1} max={Math.max(1, meta - 1)} entero unidad="años" onCambio={setParar} /></div>
                <p className="mt-4">Te quedarían <strong>{euros(freno.filas[parar * 12 - 1]?.saldo ?? 0)}</strong> por devolver y volverías a la cuota normal, que podría llegar a <strong>{eurosCent(Math.max(0, ...freno.filas.slice(parar * 12).map((f) => f.cuota)))}</strong> con este Euríbor. Terminarías en {duracion(freno.meses)} y el coste total sería de {euros(freno.coste)}. Lo ya amortizado no se pierde.</p>
              </section>
            )}
          </>
        ) : <Nota>Con ese plazo la hipoteca ya termina a tiempo sin amortizar. Elige menos años para acabar antes.</Nota>}
        <Nota tipo="aviso">Antes de hacerlo, guarda un colchón de 3 a 6 meses de gastos. El dinero que amortizas no lo puedes recuperar si te hace falta.</Nota>
      </div>
    </div>
  );
}

// ── 2. Amortizar o guardar ──────────────────────────────────────────────────

function Guardar() {
  const { caso } = useEstado();
  const [tipo, setTipo] = useRecordado<'fija' | 'mixta'>('guardar-tipo', caso.hipoteca.tipo === 'fija' ? 'fija' : 'mixta');
  const [extra, setExtra] = useRecordado('guardar-extra', 500);
  const [rentabilidad, setRentabilidad] = useRecordado('guardar-rinde', mercado.deposito.valor);
  const [impuesto, setImpuesto] = useRecordado('guardar-impuesto', 19);
  const [horizonte, setHorizonte] = useRecordado('guardar-anios', 10);
  const [deduccion, setDeduccion] = useRecordado('guardar-deduccion', 0);
  const base = useDeferredValue(caso.hipoteca);
  const camino = useMemo(() => crearCamino(caso.escenario), [caso.escenario]);
  const h = useMemo(() => delTipo(base, tipo), [base, tipo]);
  const n = Math.min(horizonte, h.meses / 12);
  const r = useMemo(() => amortizarOAhorrar({ hipoteca: h, euribor: camino, extra, rentabilidad, impuesto, anios: n, deduccion }), [h, camino, extra, rentabilidad, impuesto, n, deduccion]);

  const xs = Array.from({ length: n + 1 }, (_, i) => i);
  const ventaja = (o: { neto: number[] }) => xs.map((a) => (a ? o.neto[a * 12 - 1] - r.guardar.neto[a * 12 - 1] : 0));
  const final = (o: { neto: number[] }) => o.neto[o.neto.length - 1] - r.guardar.neto[r.guardar.neto.length - 1];
  const vAmortizar = final(r.amortizar);
  const vEsperar = r.esperar ? final(r.esperar) : -Infinity;
  const mejor = Math.max(vAmortizar, vEsperar, 0);
  const opciones = [
    { nombre: 'Amortizar cada mes', o: r.amortizar },
    ...(r.esperar ? [{ nombre: 'Guardar y amortizar al acabar la etapa fija', o: r.esperar }] : []),
    { nombre: 'Guardar siempre', o: r.guardar },
  ];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(300px,4fr)_8fr]">
      <section className="panel space-y-5 p-5" aria-label="Datos">
        <Opciones etiqueta="Tu hipoteca" valor={tipo} onCambio={setTipo} opciones={[{ valor: 'fija', texto: 'Fija' }, { valor: 'mixta', texto: 'Mixta' }]} />
        <DatosPrestamo />
        <Campo etiqueta="Te sobran cada mes" valor={extra} min={0} max={100_000} unidad="€" deslizador={{ min: 0, max: 3000, paso: 50 }} onCambio={setExtra} />
        <Campo etiqueta="Lo que rinde tu ahorro al año" valor={rentabilidad} min={0} max={15} unidad="%" deslizador={{ min: 0, max: 8, paso: 0.05 }} onCambio={(v) => setRentabilidad(redondearTipo(v))}
          ayuda={`Un depósito a un año paga de media el ${pct(mercado.deposito.valor)} (${mesLargo(mercado.deposito.mes)}).`} />
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Impuestos" valor={impuesto} min={0} max={50} unidad="%" onCambio={setImpuesto} />
          <Campo etiqueta="Comparar a los" valor={horizonte} min={1} max={40} entero unidad="años" onCambio={setHorizonte} />
        </div>
        <Selector etiqueta="¿Te deduces la vivienda en la renta?" valor={deduccion} opciones={[{ valor: 0, texto: 'No' }, { valor: 1, texto: 'Sí, una persona' }, { valor: 2, texto: 'Sí, dos personas' }]} onCambio={setDeduccion}
          ayuda="Solo si compraste antes de 2013. Hacienda te devuelve el 15 % de lo que pagas, hasta 9.040 € por persona y año." />
      </section>

      <div className="min-w-0 space-y-6">
        <section className="panel p-5 sm:p-7" aria-label="Resultado">
          <p className="text-[1.3rem] font-semibold leading-snug">
            {mejor <= 1 ? `Guardar te deja mejor a los ${anios(n)}.`
              : vEsperar > vAmortizar ? `Lo mejor: guardar durante la etapa fija y amortizar de golpe después. Ganas ${euros(vEsperar - Math.max(0, vAmortizar))} más que con la siguiente opción.`
                : `Amortizar te deja ${euros(vAmortizar)} mejor a los ${anios(n)}.`}
          </p>
          <p className="mt-2 text-tinta-2">{r.equilibrio !== undefined ? <>En {n === 1 ? 'ese año' : `esos ${n} años`}, amortizar gana si tu ahorro rinde menos del <strong className="text-tinta">{pct(r.equilibrio)}</strong> anual antes de impuestos. Si rinde más, gana guardar.</> : extra > 0 && vAmortizar < 0 && 'En tan poco tiempo, la comisión se come lo que ahorrarías amortizando.'}{r.esperar && Math.abs(vEsperar - vAmortizar) < 150 && vAmortizar > 0 && ' Esperar al final de la etapa fija da casi lo mismo, y mientras tanto conservas el dinero.'}</p>
          <div className="mt-5 overflow-x-auto">
            <table className="tabla">
              <thead><tr><th>A los {anios(n)}</th><th>Ahorrado</th><th>Debes</th>{deduccion > 0 && <th>Devuelto por Hacienda</th>}<th>Diferencia</th></tr></thead>
              <tbody>{opciones.map(({ nombre, o }) => (
                <tr key={nombre}><td>{nombre}</td><td>{euros(o.ahorro)}</td><td>{euros(o.deuda)}</td>{deduccion > 0 && <td>{euros(o.devuelto)}</td>}<td className="font-semibold">{o === r.guardar ? 'referencia' : conSigno(final(o), euros)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </section>
        <section className="panel p-4 sm:p-6">
          <h2 className="mb-1">Ventaja frente a guardar el dinero</h2>
          <p className="mb-4 text-tinta-2">Por encima de cero, esa opción va ganando. Todas gastan lo mismo cada mes.</p>
          <Lineas descripcion="Ventaja en euros frente a guardar siempre." xs={xs} marcasX={xs.filter((a) => a % (n > 14 ? 5 : n > 7 ? 2 : 1) === 0)} titulo={(a) => (a ? `Tras ${anios(a)}` : 'Al empezar')} etiquetaX={String}
            formato={(v) => conSigno(v, euros)} formatoEje={eurosEje} pie="Eje horizontal: años."
            series={[
              { nombre: 'Amortizar cada mes', color: 'var(--extra)', valores: ventaja(r.amortizar) },
              ...(r.esperar ? [{ nombre: 'Guardar y amortizar tras la etapa fija', color: 'var(--serie-3)', valores: ventaja(r.esperar) }] : []),
            ]} />
        </section>
        <Nota>Guardar tiene una ventaja que no sale en los números: puedes usar ese dinero si lo necesitas. Amortizar tiene otra: el ahorro es seguro y no depende de los mercados.</Nota>
      </div>
    </div>
  );
}

// ── 3. Cuándo y cómo ────────────────────────────────────────────────────────

function Cuando() {
  const { caso } = useEstado();
  const [importe, setImporte] = useRecordado('cuando-importe', 10_000);
  const h = useDeferredValue(caso.hipoteca);
  const camino = useMemo(() => crearCamino(caso.escenario), [caso.escenario]);
  const todos = useMemo(() => amortizarSegunAnio(h, camino, importe, Array.from({ length: Math.floor(h.meses / 12) - 1 }, (_, i) => i + 1)), [h, camino, importe]);
  const elegidos = todos.filter((t) => t.anio === 1 || t.anio % 5 === 0);
  const primero = todos[0];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(300px,4fr)_8fr]">
      <section className="panel space-y-5 p-5" aria-label="Datos">
        <DatosPrestamo />
        <Campo etiqueta="¿Cuánto amortizas de golpe?" valor={importe} min={100} max={5_000_000} unidad="€" deslizador={{ min: 1000, max: 100_000, paso: 1000 }} onCambio={setImporte} />
        <p className="text-[0.98rem] text-tinta-2">Usa la hipoteca {h.tipo} de tu <a className="enlace" href="#/simulador">simulador</a>: {describir(h)}.</p>
      </section>
      <div className="min-w-0 space-y-6">
        <section className="panel p-4 sm:p-6">
          <h2>Cuanto antes, más ahorras</h2>
          <p className="mb-4 mt-2 text-tinta-2">Lo que ahorras en total por meter {euros(importe)} una sola vez, según el año en que lo haces, reduciendo plazo.</p>
          <Columnas descripcion="Ahorro según el año de la amortización." series={[{ nombre: 'Ahorro', color: 'var(--extra)' }]} formato={euros} formatoEje={eurosEje}
            columnas={todos.map((t) => ({ titulo: `Tras ${anios(t.anio)}`, corto: String(t.anio), valores: [Math.max(0, t.ahorroPlazo)] }))} />
          <p className="mt-4">Nunca es «tarde»: al final ahorras menos porque queda menos tiempo, pero cada euro que amortizas te sigue ahorrando el interés de tu hipoteca, año tras año.</p>
          {h.tipo !== 'fija' && <p className="mt-3 text-[0.98rem] text-tinta-2">Si la gráfica da un salto cuando empieza la etapa variable, es por esto: con un interés más alto, el mismo dinero recorta más meses, y después pagas una cuota algo mayor durante menos tiempo.</p>}
        </section>
        <section className="panel p-4 sm:p-6">
          <h2>¿Bajar el plazo o la cuota?</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="tabla">
              <thead>
                <tr><th rowSpan={2}>Amortizas tras</th><th colSpan={2} className="!text-center">Si reduces el plazo</th><th colSpan={2} className="!text-center">Si reduces la cuota</th></tr>
                <tr><th>Ahorras</th><th>Acabas antes</th><th>Ahorras</th><th>Pagas menos</th></tr>
              </thead>
              <tbody>{elegidos.map((t) => (
                <tr key={t.anio}><td>{anios(t.anio)}</td><td className="font-semibold">{euros(t.ahorroPlazo)}</td><td>{duracion(t.mesesMenos)}</td><td className="font-semibold">{euros(t.ahorroCuota)}</td><td>{eurosCent(t.cuotaMenos)}/mes</td></tr>
              ))}</tbody>
            </table>
          </div>
          {primero && <p className="mt-4">Reducir el plazo ahorra más porque sigues pagando la misma cuota: devuelves más deprisa. Si reduces la cuota pero cada mes amortizas lo que te has ahorrado, el resultado es casi el mismo, con la tranquilidad de poder parar.</p>}
        </section>
      </div>
    </div>
  );
}

// ── 4. Qué oferta sale mejor ────────────────────────────────────────────────

/** ¿El banco publica lo que cobra por amortizar una parte? */
const comisionConocida = (o: Oferta) => (o.tipo === 'variable' ? o.comisionVariable : o.comision) !== undefined;

const VISIBLES = 12;

function Ofertas() {
  const { caso, cambiar } = useEstado();
  const [mensual, setMensual] = useRecordado('ofertas-mensual', 0);
  const [seguros, setSeguros] = useRecordado('ofertas-seguros', 400);
  const [orden, setOrden] = useRecordado<'igual' | 'peor'>('ofertas-orden', 'igual');
  const [zona, setZona] = useZona();
  const [tipo, setTipo] = useRecordado<'todas' | TipoHipoteca>('ofertas-tipo', 'todas');
  const [productos, setProductos] = useRecordado<'con' | 'sin'>('ofertas-productos', 'con');
  const [todas, setTodas] = useState(false);
  const { capital, meses } = useDeferredValue(caso.hipoteca);
  const d = useDeferredValue({ mensual, seguros });
  const hoy = redondearTipo(euriborActual.valor);
  const sin = productos === 'sin';

  const elegidas = useMemo(() => ofertas.ofertas.filter((o) => enZona(o, zona) && (tipo === 'todas' || o.tipo === tipo) && (!sin || tieneSinProductos(o))), [zona, tipo, sin]);
  const filas = useMemo(() => {
    const escenarios = [Math.max(-0.5, hoy - 1.5), hoy, hoy + 2].map(euriborConstante);
    return elegidas.map((o) => {
      const h = aplicarOferta(hipotecaNueva(o.tipo, capital, meses), o, { costeSeguros: d.seguros, sinProductos: sin });
      const rs: Resultado[] = escenarios.map((e) => simular(h, e, d.mensual ? { presupuesto: (_, cuota, prod) => Math.max(d.mensual, cuota + prod) } : {}));
      return { o, h, rs, peor: Math.max(...rs.map((r) => r.coste)), falla: noEncaja(o, capital, meses) };
    });
  }, [elegidas, capital, meses, d, sin, hoy]);

  // Las que no sirven para este préstamo van al final y no cuentan como la más barata
  const lista = [...filas].sort((a, b) => Number(!!a.falla) - Number(!!b.falla) || (orden === 'igual' ? a.rs[1].coste - b.rs[1].coste : a.peor - b.peor));
  const minimos = [0, 1, 2].map((i) => Math.min(...filas.filter((f) => !f.falla).map((f) => f.rs[i].coste)));
  const bancos = new Set(elegidas.map((o) => o.banco)).size;
  const visibles = todas ? lista : lista.slice(0, VISIBLES);
  /** Al simulador van la oferta y lo que se ha elegido aquí: si se pone más cada mes, también. */
  const simularla = (o: Oferta, h: Hipoteca) => {
    const amortizaciones: Hipoteca['amortizaciones'] = d.mensual ? [{ id: 'plan', importe: d.mensual, mes: 1, cadaMeses: 1, modo: 'plazo', total: true }] : caso.hipoteca.amortizaciones;
    cambiar({ nombre: nombreOferta(o), hipoteca: { ...h, tasacion: caso.hipoteca.tasacion, amortizaciones } });
    marcarEnSimulador(o);
    location.hash = '#/simulador';
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(300px,4fr)_8fr]">
      <section className="panel space-y-5 p-5" aria-label="Datos">
        <DatosPrestamo />
        <Selector etiqueta="¿Dónde vives?" valor={zona} opciones={ZONAS} onCambio={setZona} ayuda="Para enseñarte también los bancos de tu zona." />
        <Opciones etiqueta="¿Contratas sus seguros y productos?" valor={productos} onCambio={setProductos} opciones={[{ valor: 'con', texto: 'Sí, todos' }, { valor: 'sin', texto: 'No, ninguno' }]} />
        {!sin && <Campo etiqueta="Coste de los seguros al año" valor={seguros} min={0} max={10_000} unidad="€" onCambio={setSeguros} ayuda="Se suma a las ofertas que piden contratar productos. Descuenta lo que ya pagarías por tu cuenta." />}
        <Campo etiqueta="¿Cuánto quieres poner cada mes en total?" valor={mensual} min={0} max={100_000} unidad="€" deslizador={{ min: 0, max: 5000, paso: 50 }} onCambio={setMensual} ayuda="Con 0 pagas solo la cuota. Si pones más, lo que sobra se amortiza." />
      </section>
      <div className="min-w-0 space-y-6">
        <section className="panel p-3 sm:p-6">
          <h2 className="px-1">Coste total de cada oferta</h2>
          <p className="mt-2 px-1 text-tinta-2">{elegidas.length} ofertas de {bancos} bancos. Es lo que pagas de intereses, seguros, comisiones y gastos hasta terminar, con tres Euríbor distintos. En verde, la más barata de cada columna.<span className="sm:hidden"> Desliza la tabla hacia un lado para ver las tres.</span></p>
          <div className="mt-4 grid gap-4 px-1 sm:grid-cols-2">
            <Opciones oculta etiqueta="Tipo de hipoteca" valor={tipo} onCambio={setTipo} opciones={[{ valor: 'todas', texto: 'Todas' }, ...(['fija', 'mixta', 'variable'] as const).map((t) => ({ valor: t, texto: PLURALES[t] }))]} />
            <Opciones oculta etiqueta="Ordenar por" valor={orden} onCambio={setOrden} opciones={[{ valor: 'igual', texto: 'Euríbor como hoy' }, { valor: 'peor', texto: 'El peor caso' }]} />
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="tabla">
              <thead><tr><th>Oferta</th><th>Baja al {pct(Math.max(-0.5, hoy - 1.5))}</th><th>Sigue al {pct(hoy)}</th><th>Sube al {pct(hoy + 2)}</th></tr></thead>
              <tbody>{visibles.map(({ o, h, rs, falla }) => {
                const avisos = [falla, o.ingresos && `Pide ingresos de ${euros(o.ingresos)} al mes`, o.nota?.replace(/\.$/, '')].filter(Boolean);
                return (
                  <tr key={o.id} className={falla ? 'text-tinta-2' : undefined}>
                    <td className="min-w-32 sm:min-w-48">
                      <button type="button" className="text-left" onClick={() => simularla(o, h)}>
                        <strong className="underline decoration-linea-fuerte underline-offset-4">{o.banco}</strong>{d.mensual > 0 && !comisionConocida(o) && <abbr title="No publica lo que cobra por amortizar" className="no-underline">*</abbr>}
                        <span className="block text-[0.9rem] leading-tight text-tinta-2">{NOMBRES[o.tipo]} · {condiciones(o, sin)}</span>
                      </button>
                      {avisos.length > 0 && <span className="mt-0.5 block text-[0.85rem] leading-tight text-tinta-2">{avisos.join('. ')}.</span>}
                    </td>
                    {rs.map((r, i) => <td key={i} className={!falla && r.coste === minimos[i] ? 'font-bold text-bien' : undefined}>{euros(r.coste)}</td>)}
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
          {lista.length > VISIBLES && <button type="button" className="boton mt-4" onClick={() => setTodas(!todas)}>{todas ? 'Ver solo las primeras' : `Ver las ${lista.length}`}</button>}
          {d.mensual > 0 && <p className="mt-3 px-1 text-[0.95rem] text-tinta-2">Ya se cuenta la comisión por amortizar. Con «*», el banco no la publica y se supone la más alta que permite la ley.</p>}
        </section>
        <Nota tipo="aviso">No están todos los bancos: algunos no publican sus precios, como {ofertas.sinPrecio.slice(0, 4).join(', ')}. Si una oferta no dice que tenga comisión de apertura, se cuenta como si no la tuviera. Son condiciones revisadas a mano (<a className="enlace" href="#/datos/ofertas">ver fuentes y fechas</a>) y la tuya dependerá de tu perfil: con buenos ingresos, casi todos mejoran lo que anuncian.</Nota>
      </div>
    </div>
  );
}

export function Estrategias({ seccion }: { seccion?: string }) {
  const activa = PESTANAS.find((p) => p.id === seccion)?.id ?? 'rapido';
  const Panel = { rapido: Rapido, guardar: Guardar, cuando: Cuando, ofertas: Ofertas, cambiar: Cambiar }[activa];
  return (
    <>
      <Cabecera titulo="Pon a prueba tu estrategia">¿Pedir una mixta y pagarla en 7 años? ¿Amortizar o guardar el dinero? Haz las cuentas antes de decidir.</Cabecera>
      <nav aria-label="Estrategias" className="mb-6 flex flex-wrap gap-2">
        {PESTANAS.map((p) => (
          <a key={p.id} href={`#/estrategias/${p.id}`} aria-current={p.id === activa ? 'page' : undefined}
            className="boton boton-mini aria-[current]:border-marca aria-[current]:bg-marca aria-[current]:text-marca-tinta">{p.texto}</a>
        ))}
      </nav>
      <Panel />
    </>
  );
}
