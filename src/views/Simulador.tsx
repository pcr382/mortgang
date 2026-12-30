import { Bookmark, Download, Link2, Plus, Printer } from 'lucide-react';
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { Columnas, Lineas, marcas } from '../components/graficos.tsx';
import { nombreOferta, SelectorOferta } from '../components/ofertas.tsx';
import { ComprobarOferta, FormProductos } from '../components/productos.tsx';
import { BotonQuitar, Cabecera, Campo, Casilla, Cifra, Desplegable, Nota, Opciones, Pie, Selector, Termino } from '../components/ui.tsx';
import { euriborActual, ofertas } from '../datos/index.ts';
import { compartirEnlace, conMenuCompartir, descargarTabla, puedeImprimir } from '../descargar.ts';
import { MAX_GUARDADOS, recordar, useEstado } from '../estado.tsx';
import { aplicarOferta, cambiarTipo, codificar, crearCamino, describir, describirAmortizacion, describirEscenario, HISTORIAS, nuevoId, redondearTipo, type Caso, type Escenario } from '../lib/caso.ts';
import { duracion, euros, eurosCent, eurosEje, mesLargo, numero, numeroExacto, pct, pctExacto, sumarMeses } from '../lib/formato.ts';
import { COMUNIDADES, comunidad, gastosEscritura, impuestoCompra } from '../lib/impuestos.ts';
import {
  bonificacionActiva, comisionDelMes, esTramoFijo, limiteLegalComision, pagoUnicoProductos, porAnios, simular, tae,
  type Amortizacion, type Fila, type Hipoteca, type Resultado, type TipoHipoteca,
} from '../lib/motor.ts';

const TIPOS = [{ valor: 'fija', texto: 'Fija' }, { valor: 'mixta', texto: 'Mixta' }, { valor: 'variable', texto: 'Variable' }] as const;

const EXPLICACION: Record<TipoHipoteca, string> = {
  fija: 'El interés no cambia nunca. Sabes lo que pagas hasta el último mes.',
  mixta: 'Unos años a interés fijo y después cambia con el Euríbor.',
  variable: 'El interés sube y baja con el Euríbor en cada revisión.',
};

// ── Formulario ──────────────────────────────────────────────────────────────

export function SelectorEuribor({ escenario, onCambio }: { escenario: Escenario; onCambio: (e: Escenario) => void }) {
  const actual = redondearTipo(euriborActual.valor);
  const valor = escenario.tipo === 'historia' ? actual : escenario.valor;
  return (
    <div className="space-y-4">
      <Selector<Escenario['tipo']> etiqueta={<>¿Qué hará el <Termino id="euribor">Euríbor</Termino>?</>} valor={escenario.tipo}
        opciones={[
          { valor: 'constante', texto: 'Se queda siempre igual' },
          { valor: 'camino', texto: 'Sube o baja poco a poco' },
          { valor: 'historia', texto: 'Se repite la historia' },
        ]}
        onCambio={(t) => onCambio(
          t === 'constante' ? { tipo: t, valor }
            : t === 'camino' ? { tipo: t, valor, hasta: redondearTipo(valor + 1), anios: 5 }
              : { tipo: t, desde: HISTORIAS[1].desde })}
        ayuda="Nadie lo sabe. Prueba varias opciones para ver cuánto te juegas." />
      {escenario.tipo === 'historia' ? (
        <Selector etiqueta="¿Desde cuándo?" valor={escenario.desde} opciones={HISTORIAS.map((h) => ({ valor: h.desde as string, texto: h.nombre }))}
          onCambio={(desde) => onCambio({ tipo: 'historia', desde })}
          ayuda={`Usa el Euríbor real mes a mes. Cuando se acaban los datos (${mesLargo(euriborActual.mes)}), se queda en el último.`} />
      ) : (
        <Campo etiqueta={escenario.tipo === 'constante' ? 'Euríbor' : 'Euríbor al empezar'} valor={escenario.valor} min={-1} max={15} unidad="%"
          deslizador={{ min: -0.5, max: 6, paso: 0.05 }} onCambio={(v) => onCambio({ ...escenario, valor: redondearTipo(v) })}
          ayuda={`Último dato: ${pctExacto(euriborActual.valor)} (${mesLargo(euriborActual.mes)}).`} />
      )}
      {escenario.tipo === 'camino' && (
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Llega hasta" valor={escenario.hasta} min={-1} max={15} unidad="%" onCambio={(v) => onCambio({ ...escenario, hasta: redondearTipo(v) })} />
          <Campo etiqueta="En cuántos años" valor={escenario.anios} min={1} max={40} entero onCambio={(anios) => onCambio({ ...escenario, anios })} />
        </div>
      )}
    </div>
  );
}

function FormAmortizaciones({ h, inicio, fin, cuota, onCambio }: { h: Hipoteca; inicio: string; fin: number; cuota: number; onCambio: (a: Amortizacion[]) => void }) {
  const editar = (id: string, c: Partial<Amortizacion>) => onCambio(h.amortizaciones.map((a) => (a.id === id ? { ...a, ...c } : a)));
  const nueva = (cadaMeses: number, importe: number, mes: number, total?: true) => onCambio([...h.amortizaciones, { id: nuevoId(), importe, mes, cadaMeses, modo: 'plazo', ...(total && { total }) }]);
  return (
    <div className="space-y-4">
      {h.amortizaciones.map((a) => {
        const anios = Math.floor(a.mes / 12);
        const meses = a.mes % 12;
        const cuando = (x: number, m: number) => editar(a.id, { mes: Math.max(1, x * 12 + m) });
        return (
          <div key={a.id} className="rounded-xl border border-linea bg-fondo p-4">
            <div className="flex items-end gap-3">
              <div className="flex-1"><Campo etiqueta={a.total ? 'Cada mes pago en total' : a.cadaMeses === 1 ? 'Cada mes amortizo' : a.cadaMeses === 12 ? 'Cada año amortizo' : 'Amortizo una vez'} valor={a.importe} min={0} max={5_000_000} unidad="€" onCambio={(importe) => editar(a.id, { importe })}
                ayuda={a.total ? 'Con la cuota, los seguros y la comisión dentro. Lo que sobra se amortiza.' : undefined} /></div>
              <div className="pb-1"><BotonQuitar texto="Quitar esta amortización" onClick={() => onCambio(h.amortizaciones.filter((x) => x.id !== a.id))} /></div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Campo compacto etiqueta={a.cadaMeses ? 'Empiezo a los (años)' : 'Cuando lleve (años)'} valor={anios} min={0} max={49} entero onCambio={(v) => cuando(v, meses)} />
              <Campo compacto etiqueta="y (meses)" valor={meses} min={0} max={11} entero onCambio={(v) => cuando(anios, v)} />
            </div>
            <p className="mt-1.5 text-[0.95rem] text-tinta-2">{a.mes > fin ? 'Para entonces ya habrás terminado de pagar.' : `${a.cadaMeses ? 'Desde' : 'En'} ${mesLargo(sumarMeses(inicio, a.mes - 1))}${a.cadaMeses && !a.hastaMes ? ', hasta que termines' : ''}.`}</p>
            {a.cadaMeses > 0 && (
              <div className="mt-2">
                <Casilla etiqueta="Solo durante unos años" activa={a.hastaMes !== undefined} onCambio={(si) => editar(a.id, { hastaMes: si ? a.mes + 59 : undefined })} />
                {a.hastaMes !== undefined && (
                  <div className="mt-1"><Campo compacto etiqueta="¿Cuántos años?" valor={Math.max(1, Math.round((a.hastaMes - a.mes + 1) / 12))} min={1} max={50} entero onCambio={(n) => editar(a.id, { hastaMes: a.mes + n * 12 - 1 })} /></div>
                )}
              </div>
            )}
            <div className="mt-3">
              <Opciones etiqueta="¿Qué quieres reducir?" valor={a.modo} opciones={[{ valor: 'plazo', texto: 'El plazo' }, { valor: 'cuota', texto: 'La cuota' }]} onCambio={(modo) => editar(a.id, { modo })} />
            </div>
          </div>
        );
      })}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="boton boton-mini !gap-1 whitespace-nowrap !px-2" onClick={() => nueva(0, 10_000, 24)}><Plus aria-hidden className="size-4" />Una vez</button>
        <button type="button" className="boton boton-mini !gap-1 whitespace-nowrap !px-2" onClick={() => nueva(1, 200, 1)}><Plus aria-hidden className="size-4" />Cada mes</button>
        <button type="button" className="boton boton-mini !gap-1 whitespace-nowrap !px-2" onClick={() => nueva(12, 3000, 12)}><Plus aria-hidden className="size-4" />Cada año</button>
        <button type="button" className="boton boton-mini !gap-1 whitespace-nowrap !px-2" onClick={() => nueva(1, Math.ceil((cuota * 1.5) / 50) * 50, 1, true)}><Plus aria-hidden className="size-4" />Un total al mes</button>
      </div>
      {h.amortizaciones.length > 0 && (
        <p className="text-[0.95rem] text-tinta-2">Reducir el plazo ahorra más intereses. Reducir la cuota te deja más aire cada mes. <a className="enlace" href="#/estrategias/cuando">Ver la diferencia</a></p>
      )}
    </div>
  );
}

function Formulario({ caso, camino, r, taeEstimada }: { caso: Caso; camino: ReturnType<typeof crearCamino>; r: Resultado; taeEstimada?: number }) {
  const { cambiar, cambiarHipoteca } = useEstado();
  const h = caso.hipoteca;
  const com = comunidad(caso.comunidad);
  const ltv = (h.capital / caso.precio) * 100;
  const impuestos = impuestoCompra(com, caso.precio, caso.obraNueva);
  const escritura = gastosEscritura(caso.precio);
  const pagoUnico = pagoUnicoProductos(h);
  const ahorro = Math.max(0, caso.precio - h.capital) + impuestos + escritura + h.tasacion + (h.capital * h.comisionApertura) / 100 + pagoUnico;
  const bon = bonificacionActiva(h);
  const aniosFijos = h.mesesIniciales / 12;

  return (
    <div className="panel divide-y divide-linea px-4 sm:px-6 [&>section]:py-6">
      <section className="space-y-5" aria-label="Préstamo">
        <Campo etiqueta="¿Cuánto cuesta la casa?" valor={caso.precio} min={1000} max={20_000_000} unidad="€" deslizador={{ min: 50_000, max: 800_000, paso: 5000 }} onCambio={(precio) => cambiar({ precio })} />
        <Campo etiqueta="¿Cuánto pides al banco?" valor={h.capital} min={1000} max={20_000_000} unidad="€" deslizador={{ min: 20_000, max: 640_000, paso: 5000 }} onCambio={(capital) => cambiarHipoteca({ capital })}
          ayuda={<>Es el {Math.round(ltv)} % del precio (<Termino id="ltv">LTV</Termino>). {caso.precio > h.capital ? `Pones ${euros(caso.precio - h.capital)} de entrada.` : ''}</>} />
        <Campo etiqueta="¿En cuántos años lo devuelves?" valor={h.meses / 12} min={1} max={50} unidad="años" deslizador={{ min: 5, max: 40, paso: 1 }} entero onCambio={(a) => cambiarHipoteca({ meses: a * 12 })} />
      </section>

      <section className="space-y-5" aria-label="Tipo de interés">
        <div>
          <Opciones<TipoHipoteca> etiqueta="Tipo de hipoteca" valor={h.tipo} opciones={TIPOS} onCambio={(t) => {
            // Si llevaba el nombre de una oferta («Banco fija»), ya no es esa
            cambiar({ hipoteca: cambiarTipo(h, t), ...(ofertas.ofertas.some((o) => nombreOferta(o) === caso.nombre) && { nombre: 'Mi hipoteca' }) });
          }} />
          <p className="mt-2 text-[0.98rem] text-tinta-2">{EXPLICACION[h.tipo]}</p>
        </div>
        {(h.tipo !== 'variable' || h.mesesIniciales > 0) && (
          <Campo etiqueta={h.tipo === 'fija' ? <>Interés anual (<Termino id="tin">TIN</Termino>)</> : h.tipo === 'mixta' ? 'Interés de los años fijos' : 'Interés de salida'}
            valor={h.tin} min={0} max={25} unidad="%" deslizador={{ min: 0.5, max: 7, paso: 0.05 }} onCambio={(v) => cambiarHipoteca({ tin: redondearTipo(v) })}
            ayuda={bon > 0 ? <>Es el interés sin rebajas. Con tus productos pagas el <strong>{pctExacto(Math.max(0, h.tin - bon))}</strong>.</> : undefined} />
        )}
        {h.tipo !== 'fija' && (
          <>
            <Campo etiqueta={h.tipo === 'mixta' ? '¿Cuántos años a interés fijo?' : '¿Cuántos años dura el interés de salida?'} valor={aniosFijos} min={h.tipo === 'mixta' ? 1 : 0} max={40} unidad="años"
              deslizador={h.tipo === 'mixta' ? { min: 1, max: 20, paso: 1 } : undefined} onCambio={(a) => cambiarHipoteca({ mesesIniciales: Math.round(a * 12) })}
              ayuda={h.tipo === 'variable' ? 'Muchas empiezan con un año a interés fijo. Con 0, el Euríbor cuenta desde el primer mes.' : undefined} />
            <Campo etiqueta={<>Después: Euríbor + <Termino id="diferencial">diferencial</Termino></>} valor={h.diferencial} min={0} max={15} unidad="%" onCambio={(v) => cambiarHipoteca({ diferencial: redondearTipo(v) })}
              ayuda={caso.escenario.tipo === 'constante' ? `Con el Euríbor al ${pctExacto(caso.escenario.valor)}, pagarías el ${pctExacto(Math.max(0, caso.escenario.valor + h.diferencial - bon))}${bon > 0 ? ' contando tus productos' : ''}.` : undefined} />
            <SelectorEuribor escenario={caso.escenario} onCambio={(escenario) => cambiar({ escenario })} />
          </>
        )}
        <SelectorOferta clave="simulador" h={h} nombre={caso.nombre} etiqueta="O carga una oferta publicada" zona={caso.comunidad}
          onElegir={(o) => { const antes = { nombre: caso.nombre, hipoteca: h }; cambiar({ nombre: nombreOferta(o), hipoteca: aplicarOferta(h, o) }); return () => cambiar(antes); }}
          ayuda={<>Interés con todas las rebajas, en bancos que trabajan en {com.nombre}. No incluye lo que cuestan los seguros. <a className="enlace" href="#/datos/ofertas">Fuente y fecha</a></>} />
      </section>

      <section>
        <Desplegable abierto={h.amortizaciones.length > 0} titulo="Amortizar antes de tiempo" resumen={h.amortizaciones.length ? undefined : 'Mete dinero extra y mira cuánto ahorras'}>
          <FormAmortizaciones h={h} inicio={caso.inicio} fin={r.meses} cuota={r.cuotaInicial + r.filas[0].productos} onCambio={(amortizaciones) => cambiarHipoteca({ amortizaciones })} />
        </Desplegable>
      </section>

      <section>
        <Desplegable abierto={h.vinculaciones.length > 0} titulo="Nómina, seguros y otros productos" resumen={bon > 0 ? `Rebajan ${numeroExacto(bon)} ${bon === 1 ? 'punto' : 'puntos'} el interés` : '¿Te compensan las rebajas del banco?'}>
          <FormProductos h={h} camino={camino} onCambio={cambiarHipoteca} />
        </Desplegable>
      </section>

      <section>
        <Desplegable titulo="Comisiones y detalles" resumen="Apertura, amortización, carencia, fecha">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Campo compacto etiqueta={<Termino id="comision-apertura">Apertura</Termino>} valor={h.comisionApertura} min={0} max={10} unidad="%" onCambio={(comisionApertura) => cambiarHipoteca({ comisionApertura })} />
              <Campo compacto etiqueta={<Termino id="tasacion">Tasación</Termino>} valor={h.tasacion} min={0} max={10_000} unidad="€" onCambio={(tasacion) => cambiarHipoteca({ tasacion })} />
            </div>
            <p className="font-semibold"><Termino id="comision-amortizacion">Comisión por amortizar</Termino></p>
            <div className="grid grid-cols-2 gap-3">
              {h.tipo !== 'variable' && <Campo compacto etiqueta="Con interés fijo" valor={h.comisionAmortFijo} min={0} max={10} unidad="%" onCambio={(comisionAmortFijo) => cambiarHipoteca({ comisionAmortFijo })} />}
              {h.tipo !== 'fija' && <Campo compacto etiqueta="Con interés variable" valor={h.comisionAmortVariable} min={0} max={10} unidad="%" onCambio={(comisionAmortVariable) => cambiarHipoteca({ comisionAmortVariable })} />}
            </div>
            {h.tipo !== 'fija' && h.comisionAmortVariable > 0 && (
              <Selector etiqueta="La comisión con interés variable se cobra" valor={h.mesesComisionVariable} opciones={[...new Set([36, 60, h.mesesComisionVariable])].map((m) => ({ valor: m, texto: `Los ${numero(m / 12)} primeros años` }))}
                onCambio={(mesesComisionVariable) => cambiarHipoteca({ mesesComisionVariable })} ayuda="Se cuentan desde que firmas. La ley permite el 0,25 % durante 3 años o el 0,15 % durante 5." />
            )}
            <Campo compacto etiqueta={<><Termino id="carencia">Carencia</Termino>: meses pagando solo intereses</>} valor={h.mesesCarencia ?? 0} min={0} max={Math.min(120, h.meses - 12)} entero unidad="meses" onCambio={(m) => cambiarHipoteca({ mesesCarencia: m || undefined })} />
            {h.tipo !== 'fija' && (
              <Selector etiqueta={<><Termino id="revision">Revisión</Termino> del Euríbor</>} valor={h.revisionMeses} opciones={[{ valor: 12, texto: 'Cada año' }, { valor: 6, texto: 'Cada 6 meses' }]} onCambio={(revisionMeses) => cambiarHipoteca({ revisionMeses })} />
            )}
            <Selector etiqueta="Primera cuota" valor={caso.inicio} opciones={opcionesInicio(caso.inicio)} onCambio={(inicio) => cambiar({ inicio })} />
          </div>
        </Desplegable>
      </section>

      <section>
        <Desplegable titulo="¿Tienes una oferta en firme?" resumen="Comprueba que las cuentas del banco cuadran">
          <ComprobarOferta h={h} r={r} tae={taeEstimada} />
        </Desplegable>
      </section>

      <section>
        <Desplegable titulo="Ahorro que necesitas" resumen={`Unos ${euros(ahorro)} para empezar`}>
          <div className="space-y-4">
            <Selector etiqueta="¿Dónde está la casa?" valor={caso.comunidad} opciones={COMUNIDADES.map((c) => ({ valor: c.id, texto: c.nombre }))} onCambio={(id) => cambiar({ comunidad: id })} />
            <Opciones etiqueta="Vivienda" valor={caso.obraNueva ? 'nueva' : 'usada'} opciones={[{ valor: 'usada', texto: 'Usada' }, { valor: 'nueva', texto: 'Nueva' }]} onCambio={(v) => cambiar({ obraNueva: v === 'nueva' })} />
            <dl className="space-y-1.5 [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&_dd]:font-semibold [&_dd]:tabular-nums">
              <div><dt>Entrada</dt><dd>{euros(Math.max(0, caso.precio - h.capital))}</dd></div>
              <div><dt>{caso.obraNueva ? `${com.indirecto.nombre} y AJD` : <Termino id="itp">ITP</Termino>} ({pct((impuestos / caso.precio) * 100)})</dt><dd>{euros(impuestos)}</dd></div>
              <div><dt>Notaría, registro y gestoría (estimación)</dt><dd>{euros(escritura)}</dd></div>
              <div><dt>Tasación y apertura</dt><dd>{euros(h.tasacion + (h.capital * h.comisionApertura) / 100)}</dd></div>
              {pagoUnico > 0 && <div><dt>Pago único de los productos</dt><dd>{euros(pagoUnico)}</dd></div>}
              <div className="border-t border-linea pt-2"><dt className="font-semibold">Total</dt><dd>{euros(ahorro)}</dd></div>
            </dl>
            <p className="text-[0.95rem] text-tinta-2">Es el impuesto general. {com.rebajas} <a className="enlace" href="#/ayudas">Ver todas las ayudas</a></p>
          </div>
        </Desplegable>
      </section>
    </div>
  );
}

function opcionesInicio(actual: string) {
  const hoy = new Date();
  const base = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
  const meses = Array.from({ length: 19 }, (_, i) => sumarMeses(base, i));
  if (!meses.includes(actual)) meses.unshift(actual);
  return meses.map((m) => ({ valor: m, texto: mesLargo(m) }));
}

// ── Resultados ──────────────────────────────────────────────────────────────

const SERIES = [
  { nombre: 'Intereses', color: 'var(--interes)' },
  { nombre: 'Capital', color: 'var(--capital)' },
  { nombre: 'Amortización extra', color: 'var(--extra)' },
];

function Graficas({ r, sin, inicio }: { r: Resultado; sin: Resultado; inicio: string }) {
  const [vista, setVista] = useState<'anual' | 'deuda' | 'cuota'>('anual');
  const anios = useMemo(() => porAnios(r.filas), [r]);
  const hayExtra = r.amortizado > 0;
  const xsAnios = Array.from({ length: Math.ceil(sin.meses / 12) + 1 }, (_, i) => i);
  const saldo = (x: Resultado, a: number) => (a === 0 ? x.filas[0].saldo + x.filas[0].principal + x.filas[0].amortizado : x.filas[a * 12 - 1]?.saldo ?? 0);
  const marcasAnios = marcas(0, xsAnios.length - 1, 6).filter((x) => Number.isInteger(x));
  return (
    <section className="panel p-4 sm:p-6">
      <div className="no-imprimir mb-5"><Opciones oculta etiqueta="Gráfica" valor={vista} onCambio={setVista} opciones={[{ valor: 'anual', texto: 'Qué pagas' }, { valor: 'deuda', texto: 'Qué debes' }, { valor: 'cuota', texto: 'Tu cuota' }]} /></div>
      <div>
        {vista === 'anual' && (
          <>
            <p className="mb-3 text-tinta-2">Lo que pagas cada año, repartido. Al principio pesan más los intereses porque debes más dinero.</p>
            <Columnas descripcion="Pagos de cada año divididos en intereses, capital y amortización extra." series={SERIES} formato={euros} formatoEje={eurosEje} total="en total" sinTabla
              columnas={anios.map((a) => ({ titulo: `Año ${a.anio}`, corto: String(a.anio), valores: [a.interes, a.principal, a.amortizado] }))} />
          </>
        )}
        {vista === 'deuda' && (
          <>
            <p className="mb-3 text-tinta-2">Lo que te queda por devolver al final de cada año.</p>
            <Lineas descripcion="Deuda pendiente al final de cada año." xs={xsAnios} marcasX={marcasAnios} area={!hayExtra}
              titulo={(a) => (a === 0 ? 'Al empezar' : `Tras ${a} ${a === 1 ? 'año' : 'años'}`)} etiquetaX={String} formato={euros} formatoEje={eurosEje}
              series={[
                { nombre: hayExtra ? 'Con tus amortizaciones' : 'Deuda', color: 'var(--capital)', valores: xsAnios.map((a) => saldo(r, a)) },
                ...(hayExtra ? [{ nombre: 'Sin amortizar', color: 'var(--linea-fuerte)', valores: xsAnios.map((a) => saldo(sin, a)) }] : []),
              ]} />
          </>
        )}
        {vista === 'cuota' && (
          <>
            <p className="mb-3 text-tinta-2">Cómo cambia la cuota mes a mes, sin contar amortizaciones extra ni seguros.</p>
            <Lineas descripcion="Cuota mensual." xs={r.filas.slice(0, -1).map((f) => f.mes)} marcasX={marcasAnios.map((a) => a * 12).filter((m) => m > 0)} sinTabla
              titulo={(m) => mesLargo(sumarMeses(inicio, m - 1))} etiquetaX={(m) => String(m / 12)} formato={eurosCent} formatoEje={eurosEje}
              series={[{ nombre: 'Cuota', color: 'var(--capital)', valores: r.filas.slice(0, -1).map((f) => f.cuota) }]} pie="Eje horizontal: años de hipoteca." />
          </>
        )}
      </div>
    </section>
  );
}

/** Las condiciones, solo en el papel: en pantalla ya están en el formulario. */
function Condiciones({ caso }: { caso: Caso }) {
  const h = caso.hipoteca;
  const bon = bonificacionActiva(h);
  const productos = h.vinculaciones.filter((v) => v.activa);
  const comisiones = [
    h.comisionApertura > 0 && `${pctExacto(h.comisionApertura)} de apertura`,
    h.tipo !== 'variable' && h.comisionAmortFijo > 0 && `${pctExacto(h.comisionAmortFijo)} por amortizar con interés fijo`,
    h.tipo !== 'fija' && h.comisionAmortVariable > 0 && `${pctExacto(h.comisionAmortVariable)} por amortizar con interés variable`,
  ].filter(Boolean).join(', ');
  const filas: [string, ReactNode][] = [
    ['Préstamo', `${euros(h.capital)} a ${duracion(h.meses)}, desde ${mesLargo(caso.inicio)}`],
    ['Precio de la casa', euros(caso.precio)],
    ['Interés', `${describir(h)}${bon ? `, con ${numeroExacto(bon)} ${bon === 1 ? 'punto' : 'puntos'} de rebaja` : ''}`],
    ...(h.tipo === 'fija' ? [] : [['Euríbor', describirEscenario(caso.escenario)] as [string, string]]),
    ['Comisiones', comisiones || 'Ninguna'],
    ['Tasación', euros(h.tasacion)],
    ...(h.mesesCarencia ? [['Solo intereses', `Los primeros ${duracion(h.mesesCarencia)}`] as [string, string]] : []),
    ...(productos.length ? [['Productos', <ul>{productos.map((v) => <li key={v.id}><strong>{v.nombre || 'Producto'}</strong>: rebaja {numeroExacto(v.bonificacion)}, cuesta {euros(v.costeAnual)} al año{v.pagoUnico ? ` y ${euros(v.pagoUnico)} al firmar` : ''}</li>)}</ul>] as [string, ReactNode]] : []),
    ...(h.amortizaciones.length ? [['Amortizaciones', <ul>{h.amortizaciones.map((a) => <li key={a.id}>{describirAmortizacion(a, caso.inicio)}</li>)}</ul>] as [string, ReactNode]] : []),
  ];
  return (
    <section className="panel hidden break-inside-avoid p-5 print:block">
      <h2>Condiciones</h2>
      <dl className="mt-3 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5">{filas.map(([n, v]) => <div key={n} className="contents"><dt className="text-tinta-2">{n}</dt><dd>{v}</dd></div>)}</dl>
    </section>
  );
}

const exportar = (caso: Caso, filas: Fila[]) => descargarTabla('cuadro-de-amortizacion.csv', [
  ['Mes', 'Fecha', 'Interés %', 'Cuota', 'Intereses', 'Capital', 'Amortización extra', 'Comisión', 'Seguros y productos', 'Deuda pendiente'],
  ...filas.map((f) => [f.mes, sumarMeses(caso.inicio, f.mes - 1), f.tin, f.cuota, f.interes, f.principal, f.amortizado, f.comision, f.productos, f.saldo]),
]);

function Cuadro({ caso, r }: { caso: Caso; r: Resultado }) {
  const [abierto, setAbierto] = useState<number>();
  const anios = useMemo(() => porAnios(r.filas), [r]);
  const extra = r.amortizado > 0;
  const celdas = (f: { cuota: number; interes: number; principal: number; amortizado: number; saldo: number; tin: number }, fmt: (x: number) => string) => (
    <>
      <td>{fmt(f.cuota)}</td><td>{fmt(f.interes)}</td><td className="max-sm:hidden">{fmt(f.principal)}</td>
      {extra && <td>{fmt(f.amortizado)}</td>}<td>{fmt(f.saldo)}</td><td className="max-sm:hidden">{pctExacto(f.tin)}</td>
    </>
  );
  return (
    <section className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Cuadro de amortización</h2>
        <div className="no-imprimir flex flex-wrap gap-2">
          <button type="button" className="boton boton-mini" onClick={() => void exportar(caso, r.filas)}><Download aria-hidden className="size-4" />Descargar para Excel</button>
          {puedeImprimir && <button type="button" className="boton boton-mini" onClick={() => window.print()}><Printer aria-hidden className="size-4" />Imprimir o PDF</button>}
        </div>
      </div>
      <p className="no-imprimir mt-2 text-tinta-2">Toca un año para ver sus meses.</p>
      <div className="mt-3 overflow-x-auto">
        <table className="tabla">
          <thead><tr><th>Año</th><th>Cuotas</th><th>Intereses</th><th className="max-sm:hidden">Capital</th>{extra && <th>Extra</th>}<th>Debes</th><th className="max-sm:hidden">Interés</th></tr></thead>
          {anios.map((a) => (
            <tbody key={a.anio}>
              <tr className={abierto === a.anio ? 'bg-hundido font-semibold' : undefined}>
                <td><button type="button" aria-expanded={abierto === a.anio} onClick={() => setAbierto(abierto === a.anio ? undefined : a.anio)}
                  className="-my-1 min-h-9 min-w-9 text-left underline decoration-linea-fuerte underline-offset-4">{a.anio}</button></td>
                {celdas(a, euros)}
              </tr>
              {abierto === a.anio && r.filas.slice((a.anio - 1) * 12, a.anio * 12).map((f) => (
                <tr key={f.mes} className="text-[0.92rem]"><td className="whitespace-nowrap">{sumarMeses(caso.inicio, f.mes - 1).split('-').reverse().join('/')}</td>{celdas(f, eurosCent)}</tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}

function avisos(caso: Caso, r: Resultado): string[] {
  const h = caso.hipoteca;
  const res: string[] = [];
  const ltv = (h.capital / caso.precio) * 100;
  if (ltv > 100) res.push('Pides más de lo que cuesta la casa. Casi ningún banco lo concede sin otra garantía.');
  else if (ltv > 80.5) res.push(`Pides el ${Math.round(ltv)} % del precio. Lo habitual es hasta el 80 %; por encima es más difícil y suele salir más caro.`);
  if (h.meses > 360) res.push('Pocos bancos dan más de 30 años, y suelen exigir que termines antes de los 75 años de edad.');
  if (h.tipo === 'mixta' && h.mesesIniciales >= h.meses) res.push('La etapa fija dura toda la hipoteca: en la práctica es una hipoteca fija.');
  if (h.mesesCarencia) res.push(`Durante ${duracion(h.mesesCarencia)} solo pagas intereses: tu deuda no baja y después la cuota sube a ${eurosCent(r.filas[h.mesesCarencia]?.cuota ?? 0)}.`);
  if (h.amortizaciones.some((a) => a.total && r.filas[a.mes - 1] && a.importe < r.filas[a.mes - 1].cuota + r.filas[a.mes - 1].productos)) res.push('El total al mes que has puesto no llega ni para la cuota y los seguros, así que no se amortiza nada.');
  const ilegal = r.filas.find((f) => f.amortizado > 0 && comisionDelMes(h, f.mes) > limiteLegalComision(h, f.mes));
  if (ilegal) res.push(`La comisión por amortizar que has puesto (${pct(comisionDelMes(h, ilegal.mes))}) supera el máximo legal en esa etapa, que es el ${pct(limiteLegalComision(h, ilegal.mes))} para contratos posteriores a junio de 2019.`);
  else if (r.amortizado > 0 && r.comisiones === 0) {
    const mes = r.filas.find((f) => f.amortizado > 0)!.mes;
    const max = limiteLegalComision(h, mes);
    if (max > 0) res.push(`Has puesto 0 % de comisión por amortizar. La ley permite cobrar hasta el ${pct(max)} ${esTramoFijo(h, mes) ? 'en la etapa a interés fijo' : 'en los primeros años'}: mira qué dice tu oferta.`);
  }
  return res;
}

export function Simulador() {
  const { caso, cambiar, guardados, guardar, anterior, recuperar } = useEstado();
  const [mensaje, setMensaje] = useState('');
  // Mientras se arrastra un deslizador, el cálculo va por detrás sin frenar la pantalla
  const c = useDeferredValue(caso);
  const camino = useMemo(() => crearCamino(c.escenario), [c.escenario]);
  const { r, sin, taeEstimada } = useMemo(() => ({
    r: simular(c.hipoteca, camino),
    sin: simular({ ...c.hipoteca, amortizaciones: [] }, camino),
    taeEstimada: tae(c.hipoteca, camino),
  }), [c.hipoteca, camino]);

  const h = c.hipoteca;
  const fin = sumarMeses(c.inicio, r.meses - 1);
  const ahorro = sin.intereses + sin.productos - r.intereses - r.productos - r.comisiones;
  const cambio = r.primerCambio;
  const lista = avisos(c, r);
  // Esfuerzo real de un mes corriente: cuota, seguros y lo que se amortiza todos los meses
  const seguros = r.filas[0].productos;
  const extraMensual = h.amortizaciones.reduce((s, a) => s + (a.cadaMeses !== 1 || a.mes > 12 ? 0 : a.total ? Math.max(0, a.importe - r.cuotaInicial - seguros) : a.importe), 0);

  const compartir = async () => {
    const url = `${location.origin}${location.pathname}#/simulador?c=${codificar(caso)}`;
    const que = await compartirEnlace(url, caso.nombre);
    if (que === 'copiado') setMensaje('Enlace copiado. Contiene los datos de esta simulación.');
    else if (que === 'nada' && !conMenuCompartir) window.prompt('Copia este enlace:', url);
  };

  return (
    <>
      <div className="no-imprimir"><Cabecera titulo="Simula tu hipoteca">Cambia lo que quieras: el resultado se actualiza al momento. Toca las palabras con puntos debajo si no las conoces.</Cabecera></div>
      <div className="hidden print:block"><Cabecera titulo={caso.nombre || 'Mi hipoteca'}><Pie /></Cabecera></div>
      {anterior && (
        <div className="no-imprimir mb-5"><Nota>Estás viendo una simulación que te han compartido. <button type="button" className="enlace" onClick={recuperar}>Volver a la mía</button></Nota></div>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(330px,5fr)_8fr]">
        <div className="no-imprimir lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:rounded-[14px] lg:[scrollbar-width:thin]"><Formulario caso={caso} camino={camino} r={r} taeEstimada={taeEstimada} /></div>

        <div className="min-w-0 space-y-6">
          <section aria-label="Resultado" className="panel p-5 sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
              <Cifra grande etiqueta="Pagas al mes" valor={eurosCent(r.cuotaInicial)}
                nota={<>{cambio !== undefined ? <>Desde {mesLargo(sumarMeses(c.inicio, cambio.mes - 1))}: <strong>{eurosCent(cambio.cuota)}</strong>{r.cuotaMaxima > Math.max(cambio.cuota, r.cuotaInicial) + 1 && <>. Llega a {eurosCent(r.cuotaMaxima)}</>}</> : 'La misma cuota hasta el final'}{(extraMensual > 0 || seguros > 0) && (
                  <span className="mt-1 block text-tinta">Con {[seguros > 0 && 'los seguros', extraMensual > 0 && 'lo que amortizas'].filter(Boolean).join(' y ')}, <strong>{eurosCent(r.cuotaInicial + seguros + extraMensual)}</strong> al mes</span>
                )}</>} />
              <Cifra etiqueta="Terminas en" valor={mesLargo(fin)} nota={duracion(r.meses)} />
            </div>
            <div className="mt-6 grid gap-5 border-t border-linea pt-5 sm:grid-cols-3">
              <Cifra etiqueta="Intereses" color="var(--interes)" valor={euros(r.intereses)} nota={`Por cada 100 € que pides, pagas ${Math.round((r.intereses / h.capital) * 100)} € de intereses`} />
              <Cifra etiqueta="Coste total" valor={euros(r.coste)} nota={r.productos + r.comisiones + r.iniciales > 0 ? `Incluye ${euros(r.productos + r.comisiones + r.iniciales)} de productos, comisiones y tasación` : 'Todo lo que pagas además del préstamo'} />
              <Cifra etiqueta={<Termino id="tae">TAE</Termino>} valor={taeEstimada === undefined ? '—' : pct(taeEstimada)} nota={taeEstimada === undefined ? 'Los gastos superan el préstamo' : h.tipo === 'fija' ? 'Con comisiones y seguros' : 'Estimada con este Euríbor'} />
            </div>
            {r.amortizado > 0 && (
              <p className="mt-6 rounded-xl bg-marca-suave px-4 py-3.5 text-[1.1rem] leading-snug">
                {ahorro > 0 ? <>Con tus amortizaciones ahorras <strong>{euros(ahorro)}</strong>{sin.meses > r.meses && <> y terminas <strong>{duracion(sin.meses - r.meses)} antes</strong></>}.</>
                  : <>Tus amortizaciones no te ahorran dinero: la comisión se come lo que ganas.</>}
                {' '}Metes {euros(r.amortizado)} extra{r.comisiones > 0 && ` y pagas ${euros(r.comisiones)} de comisión`}.
              </p>
            )}
            <div className="no-imprimir mt-6 flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="nombre-caso">Nombre de la simulación</label>
              <input id="nombre-caso" className="entrada !w-auto min-w-0 flex-1 basis-44" maxLength={60} value={caso.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
              <button type="button" className="boton boton-marca" onClick={() => { guardar(caso); recordar('comparar-modo', 'guardadas'); setMensaje(`Guardada en este navegador (${Math.min(MAX_GUARDADOS, guardados.length + 1)} de ${MAX_GUARDADOS}).`); }}><Bookmark aria-hidden className="size-4" />Guardar y comparar</button>
              <button type="button" className="boton" onClick={compartir}><Link2 aria-hidden className="size-4" />{conMenuCompartir ? 'Compartir' : 'Copiar enlace'}</button>
            </div>
            <p role="status" className="no-imprimir mt-2 min-h-6 text-[0.98rem]">{mensaje && <>{mensaje} {mensaje.startsWith('Guardada') && <a className="enlace" href="#/comparar">Ir a comparar</a>}</>}</p>
          </section>

          <Condiciones caso={c} />
          {lista.length > 0 && <Nota tipo="aviso"><ul className="space-y-1.5">{lista.map((a) => <li key={a}>{a}</li>)}</ul></Nota>}
          <Graficas r={r} sin={sin} inicio={c.inicio} />
          <Cuadro caso={c} r={r} />
          {h.tipo !== 'fija' && <p className="text-[0.98rem] text-tinta-2">En cada revisión se usa el Euríbor de ese mismo mes. Tu contrato puede usar el de uno o dos meses antes.</p>}
        </div>
      </div>

      <div className="no-imprimir fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-20 border-t border-linea bg-papel px-4 py-2 lg:hidden" aria-hidden>
        <div className="flex items-baseline justify-between gap-3 text-[0.82rem] min-[22.5rem]:text-[0.95rem]">
          <span><strong className="text-[1.2em] tabular-nums">{eurosCent(r.cuotaInicial)}</strong> al mes</span>
          <span className="text-tinta-2"><strong className="tabular-nums text-tinta">{euros(r.intereses)}</strong> de intereses</span>
        </div>
      </div>
    </>
  );
}
