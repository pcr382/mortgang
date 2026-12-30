import { Download, Printer, Trophy } from 'lucide-react';
import { useMemo } from 'react';
import { Lineas, marcas } from '../components/graficos.tsx';
import { BotonQuitar, Cabecera, Campo, Casilla, Nota, Opciones, Pie } from '../components/ui.tsx';
import { euriborActual } from '../datos/index.ts';
import { descargarTabla, puedeImprimir } from '../descargar.ts';
import { useEstado, useRecordado } from '../estado.tsx';
import { cambiarTipo, crearCamino, describir, describirEscenario } from '../lib/caso.ts';
import { euriborDeEquilibrio } from '../lib/estrategias.ts';
import { duracion, euros, eurosCent, eurosEje, pct } from '../lib/formato.ts';
import { euriborConstante, simular, tae, type Hipoteca } from '../lib/motor.ts';
import { SelectorEuribor } from './Simulador.tsx';

const COLORES = ['var(--serie-1)', 'var(--serie-3)', 'var(--serie-2)', 'var(--serie-4)'];
const EURIBORES = Array.from({ length: 15 }, (_, i) => -0.5 + i * 0.5);

interface Candidata { nombre: string; h: Hipoteca; color: string }

export function Comparar() {
  const { caso, cambiar, cambiarHipoteca, guardados, quitar } = useEstado();
  const [modo, setModo] = useRecordado<'tipos' | 'guardadas'>('comparar-modo', guardados.length > 1 ? 'guardadas' : 'tipos');
  // El Euríbor es el mismo que en el simulador
  const { escenario } = caso;
  const [conExtra, setConExtra] = useRecordado('comparar-extra', true);
  const h = caso.hipoteca;
  const hayExtra = modo === 'tipos' ? h.amortizaciones.length > 0 : guardados.some((g) => g.hipoteca.amortizaciones.length > 0);

  const candidatas = useMemo<Candidata[]>(() => {
    const lista = (): Candidata[] => {
    if (modo === 'guardadas') return guardados.map((g, i) => ({ nombre: guardados.some((x, k) => k !== i && x.nombre === g.nombre) ? `${g.nombre} (${i + 1})` : g.nombre, h: g.hipoteca, color: COLORES[i] }));
    // La del tipo que ya tiene simulado va con sus condiciones; las otras, con las del mercado
    return (['fija', 'mixta', 'variable'] as const).map((t, i) => ({ nombre: { fija: 'Fija', mixta: 'Mixta', variable: 'Variable' }[t], h: h.tipo === t ? h : cambiarTipo(h, t), color: COLORES[i] }));
    };
    return conExtra ? lista() : lista().map((c) => ({ ...c, h: { ...c.h, amortizaciones: [] } }));
  }, [modo, guardados, h, conExtra]);

  const camino = useMemo(() => crearCamino(escenario), [escenario]);
  const res = useMemo(() => candidatas.map((c) => ({ ...c, r: simular(c.h, camino), tae: tae(c.h, camino) })), [candidatas, camino]);
  const sensibilidad = useMemo(() => candidatas.map((c) => ({ nombre: c.nombre, color: c.color, valores: EURIBORES.map((e) => simular(c.h, euriborConstante(e)).coste) })), [candidatas]);
  const equilibrio = useMemo(() => (modo === 'tipos' ? euriborDeEquilibrio(candidatas[0].h, candidatas[1].h) : undefined), [modo, candidatas]);

  const mejor = res.length ? Math.min(...res.map((x) => x.r.coste)) : 0;
  const distintas = new Set(candidatas.map((c) => c.h.capital)).size > 1;
  const maxAnios = Math.max(1, ...res.map((x) => Math.ceil(x.r.meses / 12)));
  const xs = Array.from({ length: maxAnios + 1 }, (_, i) => i);

  const filas: [string, (x: (typeof res)[number]) => string][] = [
    ['Préstamo', (x) => `${euros(x.h.capital)} a ${duracion(x.h.meses)}`],
    ['Condiciones', (x) => describir(x.h)],
    ['Cuota al empezar', (x) => eurosCent(x.r.cuotaInicial)],
    ['Cuota más alta', (x) => eurosCent(x.r.cuotaMaxima)],
    ['Intereses', (x) => euros(x.r.intereses)],
    ['Productos, comisiones y tasación', (x) => euros(x.r.productos + x.r.comisiones + x.r.iniciales)],
    ['Coste total', (x) => euros(x.r.coste)],
    ['Terminas en', (x) => duracion(x.r.meses)],
    ['TAE estimada', (x) => (x.tae === undefined ? '—' : pct(x.tae))],
  ];

  const exportar = () => descargarTabla('comparacion-de-hipotecas.csv', [
    ['', ...res.map((x) => x.nombre)],
    ...([
      ['Condiciones', (x) => describir(x.h)], ['Dinero que pides', (x) => x.h.capital], ['Cuota al empezar', (x) => x.r.cuotaInicial], ['Cuota más alta', (x) => x.r.cuotaMaxima], ['Intereses', (x) => x.r.intereses],
      ['Productos', (x) => x.r.productos], ['Comisiones por amortizar', (x) => x.r.comisiones], ['Gastos al firmar', (x) => x.r.iniciales], ['Amortizado', (x) => x.r.amortizado], ['Coste total', (x) => x.r.coste], ['Meses', (x) => x.r.meses], ['TAE estimada %', (x) => x.tae],
    ] as [string, (x: (typeof res)[number]) => string | number | undefined][]).map(([n, f]) => [n, ...res.map(f)]),
  ]);

  return (
    <>
      <div className="no-imprimir"><Cabecera titulo="Compara antes de decidir">Mira lo mismo en todas: cuánto pagas al mes, cuánto pagas en total y qué pasa si el Euríbor sube.</Cabecera></div>
      <div className="hidden print:block"><Cabecera titulo="Comparación de hipotecas"><Pie /> Euríbor: {describirEscenario(escenario).toLowerCase()}.</Cabecera></div>

      <div className="grid gap-6 lg:grid-cols-[minmax(290px,1fr)_2.4fr]">
        <div className="no-imprimir space-y-6">
          <section className="panel space-y-5 p-5">
            <Opciones etiqueta="¿Qué comparas?" valor={modo} onCambio={setModo} opciones={[{ valor: 'tipos', texto: 'Fija, mixta y variable' }, { valor: 'guardadas', texto: `Mis guardadas (${guardados.length})` }]} />
            {modo === 'tipos' ? (
              <>
                <Campo etiqueta="¿Cuánto pides?" valor={h.capital} min={1000} max={20_000_000} unidad="€" deslizador={{ min: 20_000, max: 640_000, paso: 5000 }} onCambio={(capital) => cambiarHipoteca({ capital })} />
                <Campo etiqueta="¿En cuántos años?" valor={h.meses / 12} min={1} max={50} entero unidad="años" deslizador={{ min: 5, max: 40, paso: 1 }} onCambio={(a) => cambiarHipoteca({ meses: a * 12 })} />
              </>
            ) : (
              <ul className="space-y-2">
                {guardados.map((g, i) => (
                  // Las guardadas no tienen identificador propio: su posición basta
                  <li key={`${i}-${g.nombre}`} className="flex items-center justify-between gap-3">
                    <button type="button" className="min-w-0 text-left" onClick={() => { cambiar(g); location.hash = '#/simulador'; }}>
                      <span className="flex items-center gap-2 font-semibold"><span aria-hidden className="size-3 shrink-0 rounded-[3px]" style={{ background: COLORES[i] }} /><span className="truncate underline decoration-linea-fuerte underline-offset-4">{g.nombre}</span></span>
                      <span className="block text-[0.95rem] text-tinta-2">{euros(g.hipoteca.capital)}, {duracion(g.hipoteca.meses)}</span>
                    </button>
                    <BotonQuitar texto={`Quitar ${g.nombre}`} onClick={() => quitar(i)} />
                  </li>
                ))}
              </ul>
            )}
            {hayExtra && <Casilla etiqueta="Contar las amortizaciones que puse en el simulador" activa={conExtra} onCambio={setConExtra} />}
          </section>
          <section className="panel p-5"><SelectorEuribor escenario={escenario} onCambio={(x) => cambiar({ escenario: x })} /></section>
        </div>

        <div className="min-w-0 space-y-6">
          {res.length < 2 ? (
            <Nota>Necesitas al menos dos simulaciones guardadas. Ve al <a className="enlace" href="#/simulador">simulador</a>, ponle nombre a cada una y pulsa «Guardar y comparar». Caben cuatro.</Nota>
          ) : (
            <>
              {distintas && <Nota tipo="aviso">Estas hipotecas no son del mismo importe, así que la más barata puede serlo solo porque pides menos.</Nota>}
              <section className="panel overflow-x-auto p-2 sm:p-4">
                {/* En el móvil caben tres hipotecas; con cuatro, la tabla se desplaza */}
                <table className="tabla text-[0.8rem] tracking-tight min-[24rem]:text-[0.86rem] min-[24rem]:tracking-normal sm:text-[0.97rem]">
                  <thead>
                    <tr><td className="sticky left-0 !border-linea-fuerte bg-papel" />{res.map((x) => (
                      <th key={x.nombre} scope="col" className={`${res.length > 3 ? 'min-w-24' : 'min-w-[4.5rem]'} !align-top sm:min-w-30`}>
                        <span className="inline-flex items-center gap-1.5 text-[0.98rem] text-tinta sm:gap-2 sm:text-[1.1rem]"><span aria-hidden className="size-3 rounded-[3px]" style={{ background: x.color }} />{x.nombre}</span>
                        {x.r.coste === mejor && <span className="mt-1 flex items-center justify-end gap-1 text-[0.82rem] text-bien sm:text-[0.9rem]"><Trophy aria-hidden className="size-4 max-sm:hidden" />Más barata así</span>}
                      </th>
                    ))}</tr>
                  </thead>
                  <tbody>{filas.map(([n, f]) => (
                    <tr key={n} className={n === 'Coste total' ? 'bg-hundido font-semibold' : undefined}><th scope="row" className={`sticky left-0 !border-linea !py-2.5 !align-middle font-normal ${n === 'Coste total' ? 'bg-hundido' : 'bg-papel'}`}>{n}</th>{res.map((x) => <td key={x.nombre} className={n === 'Condiciones' || n === 'Préstamo' ? 'leading-snug sm:text-[0.92rem]' : undefined}>{f(x)}</td>)}</tr>
                  ))}</tbody>
                </table>
              </section>
              <div className="no-imprimir flex flex-wrap gap-2">
                <button type="button" className="boton boton-mini" onClick={() => void exportar()}><Download aria-hidden className="size-4" />Descargar para Excel</button>
                {puedeImprimir && <button type="button" className="boton boton-mini" onClick={() => window.print()}><Printer aria-hidden className="size-4" />Imprimir o PDF</button>}
              </div>

              <section className="panel p-4 sm:p-6">
                <h2>¿Y si el Euríbor cambia?</h2>
                <p className="mb-4 mt-2 max-w-[65ch] text-tinta-2">Coste total de cada una si el Euríbor se quedara siempre en ese valor. Donde se cruzan dos líneas, cuestan lo mismo.</p>
                <Lineas descripcion="Coste total según el Euríbor medio." xs={EURIBORES} marcasX={[0, 1, 2, 3, 4, 5, 6]} series={sensibilidad}
                  titulo={(e) => `Euríbor al ${pct(e)}`} etiquetaX={(e) => `${e} %`} formato={euros} formatoEje={eurosEje} referencia={{ x: euriborActual.valor, texto: `Hoy ${pct(euriborActual.valor)}` }} />
                {modo === 'tipos' && (
                  <p className="mt-4 rounded-xl bg-marca-suave px-4 py-3">{equilibrio === undefined ? <>Con estas condiciones, la <strong>{res[0].r.coste < res[1].r.coste ? 'fija' : 'mixta'}</strong> sale mejor que la {res[0].r.coste < res[1].r.coste ? 'mixta' : 'fija'} con cualquier Euríbor entre el −0,5 % y el 10 %.</>
                    : <>La mixta gana a la fija si, desde que empieza la etapa variable, el Euríbor está de media por debajo del <strong>{pct(equilibrio)}</strong>. Hoy está al {pct(euriborActual.valor)}.</>}</p>
                )}
              </section>

              <section className="panel p-4 sm:p-6">
                <h2 className="mb-4">Lo que debes con cada una</h2>
                <Lineas descripcion="Deuda pendiente cada año." xs={xs} marcasX={marcas(0, maxAnios, 6).filter(Number.isInteger)}
                  series={res.map((x) => ({ nombre: x.nombre, color: x.color, valores: xs.map((a) => (a === 0 ? x.h.capital : x.r.filas[a * 12 - 1]?.saldo ?? 0)) }))}
                  titulo={(a) => (a ? `Tras ${a} ${a === 1 ? 'año' : 'años'}` : 'Al empezar')} etiquetaX={String} formato={euros} formatoEje={eurosEje} pie="Eje horizontal: años de hipoteca." />
              </section>
              {modo === 'tipos' && <p className="text-tinta-2">Las condiciones que no has tocado tú son las de una oferta media con todas las rebajas. Cámbialas en el <a className="enlace" href="#/simulador">simulador</a>.</p>}
            </>
          )}
        </div>
      </div>
    </>
  );
}
