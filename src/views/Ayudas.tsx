import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCarga } from '../carga.ts';
import { Cabecera, Campo, Casilla, Cifra, Desplegable, EnlaceExterno, Nota, Opciones, Selector, Termino } from '../components/ui.tsx';
import { REVISION_LEGAL } from '../config.ts';
import { AYUDAS, GRUPOS, INGRESOS_ICO, PLAN_REVISADO, PRECIO_MAXIMO, PROGRAMAS, type Grupo, type Programa, type Rebaja, type Tipo } from '../datos/ayudas.ts';
import { cargarConvocatorias, cargarNormas, hoyLocal, type Convocatoria } from '../datos/vivos.ts';
import { useEstado, useRecordado } from '../estado.tsx';
import { estadoPlazo, impuestoRebajado, mejorRebaja, motivos, sirvePara, type Perfil } from '../lib/ayudas.ts';
import { euros, fechaLarga, numero } from '../lib/formato.ts';
import { COMUNIDADES, comunidad, impuestoCompra, type Comunidad } from '../lib/impuestos.ts';

const CLASES = { aval: 'Aval', prestamo: 'Préstamo', dinero: 'Dinero' } as const;
const PLANO = 'text-[0.98rem] text-tinta-2';

/** «no encaja: es hasta los 35 años y tiene que ser tu primera casa» */
const juntar = (m: string[]) => m.join(m.length === 2 ? ' y ' : ', ');

function NoEncaja({ porque }: { porque: string[] }) {
  return <p className="mt-1.5 text-[0.98rem]"><strong>No encaja:</strong> {juntar(porque)}.</p>;
}
function Encaja({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center gap-1 rounded-full bg-marca-suave px-2.5 py-0.5 text-[0.88rem] font-semibold"><Check aria-hidden className="size-4" />{children}</span>;
}

// ── Programas ────────────────────────────────────────────────────────────────

function estadoPrograma(p: Programa, hoy: string): { orden: number; texto?: string } {
  if (p.estado === 'cerrada' || (p.hasta && p.hasta < hoy)) return { orden: 3, texto: 'Ahora cerrada' };
  if (p.estado === 'pendiente') return { orden: 2, texto: 'Aún no se puede pedir' };
  if (p.estado === 'comunidad') return { orden: 1, texto: 'Según la convocatoria' };
  return { orden: 0, ...(p.hasta && { texto: `Hasta el ${fechaLarga(p.hasta)}` }) };
}

function FichaPrograma({ p, zona, hoy, no }: { p: Programa; zona: string; hoy: string; no: string[] }) {
  const { texto } = estadoPrograma(p, hoy);
  return (
    <li className="py-6 first:pt-0 last:pb-0">
      <h3>{p.nombre}</h3>
      <p className={`mt-1 ${PLANO}`}>{[CLASES[p.clase], p.zona === 'ES' ? 'De toda España' : 'De tu comunidad', texto].filter(Boolean).join(' · ')}</p>
      <p className="mt-2.5">{p.que}</p>
      {no.length > 0 && <NoEncaja porque={no} />}
      <ul className="mt-2.5 list-disc space-y-1 pl-5">
        {p.para.map((x) => <li key={x}>{x}</li>)}
        {p.regla.precio === 'tabla' && <li>En {comunidad(zona).nombre}, la casa puede costar hasta {euros(PRECIO_MAXIMO[zona])}.</li>}
      </ul>
      <p className="mt-2.5"><strong>Dónde se pide:</strong> {p.donde} {p.nota} <EnlaceExterno href={p.url}>Página oficial</EnlaceExterno></p>
    </li>
  );
}

function Programas({ perfil, zona, hoy, leyPlan }: { perfil: Perfil; zona: string; hoy: string; leyPlan?: string }) {
  const lista = PROGRAMAS.filter((p) => p.zona === 'ES' || p.zona === zona)
    .map((p) => ({ p, no: motivos(p.regla, perfil, zona), orden: estadoPrograma(p, hoy).orden }))
    .sort((a, b) => a.orden - b.orden);
  const si = lista.filter((x) => !x.no.length);
  const no = lista.filter((x) => x.no.length);
  return (
    <section id="programas" className="scroll-mt-6">
      <h2>Avales, préstamos y dinero</h2>
      <p className="mt-2 text-tinta-2">Un aval no es dinero: sirve para que el banco te preste más del 80 %. Las que son dinero no se devuelven, si cumples las condiciones.</p>
      {leyPlan && leyPlan > PLAN_REVISADO && <div className="mt-4"><Nota tipo="aviso">El Plan Estatal de Vivienda cambió el {fechaLarga(leyPlan)} y aún no lo hemos revisado aquí. Confirma sus condiciones en la página oficial.</Nota></div>}
      <div className="panel mt-4 p-5 sm:p-6">
        {si.length ? <ul className="divide-y divide-linea">{si.map((x) => <FichaPrograma key={x.p.id} {...x} zona={zona} hoy={hoy} />)}</ul>
          : <p>Con estos datos no encaja ninguna. Mira abajo por qué: a veces depende del precio o de que sea tu primera casa.</p>}
        {no.length > 0 && (
          <div className="mt-6 border-t border-linea pt-3">
            <Desplegable titulo={no.length === 1 ? 'Una que no encaja' : `${no.length} que no encajan`} resumen="Y por qué">
              <ul className="divide-y divide-linea">{no.map((x) => <FichaPrograma key={x.p.id} {...x} zona={zona} hoy={hoy} />)}</ul>
            </Desplegable>
          </div>
        )}
      </div>
      <div className="mt-4">
        <Desplegable titulo="Ingresos máximos para el aval del Estado" resumen="Por persona y año, según la provincia">
          <ul className="list-disc space-y-1 pl-5">{INGRESOS_ICO.map((x) => <li key={x.limite}><strong>{euros(x.limite)}:</strong> {x.donde}.</li>)}</ul>
          <p className="mt-2.5">Suben por cada hijo menor a cargo, y un 70 % más en familias monoparentales.</p>
        </Desplegable>
      </div>
    </section>
  );
}

// ── Impuestos ────────────────────────────────────────────────────────────────

function textoTipo(t: Tipo): string {
  if (typeof t === 'number') return `${numero(t)}\u00a0%`;
  if ('menos' in t) return t.menos === 50 ? 'La mitad' : `Un ${numero(t.menos)}\u00a0% menos`;
  const [[hasta, primero], [, despues]] = t.tramos;
  return `${numero(primero)}\u00a0% ${t.unico ? 'si cuesta' : 'por los primeros'} ${t.unico ? 'hasta ' : ''}${euros(hasta)} y ${numero(despues)}\u00a0% ${t.unico ? 'si cuesta más' : 'por el resto'}`;
}

function FilaRebaja({ r, c, perfil, mejor }: { r: Rebaja; c: Comunidad; perfil: Perfil; mejor: boolean }) {
  const tipo = perfil.nueva ? r.nueva : r.usada;
  if (tipo === undefined) return null;
  const no = motivos(r.regla, perfil, c.id);
  const tope = typeof r.regla.precio === 'number' && !/precio de hasta|precio y patrimonio|límites de precio|precios máximos|ni la casa/i.test(r.si ?? '') ? r.regla.precio : undefined;
  return (
    <li className="grid gap-x-6 gap-y-1 py-4 first:pt-0 last:pb-0 sm:grid-cols-[1fr_12rem]">
      <div>
        <p className="text-left font-semibold leading-snug hyphens-manual">{r.quien}</p>
        {(tope || r.si) && <p className={`mt-1 ${PLANO}`}>{tope && `Casa de hasta ${euros(tope)}. `}{r.si}</p>}
        {no.length > 0 && <NoEncaja porque={no} />}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-left hyphens-manual sm:block sm:text-right">
        <p className="text-[0.98rem] leading-snug">{perfil.nueva && `${c.indirecto.nombre} y `}{perfil.nueva ? textoTipo(tipo).replace(/^./, (l) => l.toLowerCase()) : textoTipo(tipo)}{perfil.nueva && ' de AJD'}</p>
        {no.length === 0 && <p className="text-[1.2rem] font-semibold tabular-nums sm:mt-0.5">{euros(impuestoRebajado(c, tipo, perfil.precio, perfil.nueva))}</p>}
        {mejor && <p className="sm:mt-1"><Encaja>La más baja</Encaja></p>}
      </div>
    </li>
  );
}

function Impuestos({ c, perfil, general, mejor }: { c: Comunidad; perfil: Perfil; general: number; mejor?: Rebaja }) {
  const a = AYUDAS[c.id];
  // Primero las que pueden encajar, de la más baja a la más alta
  const pagaria = (r: Rebaja) => (motivos(r.regla, perfil, c.id).length ? Infinity : impuestoRebajado(c, (perfil.nueva ? r.nueva : r.usada)!, perfil.precio, perfil.nueva));
  const filas = a.rebajas.filter((r) => (perfil.nueva ? r.nueva : r.usada) !== undefined).map((r) => ({ r, x: pagaria(r) }))
    .sort((p, q) => (p.x === q.x ? 0 : p.x - q.x)).map((f) => f.r);
  return (
    <section id="impuestos" className="scroll-mt-6">
      <h2>Menos impuestos al comprar</h2>
      <p className="mt-2 text-tinta-2">{perfil.nueva
        ? <>En vivienda nueva se paga {c.indirecto.nombre}, que no baja, y <Termino id="ajd">AJD</Termino>, que sí puede bajar.</>
        : <>En vivienda usada se paga el <Termino id="itp">ITP</Termino>. Cada comunidad pone el suyo.</>} Son para la casa donde vas a vivir y se piden al presentar el impuesto, en el mes después de la firma.</p>
      <div className="panel mt-4 p-5 sm:p-6">
        {filas.length > 0
          ? <ul className="divide-y divide-linea">{filas.map((r) => <FilaRebaja key={r.quien} r={r} c={c} perfil={perfil} mejor={r === mejor} />)}</ul>
          : <p>No hay rebajas para {perfil.nueva ? 'vivienda nueva' : 'vivienda usada'} en {c.nombre}, aparte del impuesto general: {euros(general)}.</p>}
        {a.notas && <div className="mt-5 space-y-2 border-t border-linea pt-4 text-[0.98rem]">{a.notas.map((n) => <p key={n}>{n}</p>)}</div>}
        <p className="mt-4 text-[0.98rem]">Normalmente la rebaja solo vale si vas a vivir allí unos años. <EnlaceExterno href={a.ley.url}>{a.ley.texto}</EnlaceExterno></p>
      </div>
    </section>
  );
}

function Renta({ c, perfil }: { c: Comunidad; perfil: Perfil }) {
  const { renta } = AYUDAS[c.id];
  return (
    <section id="renta" className="scroll-mt-6">
      <h2>En la declaración de la renta</h2>
      <p className="mt-2 text-tinta-2">Dinero que recuperas cada año al hacer la declaración, si tienes impuesto del que descontarlo.{c.id !== 'PV' && c.id !== 'NC' && ' La deducción estatal por comprar vivienda solo sigue para quien compró antes de 2013; quedan las de las comunidades.'}</p>
      <div className="panel mt-4 p-5 sm:p-6">
        {renta.length ? (
          <ul className="divide-y divide-linea">{renta.map((d) => {
            const no = d.regla ? motivos(d.regla, perfil, c.id) : [];
            return (
              <li key={d.quien} className="py-4 first:pt-0 last:pb-0">
                <p className="text-left font-semibold leading-snug hyphens-manual">{d.quien}</p>
                <p className="mt-1">{d.que}</p>
                {d.si && <p className={`mt-1 ${PLANO}`}>{d.si}</p>}
                {no.length > 0 && <NoEncaja porque={no} />}
              </li>
            );
          })}</ul>
        ) : <p>No hemos encontrado ninguna general por comprar casa en {c.nombre}.</p>}
      </div>
    </section>
  );
}

// ── Convocatorias, en vivo ───────────────────────────────────────────────────

const PLAZOS = { abierta: 'Abierta', pronto: 'Abre pronto', 'sin-fecha': 'Mira si sigue abierta', cerrada: 'Cerrada' } as const;
const ORDEN = ['abierta', 'pronto', 'sin-fecha', 'cerrada'] as const;

function FilaConvocatoria({ x, estado }: { x: Convocatoria; estado: (typeof ORDEN)[number] }) {
  const plazo = estado === 'pronto' ? `Se pide desde el ${fechaLarga(x.desde!)}${x.hasta ? ` hasta el ${fechaLarga(x.hasta)}` : ''}.`
    : x.hasta ? `${estado === 'cerrada' ? 'Acabó' : 'Hasta'} el ${fechaLarga(x.hasta)}.`
      : `Publicada el ${fechaLarga(x.publicada)}.${x.plazo ? ` Plazo: ${x.plazo[0].toLowerCase()}${x.plazo.slice(1).replace(/\.$/, '')}.` : ''}`;
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <p className="text-left font-semibold leading-snug hyphens-manual">{x.quien} {estado !== 'cerrada' && <span className="ml-1 inline-block rounded-full bg-marca-suave px-2.5 py-0.5 text-[0.88rem]">{PLAZOS[estado]}</span>}</p>
      <p className="mt-1">{x.titulo}.</p>
      <p className={`mt-1 ${PLANO}`}>{plazo}{x.dinero ? ` Hay ${euros(x.dinero)} para repartir.` : ''} <EnlaceExterno href={`https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias/${x.id}`}>Ver las condiciones</EnlaceExterno></p>
    </li>
  );
}

function Convocatorias({ c, hoy }: { c: Comunidad; hoy: string }) {
  const { datos, error, reintentar } = useCarga('convocatorias', cargarConvocatorias);
  const mias = (datos?.convocatorias ?? []).filter((x) => !x.zonas || x.zonas.includes(c.id)).map((x) => ({ x, estado: estadoPlazo(x, hoy) }))
    .sort((a, b) => ORDEN.indexOf(a.estado) - ORDEN.indexOf(b.estado));
  const vivas = mias.filter((m) => m.estado !== 'cerrada');
  const cerradas = mias.filter((m) => m.estado === 'cerrada');
  return (
    <section id="convocatorias" className="scroll-mt-6">
      <h2>De ayuntamientos y otras convocatorias</h2>
      <p className="mt-2 text-tinta-2">Lista automática: dos veces al día se mira la base de datos donde se publican todas las subvenciones de España. Casi todas las locales piden vivir o comprar en ese municipio.</p>
      <div className="panel mt-4 p-5 sm:p-6">
        {error ? <><p>No se ha podido cargar la lista. Quizá no tengas conexión.</p><button type="button" className="boton mt-3" onClick={reintentar}>Volver a intentarlo</button></>
          : !datos ? <p role="status">Cargando…</p> : (
            <>
              {vivas.length ? <ul className="divide-y divide-linea">{vivas.map((m) => <FilaConvocatoria key={m.x.id} {...m} />)}</ul>
                : <p>Ahora no hay ninguna abierta en {c.nombre}.</p>}
              {cerradas.length > 0 && (
                <div className="mt-6 border-t border-linea pt-3">
                  <Desplegable titulo={cerradas.length === 1 ? 'Una ya cerrada' : `${cerradas.length} ya cerradas`} resumen="Muchas se repiten cada año por las mismas fechas">
                    <ul className="divide-y divide-linea">{cerradas.map((m) => <FilaConvocatoria key={m.x.id} {...m} />)}</ul>
                  </Desplegable>
                </div>
              )}
              <p className="mt-5 text-[0.98rem]">Puede faltar alguna. Busca también en la <EnlaceExterno href="https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias">base oficial</EnlaceExterno> y pregunta en el ayuntamiento.</p>
            </>
          )}
      </div>
    </section>
  );
}

/** Qué cambia cada casilla marcada: si en esa comunidad no cuenta para nada, también se dice. */
function LoMarcado({ c, perfil, hoy }: { c: Comunidad; perfil: Perfil; hoy: string }) {
  const abiertos = PROGRAMAS.filter((p) => (p.zona === 'ES' || p.zona === c.id) && estadoPrograma(p, hoy).orden < 2);
  return (
    <ul className="mt-3 space-y-2 text-[0.98rem] empty:hidden" role="status">
      {(Object.keys(GRUPOS) as Grupo[]).filter((g) => perfil.grupos.includes(g)).map((g) => {
        const s = sirvePara(g, perfil, c.id, abiertos);
        const cosas = [...s.programas.map((n) => <strong key={n}>{n}</strong>), ...(s.impuestos ? ['pagar menos impuestos'] : []), ...(s.renta ? ['la declaración de la renta'] : [])];
        return (
          <li key={g}>
            {GRUPOS[g]}: {cosas.length
              ? <>cuenta para {cosas.map((x, i) => <span key={i}>{i > 0 && (i === cosas.length - 1 ? ' y ' : ', ')}{x}</span>)}.</>
              : s.alguna ? 'hay ayudas, pero con el resto de tus datos no encajan. En cada una pone por qué.'
                : `en ${c.nombre} no cambia qué ayudas te encajan.${g === 'discapacidad' ? ' En la de pueblos pequeños sí sube los ingresos máximos.' : ''}`}
          </li>
        );
      })}
    </ul>
  );
}

// ── La página ────────────────────────────────────────────────────────────────

export function Ayudas() {
  const { caso, cambiar } = useEstado();
  const [edad, setEdad] = useRecordado('ayudas-edad', 32);
  const [primera, setPrimera] = useRecordado('ayudas-primera', true);
  const [grupos, setGrupos] = useRecordado<Grupo[]>('ayudas-grupos', [], (g) => g.every((x) => x in GRUPOS));
  const { datos: normas } = useCarga('normas', cargarNormas);
  const c = comunidad(caso.comunidad);
  const a = AYUDAS[c.id];
  const hoy = hoyLocal();
  const perfil: Perfil = { edad, precio: caso.precio, nueva: caso.obraNueva, primera, grupos };
  const general = impuestoCompra(c, caso.precio, caso.obraNueva);
  const mejor = mejorRebaja(c, a, perfil);
  const encajan = PROGRAMAS.filter((p) => (p.zona === 'ES' || p.zona === c.id) && !motivos(p.regla, perfil, c.id).length && estadoPrograma(p, hoy).orden === 0);
  const ley = normas?.[c.id];

  return (
    <>
      <Cabecera titulo="Ayudas para comprar casa">Avales, dinero y rebajas de impuestos del Estado, de tu comunidad y de los ayuntamientos. Pon tus datos y verás cuáles pueden encajar contigo.</Cabecera>
      <div className="grid items-start gap-6 lg:grid-cols-[5fr_7fr] lg:gap-8">
        <section className="panel space-y-5 p-5 sm:p-6 lg:sticky lg:top-6" aria-label="Tus datos">
          <Selector etiqueta="¿Dónde está la casa?" valor={caso.comunidad} opciones={COMUNIDADES.map((x) => ({ valor: x.id, texto: x.nombre }))} onCambio={(id) => cambiar({ comunidad: id })} />
          <div className="grid grid-cols-[2fr_3fr] gap-3">
            <Campo etiqueta="Tu edad" valor={edad} min={18} max={99} entero onCambio={setEdad} />
            <Campo etiqueta="Precio de la casa" valor={caso.precio} min={10_000} max={20_000_000} unidad="€" onCambio={(precio) => cambiar({ precio })} />
          </div>
          <p className={PLANO}>Si compráis dos, pon la edad de la persona mayor.</p>
          <Opciones etiqueta="Vivienda" valor={caso.obraNueva ? 'nueva' : 'usada'} opciones={[{ valor: 'usada', texto: 'Usada' }, { valor: 'nueva', texto: 'Nueva' }]} onCambio={(v) => cambiar({ obraNueva: v === 'nueva' })} />
          <fieldset>
            <legend className="font-semibold leading-tight">Marca lo que sea tu caso</legend>
            <div className="mt-1.5 grid gap-y-1 sm:grid-cols-2 sm:gap-x-4 lg:grid-cols-1 xl:grid-cols-2">
              <Casilla etiqueta="Será mi primera casa" activa={primera} onCambio={setPrimera} />
              {(Object.keys(GRUPOS) as Grupo[]).map((g) => <Casilla key={g} etiqueta={GRUPOS[g]} activa={grupos.includes(g)} onCambio={(v) => setGrupos((x) => (v ? [...x, g] : x.filter((y) => y !== g)))} />)}
            </div>
            <LoMarcado c={c} perfil={perfil} hoy={hoy} />
          </fieldset>
        </section>

        <div className="min-w-0 space-y-12">
          <div className="space-y-5">
          <section className="panel p-5 sm:p-7" aria-label="Resumen">
            <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
              <Cifra etiqueta="Impuestos sin ninguna rebaja" valor={euros(general)} nota={`Comprando una casa ${caso.obraNueva ? 'nueva' : 'usada'} en ${c.nombre}`} />
              <Cifra etiqueta="Con la mejor rebaja que puede encajar" valor={mejor ? euros(mejor.impuesto) : euros(general)} nota={mejor ? <>Pagarías <strong>{euros(general - mejor.impuesto)}</strong> menos</> : 'Con estos datos no hay rebaja'} />
            </div>
            <p className="mt-5 border-t border-linea pt-4">{encajan.length
              ? <>Además, {encajan.length === 1 ? 'hay un programa que puede encajar contigo' : `hay ${['', '', 'dos', 'tres', 'cuatro', 'cinco'][encajan.length] ?? encajan.length} programas que pueden encajar contigo`}: {encajan.map((p, i) => <span key={p.id}>{i > 0 && (i === encajan.length - 1 ? ' y ' : ', ')}<strong>{p.nombre}</strong></span>)}.</>
              : 'Ahora mismo no hay ningún programa abierto que encaje con estos datos.'}</p>
          </section>
          <Nota>Aquí comprobamos la edad, el precio y las casillas. <strong>Casi todas piden algo más</strong>, como ingresos máximos o años de residencia: léelo en cada una y confírmalo en la página oficial antes de contar con el dinero.</Nota>
          {ley && a.revisada && ley.cambio > a.revisada && <Nota tipo="aviso">La ley de impuestos de {c.nombre} cambió el {fechaLarga(ley.cambio)}{ley.ley && ` (${ley.ley})`} y aún no lo hemos revisado. Las cifras de impuestos pueden no ser las últimas: compruébalas en <EnlaceExterno href={`https://www.boe.es/buscar/act.php?id=${ley.id}`}>el texto oficial</EnlaceExterno>.</Nota>}
          </div>
          <Programas perfil={perfil} zona={c.id} hoy={hoy} leyPlan={normas?.ES?.cambio} />
          <Impuestos c={c} perfil={perfil} general={general} mejor={mejor?.rebaja} />
          <Renta c={c} perfil={perfil} />
          <Convocatorias c={c} hoy={hoy} />
          <section>
            <h2>¿Te ayuda la familia?</h2>
            <p className="mt-2">Una donación o un préstamo de tus padres también tiene sus reglas, y en cada comunidad se paga distinto. Lo explicamos en <a className="enlace" href="#/aprender/ayuda-familia">Donaciones y préstamos entre familiares</a>.</p>
          </section>
          <p className={PLANO}>Programas e impuestos revisados en las leyes y páginas oficiales el {fechaLarga(REVISION_LEGAL)}. Las convocatorias y los avisos de cambios en las leyes <a className="enlace" href="#/datos/actualizaciones">se comprueban solos</a>.</p>
        </div>
      </div>
    </>
  );
}
