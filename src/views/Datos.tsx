import { ArrowDown } from 'lucide-react';
import { useMemo } from 'react';
import { Lineas } from '../components/graficos.tsx';
import { Cabecera, Cifra, EnlaceExterno, Nota, Opciones, Selector, Termino } from '../components/ui.tsx';
import { condiciones, enZona, marcarEnSimulador, nombreOferta, PLURALES, ZONAS } from '../components/ofertas.tsx';
import { bde, entidadesConOferta, euribor, euriborActual, ine, mercado, ofertas, type Entidad, type Oferta } from '../datos/index.ts';
import { cargarEstadoFuentes, diasEntre, FUENTES, hoyLocal } from '../datos/vivos.ts';
import { useCarga } from '../carga.ts';
import { REVISION_LEGAL } from '../config.ts';
import { useEstado, useRecordado, useZona } from '../estado.tsx';
import { aplicarOferta, tieneSinProductos } from '../lib/caso.ts';
import { conSigno, euros, fechaLarga, mesLargo, numero, pct } from '../lib/formato.ts';
import { COMUNIDADES, comunidad } from '../lib/impuestos.ts';
import type { TipoHipoteca } from '../lib/motor.ts';

const RANGOS = [{ valor: '36', texto: '3 años' }, { valor: '120', texto: '10 años' }, { valor: '999', texto: 'Desde 1999' }] as const;

function GraficaEuribor() {
  const [rango, setRango] = useRecordado<(typeof RANGOS)[number]['valor']>('datos-rango', '120');
  const serie = euribor.slice(-Number(rango));
  const anio = (i: number) => serie[i].mes.slice(0, 4);
  const enero = serie.flatMap((p, i) => (p.mes.endsWith('-01') ? [i] : []));
  const cada = enero.length > 14 ? 5 : enero.length > 7 ? 2 : 1;
  const hace12 = euribor[euribor.length - 13];
  const dif = euriborActual.valor - hace12.valor;
  return (
    <section id="euribor" className="scroll-mt-6">
      <h2>Euríbor a 12 meses</h2>
      <p className="mt-2 max-w-[68ch] text-tinta-2">Media de cada mes, la que usan las hipotecas. En {mesLargo(euriborActual.mes)} fue del <strong className="text-tinta">{pct(euriborActual.valor)}</strong>, {conSigno(dif, (x) => numero(Math.round(x * 100) / 100))} puntos frente a un año antes.</p>
      <div className="panel mt-4 p-4 sm:p-6">
        <div className="max-w-md"><Opciones oculta etiqueta="Periodo" valor={rango} opciones={RANGOS} onCambio={setRango} /></div>
        <div className="mt-4">
          <Lineas key={rango} descripcion="Euríbor a 12 meses, media mensual." xs={serie.map((_, i) => i)} marcasX={enero.filter((i) => Number(anio(i)) % cada === 0)} etiquetaX={anio} area
            titulo={(i) => mesLargo(serie[i].mes)} formato={pct} formatoEje={(v) => `${numero(v)} %`} series={[{ nombre: 'Euríbor', color: 'var(--capital)', valores: serie.map((p) => p.valor) }]} />
        </div>
        <p className="mt-2 text-[0.95rem] text-tinta-2">Fuente: <EnlaceExterno href="https://data.ecb.europa.eu/data/datasets/FM/FM.M.U2.EUR.RT.MM.EURIBOR1YD_.HSTA">Banco Central Europeo</EnlaceExterno>.</p>
      </div>
    </section>
  );
}

type Orden = 'fija' | 'variable' | 'nombre';

/** Cifras que declara la entidad pero que no encajan entre sí. */
function rara(e: Entidad): boolean {
  const { fija: f, variable: v } = e;
  return (f?.tae !== undefined && f.tipo !== undefined && (f.tae < f.tipo || f.tae > f.tipo + 2.5)) || (v?.tae !== undefined && v.diferencial !== undefined && v.tae < v.diferencial + 0.5);
}

function Bancos({ zona, setZona }: { zona: string; setZona: (z: string) => void }) {
  const [orden, setOrden] = useRecordado<Orden>('datos-orden', 'fija');
  const [ambito, setAmbito] = useRecordado<'todos' | 'locales'>('datos-ambito', 'todos');
  /** Las que solo trabajan en unas pocas comunidades, entre ellas la elegida */
  const locales = bde.entidades.filter((e) => e.ambito && !e.ambito.includes('ES') && (zona === 'todas' || e.ambito.includes(zona))).length;
  const nacionales = bde.entidades.filter((e) => !e.ambito || e.ambito.includes('ES')).length;
  const lista = useMemo(() => {
    const enZona = bde.entidades.filter((e) => {
      const nacional = !e.ambito || e.ambito.includes('ES');
      if (ambito === 'locales' && nacional) return false;
      return zona === 'todas' || nacional || e.ambito!.includes(zona);
    });
    // Las cifras dudosas van al final para que no encabecen la lista
    const clave = (e: Entidad) => (rara(e) ? 100 : 0) + ((orden === 'fija' ? e.fija?.tae : e.variable?.tae) ?? 50);
    return enZona.sort((a, b) => (orden === 'nombre' ? a.nombre.localeCompare(b.nombre, 'es') : clave(a) - clave(b)));
  }, [zona, orden, ambito]);
  const cab = (o: Orden, t: string) => (
    <button type="button" aria-pressed={orden === o} onClick={() => setOrden(o)} className="-my-1.5 inline-flex min-h-9 items-center gap-1 text-right font-semibold leading-tight aria-pressed:text-tinta">
      {t}<ArrowDown aria-hidden className={`size-4 ${orden === o ? '' : 'invisible'}`} />
    </button>
  );
  const v = (x: number | undefined) => (x === undefined ? '—' : pct(x));

  return (
    <section id="bancos" className="scroll-mt-6">
      <h2>Qué declara cada banco</h2>
      <p className="mt-2 max-w-[68ch] text-tinta-2">El Banco de España publica cada trimestre la hipoteca de vivienda habitual <strong className="text-tinta">más frecuente</strong> de cada entidad. No es su mejor oferta ni la que te harán a ti, pero es un dato oficial para comparar. Último: {bde.periodo}.</p>
      <div className="panel mt-4 p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Selector etiqueta="Tu comunidad" valor={zona} opciones={ZONAS} onCambio={setZona} />
          <Opciones etiqueta="Entidades" valor={ambito} onCambio={setAmbito} opciones={[{ valor: 'todos', texto: 'Todas' }, { valor: 'locales', texto: 'Solo locales' }]} />
        </div>
        <p role="status" className="mt-4 text-[0.98rem]">{zona === 'todas' ? `En la lista hay ${nacionales} entidades de toda España y ${locales} locales.` : `${locales ? `En ${comunidad(zona).nombre} hay ${locales} ${locales === 1 ? 'entidad local' : 'entidades locales'}, con su zona debajo del nombre.` : `En ${comunidad(zona).nombre} no hay entidades locales en esta lista.`} Las otras ${nacionales} trabajan en toda España y salen en todas las comunidades.`}</p>
        <div className="mt-3 max-h-[34rem] overflow-auto">
          <table className="tabla">
            <thead className="sticky top-0 z-10 bg-papel"><tr><th>{cab('nombre', 'Entidad')}</th><th>Fija: interés</th><th>{cab('fija', 'Fija: TAE')}</th><th>Variable: E +</th><th>{cab('variable', 'Variable: TAE')}</th></tr></thead>
            <tbody>{lista.map((e) => (
              <tr key={e.codigo}>
                <td><strong className="font-semibold">{e.nombre}</strong>{rara(e) && <abbr title="Cifras poco coherentes en la fuente" className="ml-1 no-underline">*</abbr>}{e.ambito && !e.ambito.includes('ES') && <span className="block text-[0.88rem] leading-tight text-tinta-2">{e.ambito.map((a) => comunidad(a).nombre).join(', ')}</span>}</td>
                <td>{v(e.fija?.tipo)}</td><td className="font-semibold">{v(e.fija?.tae)}</td><td>{v(e.variable?.diferencial)}</td><td className="font-semibold">{v(e.variable?.tae)}</td>
              </tr>
            ))}</tbody>
          </table>
          {!lista.length && <Nota>No hay entidades locales con hipotecas declaradas en esta comunidad.</Nota>}
        </div>
        <p className="mt-3 text-[0.95rem] text-tinta-2">Fuente: <EnlaceExterno href={bde.fuente}>Banco de España</EnlaceExterno>, sin alterar las cifras. «—»: no la ofrece o no la declara. «*»: las cifras no encajan entre sí en la propia fuente. La zona de cada entidad local es orientativa y la hemos puesto nosotros; los bancos no publican precios distintos por comunidad.</p>
      </div>
    </section>
  );
}

function Comunidades({ zona }: { zona: string }) {
  const { cambiar } = useEstado();
  const tipos = (c: (typeof COMUNIDADES)[number]) => (c.itp.length > 1 ? `${numero(c.itp[0][1])}–${numero(c.itp[c.itp.length - 1][1])} %` : `${numero(c.itp[0][1])} %`);
  const sel = COMUNIDADES.find((c) => c.id === zona);
  return (
    <section id="comunidades" className="scroll-mt-6">
      <h2>Por comunidades</h2>
      <p className="mt-2 max-w-[68ch] text-tinta-2">Cuánto se pide de media, cómo cambian los precios y qué impuesto pagas al comprar.</p>
      {sel && (
        <div className="panel mt-4 grid gap-6 p-5 sm:grid-cols-3 sm:p-6">
          <Cifra etiqueta={`Hipoteca media en ${sel.nombre}`} valor={euros(ine.comunidades[sel.id].importeMedio)} nota={`En España: ${euros(ine.nacional.importeMedio)}`} />
          <Cifra etiqueta="Precio de la vivienda en un año" valor={`${conSigno(ine.comunidades[sel.id].variacionPrecio, numero)} %`} nota={`En España: ${conSigno(ine.nacional.variacionPrecio, numero)} %`} />
          <Cifra etiqueta="Impuesto en vivienda usada" valor={tipos(sel)} nota={sel.rebajas} />
        </div>
      )}
      <div className="panel mt-4 overflow-x-auto p-3 sm:p-6">
        <table className="tabla">
          <thead><tr><th>Comunidad</th><th>Hipoteca media</th><th>Hipotecas en el mes</th><th>Precio en un año</th><th><Termino id="itp">ITP</Termino> usada</th><th>Nueva: IVA + AJD</th></tr></thead>
          <tbody>{COMUNIDADES.map((c) => { const d = ine.comunidades[c.id]; return (
            <tr key={c.id} className={c.id === zona ? 'bg-hundido' : undefined}>
              <td><button type="button" className="text-left font-semibold underline decoration-linea-fuerte underline-offset-4" onClick={() => { cambiar({ comunidad: c.id }); location.hash = '#/capacidad'; }}>{c.nombre}</button></td>
              <td>{euros(d.importeMedio)}</td><td>{numero(d.hipotecas)}</td><td>{conSigno(d.variacionPrecio, numero)} %</td><td>{tipos(c)}</td><td>{numero(c.indirecto.tipo + c.ajd)} %{c.indirecto.nombre !== 'IVA' && ` (${c.indirecto.nombre})`}{c.aproximado && ' aprox.'}</td>
            </tr>); })}</tbody>
        </table>
        <p className="mt-3 text-[0.95rem] text-tinta-2">Hipotecas: <EnlaceExterno href="https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736170236&menu=ultiDatos&idp=1254735576757">INE</EnlaceExterno>, {mesLargo(ine.mesHipotecas)}. Precios: INE, {ine.trimestrePrecio.replace(/(\d+)T(\d)/, '$2.º trimestre de $1')}. Impuestos: tipo general según el <EnlaceExterno href="https://www.hacienda.gob.es/SGFAL/FinanciacionTerritorial/Autonomica/Capitulo-II-Tributacion-Autonomica-2026.pdf">Ministerio de Hacienda</EnlaceExterno>, revisado el {fechaLarga(REVISION_LEGAL)}. Puede haber rebajas por edad, renta o precio, también en el AJD: confírmalo en la web de tu comunidad.</p>
      </div>
    </section>
  );
}

function Ofertas({ zona, setZona }: { zona: string; setZona: (z: string) => void }) {
  const { cambiar, caso } = useEstado();
  const [tipo, setTipo] = useRecordado<TipoHipoteca>('datos-tipo', 'fija');
  const f = ofertas.fuentes;
  // Las que empiezan en Euríbor desde el primer mes se ordenan por lo que pagarían hoy
  const clave = (o: Oferta) => o.tin || euriborActual.valor + o.dif;
  const lista = ofertas.ofertas.filter((o) => o.tipo === tipo && enZona(o, zona)).sort((a, b) => clave(a) - clave(b));
  const propias = lista.filter((o) => o.zona).length;
  return (
    <section id="ofertas" className="scroll-mt-6">
      <h2>Ofertas publicadas</h2>
      <p className="mt-2 max-w-[68ch] text-tinta-2">Las que anuncian {entidadesConOferta} bancos y cajas. Ningún organismo las publica de forma automática: se revisan a mano (última vez, el {fechaLarga(ofertas.revisado)}).</p>
      <div className="panel mt-4 p-4 sm:p-6">
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <Selector etiqueta="Bancos que trabajan en" valor={zona} opciones={ZONAS} onCambio={setZona} />
          <Opciones oculta etiqueta="Tipo de hipoteca" valor={tipo} onCambio={setTipo} opciones={(['fija', 'mixta', 'variable'] as const).map((t) => ({ valor: t, texto: PLURALES[t] }))} />
        </div>
        <p role="status" className="mt-4 text-[0.98rem]">{lista.length} ofertas{zona !== 'todas' && <> en {comunidad(zona).nombre}, {propias ? `${propias} de bancos que solo están en algunas comunidades` : 'todas de bancos que trabajan en toda España'}</>}.</p>
        <div className="mt-3 max-h-[40rem] overflow-auto">
          <table className="tabla">
            <thead className="sticky top-0 z-10 bg-papel"><tr><th>Banco</th><th>Con todas las rebajas</th><th>Sin contratar nada</th><th>Comisión por amortizar</th><th>Apertura</th><th>Fuente</th></tr></thead>
            <tbody>{lista.map((o) => {
              const com = o.tipo === 'variable' ? o.comisionVariable : o.comision;
              return (
                <tr key={o.id} className="[&_td]:align-top">
                  <td className="min-w-44"><button type="button" className="text-left font-semibold underline decoration-linea-fuerte underline-offset-4" onClick={() => { cambiar({ nombre: nombreOferta(o), hipoteca: aplicarOferta(caso.hipoteca, o) }); marcarEnSimulador(o); location.hash = '#/simulador'; }}>{o.banco}</button>
                    {(o.nota || o.ingresos || o.minimo) && <span className="block text-[0.88rem] leading-tight text-tinta-2 sm:text-justify sm:hyphens-auto">{[o.ingresos && `Ingresos desde ${euros(o.ingresos)} al mes.`, o.minimo && `Préstamo desde ${euros(o.minimo)}.`, o.nota].filter(Boolean).join(' ')}</span>}</td>
                  <td className="min-w-32 font-semibold">{condiciones(o)}</td>
                  <td className="min-w-32">{!o.productos ? 'Igual: no pide nada' : tieneSinProductos(o) ? condiciones(o, true) : '—'}</td>
                  <td>{com === undefined ? '—' : com ? pct(com) : 'No'}</td>
                  <td>{o.apertura ? pct(o.apertura) : o.aperturaMin ? euros(o.aperturaMin) : '—'}</td>
                  <td>{o.url ? <EnlaceExterno href={o.url}>El banco</EnlaceExterno> : f[o.fuente].nombre}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        <p className="mt-3 text-[0.95rem] text-tinta-2">Pulsa un banco para simular su oferta. «E» es el Euríbor. Con «—», el dato no aparece en la fuente: sin apertura publicada, se cuenta como si no la hubiera. Cuando ha sido posible, el dato sale de la web del propio banco; el resto, de {[f.hipotecasme, f.helpmycash, f.rankia].map((x, i) => <span key={x.nombre}>{i > 0 && (i === 2 ? ' y ' : ', ')}<EnlaceExterno href={x.url!}>{x.nombre}</EnlaceExterno> ({fechaLarga(x.fecha)})</span>)}. No tenemos relación con ellos ni cobramos por los enlaces.</p>
        <p className="mt-2 text-[0.95rem] text-tinta-2">No publican sus precios: {ofertas.sinPrecio.join(', ')}. Tampoco están las hipotecas solo para jóvenes o funcionarios: pregunta por ellas si es tu caso.</p>
      </div>
    </section>
  );
}

/** Cuándo se miró cada fuente por última vez: así se ve que las actualizaciones automáticas funcionan. */
function Actualizaciones() {
  const { datos, error } = useCarga('estado', cargarEstadoFuentes);
  const dias = datos && diasEntre(datos.mirado, hoyLocal());
  const fecha = (f?: string) => (f ? fechaLarga(f) : '—');
  return (
    <section id="actualizaciones" className="scroll-mt-6">
      <h2>Cuándo se comprobó</h2>
      <p className="mt-2 max-w-[68ch] text-tinta-2">Dos veces al día, un programa pregunta a cada fuente si hay algo nuevo. Si lo hay, lo revisa y lo publica aquí. Si una fuente falla o da cifras raras, se queda el dato anterior.</p>
      {error && <div className="mt-4"><Nota>No se ha podido cargar la fecha de la última comprobación. Quizá no tengas conexión.</Nota></div>}
      {datos && (
        <div className="panel mt-4 p-4 sm:p-6">
          <p role="status">Última comprobación: <strong>{fechaLarga(datos.mirado)}</strong>.</p>
          {dias! > 4 && <div className="mt-3"><Nota tipo="aviso">Hace {dias} días que no se comprueba. Los datos pueden no ser los últimos: mira la fuente oficial.</Nota></div>}
          <div className="mt-3 overflow-x-auto">
            <table className="tabla">
              <thead><tr><th>Fuente</th><th>Publica</th><th>Comprobada</th><th>Últimos datos nuevos</th></tr></thead>
              <tbody>{FUENTES.map((f) => { const e = datos.fuentes[f.clave]; return (
                <tr key={f.clave}>
                  <td className="min-w-52"><EnlaceExterno href={f.url}>{f.nombre}</EnlaceExterno><span className="block text-left text-[0.88rem] leading-tight text-tinta-2">{f.que}</span></td>
                  <td>{f.cada}</td><td>{fecha(e?.mirada)}{e?.fallo && <span className="block text-[0.88rem] leading-tight text-tinta-2">Hoy no responde</span>}</td><td>{fecha(e?.cambio)}</td>
                </tr>); })}</tbody>
            </table>
          </div>
          <p className="mt-3 text-[0.95rem] text-tinta-2">Las ofertas de los bancos y las cifras de los impuestos no se publican en un formato que se pueda leer solo: se revisan a mano (ofertas, el {fechaLarga(ofertas.revisado)}; impuestos, el {fechaLarga(REVISION_LEGAL)}).</p>
        </div>
      )}
    </section>
  );
}

export function Datos() {
  const [zona, setZona] = useZona();
  const n = ine.nacional;
  return (
    <>
      <Cabecera titulo="Cómo están las hipotecas">Datos del Banco Central Europeo, el INE y el Banco de España. Se actualizan solos: <a className="enlace" href="#/datos/actualizaciones">mira cuándo se comprobaron</a>. El precio de las casas está en <a className="enlace" href="#/mercado">Mercado</a>.</Cabecera>
      <section aria-label="Resumen" className="panel grid gap-x-8 gap-y-6 p-5 sm:grid-cols-2 sm:p-7 lg:grid-cols-4">
        <Cifra etiqueta="Tipo fijo medio al firmar" valor={pct(n.tipoFijo)} nota={`INE, ${mesLargo(n.mes)}`} />
        <Cifra etiqueta="Tipo variable medio al firmar" valor={pct(n.tipoVariable)} nota={`INE, ${mesLargo(n.mes)}`} />
        <Cifra etiqueta={<>Tipo oficial del <Termino id="bce">BCE</Termino></>} valor={pct(mercado.tipoOficial)} nota="Facilidad de depósito" />
        <Cifra etiqueta="Un depósito a un año paga" valor={pct(mercado.deposito.valor)} nota={`De media, ${mesLargo(mercado.deposito.mes)}`} />
      </section>
      <div className="mt-12 space-y-14">
        <GraficaEuribor />
        <Bancos zona={zona} setZona={setZona} />
        <Comunidades zona={zona} />
        <Ofertas zona={zona} setZona={setZona} />
        <Actualizaciones />
      </div>
    </>
  );
}
