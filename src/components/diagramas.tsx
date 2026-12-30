// Diagramas de «Hipotecas desde cero». Los que llevan cifras las calculan con el mismo
// motor que el simulador, así que nunca se quedan desfasados respecto a la web.
import { useMemo, useState, type ReactNode } from 'react';
import { euribor } from '../datos/index.ts';
import { useEstado } from '../estado.tsx';
import { cambiarTipo, hipotecaNueva } from '../lib/caso.ts';
import { presupuestoParaTerminar } from '../lib/estrategias.ts';
import { duracion, euros, eurosCent, eurosEje, mesLargo, pct, sumarMeses } from '../lib/formato.ts';
import { comunidad, gastosEscritura, impuestoCompra } from '../lib/impuestos.ts';
import { cuotaFrancesa, euriborConstante, simular, tae, type Hipoteca } from '../lib/motor.ts';
import { Columnas, Lineas, Reparto } from './graficos.tsx';
import { Campo, Nota } from './ui.tsx';

function Figura({ titulo, children, pie, ancha }: { titulo: string; children: ReactNode; pie?: ReactNode; ancha?: boolean }) {
  return (
    <figure className={`panel mt-5 p-4 sm:p-5 ${ancha ? '' : 'max-w-[68ch]'}`}>
      <figcaption className="mb-4 font-semibold leading-snug">{titulo}</figcaption>
      {children}
      {pie && <p className="!mt-3 text-[0.98rem] leading-snug text-tinta-2">{pie}</p>}
    </figure>
  );
}

interface Parte { nombre: string; valor: number; color: string }
/** Barras horizontales con su texto escrito: se leen sin pasar el ratón. */
function Barras({ filas, leyenda }: { filas: { nombre: ReactNode; valor: ReactNode; partes: Parte[] }[]; leyenda?: boolean }) {
  const tope = Math.max(...filas.map((f) => f.partes.reduce((s, p) => s + p.valor, 0)));
  const claves = [...new Map(filas.flatMap((f) => f.partes).map((p) => [p.nombre, p.color]))];
  return (
    <div>
      {leyenda && (
        <ul className="!m-0 !mb-4 flex !list-none flex-wrap gap-x-5 gap-y-1 !p-0 text-[0.95rem]">
          {claves.map(([n, c]) => <li key={n} className="!m-0 flex items-center gap-2"><span aria-hidden className="size-3 rounded-[3px]" style={{ background: c }} />{n}</li>)}
        </ul>
      )}
      <div className="space-y-3.5">
        {filas.map((f, i) => (
          <div key={i}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-[0.98rem] leading-snug"><span>{f.nombre}</span><strong className="tabular-nums">{f.valor}</strong></div>
            <div aria-hidden className="mt-1.5 flex h-4 gap-0.5">
              {f.partes.filter((p) => p.valor > 0).map((p) => <div key={p.nombre} className="h-full min-w-1 rounded-[4px]" style={{ background: p.color, width: `${(p.valor / tope) * 97.5}%` }} />)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const fija = (capital: number, anios: number, tin: number, mas: Partial<Hipoteca> = {}): Hipoteca => ({
  ...hipotecaNueva('fija', capital, anios * 12), tin, vinculaciones: [], comisionApertura: 0, comisionAmortFijo: 0, tasacion: 0, ...mas,
});
const SIN_EURIBOR = euriborConstante(0);

// ── Qué es una hipoteca ─────────────────────────────────────────────────────
export function DiagramaRelacion() {
  const caja = (x: number, y: number, t: string) => (
    <g><rect x={x} y={y} width="104" height="52" rx="12" fill="var(--marca-suave)" stroke="var(--marca)" strokeWidth="1.5" /><text x={x + 52} y={y + 32} textAnchor="middle" fontSize="17" fontWeight="650" fill="var(--tinta)">{t}</text></g>
  );
  return (
    <Figura titulo="Quién da qué a quién">
      <svg viewBox="0 0 360 226" className="mx-auto block w-full max-w-[30rem]" role="img" aria-label="El banco te presta el dinero y tú le pagas una cuota cada mes. La casa es tuya, y el banco la tiene como garantía hasta que terminas de pagar.">
        <defs><marker id="punta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="var(--tinta-2)" /></marker></defs>
        {caja(4, 26, 'Banco')}{caja(252, 26, 'Tú')}{caja(128, 168, 'Casa')}
        <g stroke="var(--tinta-2)" strokeWidth="2" fill="none" markerEnd="url(#punta)">
          <path d="M112,40H246" /><path d="M248,66H114" /><path d="M304,82V194H238" /><path d="M56,82V194H122" strokeDasharray="5 5" />
        </g>
        <g fontSize="14" fill="var(--tinta)">
          <text x="180" y="30" textAnchor="middle">te presta el dinero</text>
          <text x="180" y="86" textAnchor="middle">pagas cada mes</text>
          <text x="296" y="136" textAnchor="end">es tuya</text>
          <text x="64" y="128">es su garantía</text><text x="64" y="146">hasta el final</text>
        </g>
      </svg>
    </Figura>
  );
}

// ── Las cuatro piezas ───────────────────────────────────────────────────────
export function DiagramaPlazo() {
  return (
    <Figura titulo="200.000 € al 3 %: cuanto más tardas, más intereses">
      <Barras leyenda filas={[15, 20, 25, 30].map((a) => {
        const r = simular(fija(200_000, a, 3), SIN_EURIBOR);
        return {
          nombre: <><strong>{a} años</strong> · {eurosCent(r.cuotaInicial)} al mes</>, valor: `${euros(r.intereses)} de intereses`,
          partes: [{ nombre: 'Lo que pediste', valor: 200_000, color: 'var(--capital)' }, { nombre: 'Intereses', valor: r.intereses, color: 'var(--interes)' }],
        };
      })} />
    </Figura>
  );
}

// ── Sistema francés ─────────────────────────────────────────────────────────
export function DemoFrances() {
  const [anio, setAnio] = useState(1);
  const r = useMemo(() => simular(fija(200_000, 30, 3), SIN_EURIBOR), []);
  const f = r.filas[(anio - 1) * 12];
  const debias = f.saldo + f.principal;
  const partes = [{ nombre: 'Intereses', valor: f.interes, color: 'var(--interes)' }, { nombre: 'Capital que devuelves', valor: f.principal, color: 'var(--capital)' }];
  return (
    <Figura titulo={`200.000 € a 30 años al 3 %. La cuota siempre es ${eurosCent(r.cuotaInicial)}; lo que cambia es su reparto`}>
      <Columnas descripcion="Reparto de la primera cuota de cada año entre capital e intereses." resaltada={anio - 1} alto={230} sinTabla formato={eurosCent} formatoEje={eurosEje}
        series={[{ nombre: 'Capital', color: 'var(--capital)' }, { nombre: 'Intereses', color: 'var(--interes)' }]}
        columnas={Array.from({ length: 30 }, (_, i) => ({ titulo: `Cuota del año ${i + 1}`, corto: String(i + 1), valores: [r.filas[i * 12].principal, r.filas[i * 12].interes] }))} />
      <div className="mt-5"><Campo etiqueta="Mira el primer mes del año…" valor={anio} min={1} max={30} entero deslizador={{ paso: 1 }} onCambio={setAnio} /></div>
      <div className="mt-4"><Reparto descripcion={`Cuota del año ${anio}`} formato={eurosCent} partes={partes} /></div>
      <p className="text-[0.98rem] text-tinta-2">Antes de esta cuota debías {euros(debias)}. Intereses: {euros(debias)} × 3 % ÷ 12 = {eurosCent(f.interes)}.</p>
    </Figura>
  );
}

/** Los otros sistemas de amortización, para situar el francés. */
export function DiagramaSistemas() {
  const { xs, frances, constante, creciente, totales } = useMemo(() => {
    const C = 200_000; const n = 360; const i = 0.03 / 12; const g = 1.02;
    const f = cuotaFrancesa(C, 3, n);
    // Primera cuota de una hipoteca que sube un 2 % cada año: la que deja la deuda a cero
    const final = (c: number) => { let d = C; for (let m = 0; m < n; m++) d = d * (1 + i) - c * g ** Math.floor(m / 12); return d; };
    let a = 0; let b = f;
    for (let k = 0; k < 60; k++) { const c = (a + b) / 2; if (final(c) > 0) a = c; else b = c; }
    const anios = Array.from({ length: 30 }, (_, k) => k + 1);
    const cons = anios.map((y) => C / n + (C - (C / n) * (y - 1) * 12) * i);
    return {
      xs: anios, frances: anios.map(() => f), constante: cons, creciente: anios.map((y) => b * g ** (y - 1)),
      totales: { frances: f * n - C, constante: (C * i * (n + 1)) / 2, creciente: anios.reduce((s, y) => s + b * g ** (y - 1) * 12, 0) - C },
    };
  }, []);
  return (
    <Figura titulo="Lo que pagarías cada mes con otros sistemas (200.000 €, 30 años, 3 %)"
      pie={<>Intereses en total: {euros(totales.constante)} con capital constante, {euros(totales.frances)} con el francés y {euros(totales.creciente)} con cuota creciente. Ninguno es un regalo: paga menos quien devuelve antes.</>}>
      <Lineas descripcion="Cuota mensual de cada año según el sistema." xs={xs} marcasX={[1, 5, 10, 15, 20, 25, 30]} titulo={(a) => `Año ${a}`} etiquetaX={String} formato={eurosCent} formatoEje={eurosEje} alto={240}
        series={[{ nombre: 'Francés: siempre igual', color: 'var(--serie-1)', valores: frances }, { nombre: 'Capital constante: baja', color: 'var(--serie-3)', valores: constante }, { nombre: 'Creciente: sube un 2 % al año', color: 'var(--serie-2)', valores: creciente }]} />
    </Figura>
  );
}

// ── TIN y TAE ───────────────────────────────────────────────────────────────
export function DiagramaTae() {
  const seguros = [{ id: 's', nombre: 'Seguros', bonificacion: 0, costeAnual: 400, activa: true }];
  const capas = [fija(150_000, 25, 2.8), fija(150_000, 25, 2.8, { comisionApertura: 0.5, tasacion: 350 }), fija(150_000, 25, 2.8, { comisionApertura: 0.5, tasacion: 350, vinculaciones: seguros })].map((h) => tae(h, SIN_EURIBOR)!);
  const color = ['var(--capital)', 'var(--serie-2)', 'var(--interes)', 'var(--extra)'];
  const pasos = [2.8, ...capas];
  const nombres = ['TIN: el precio del dinero', '+ pagar cada mes y no una vez al año', '+ apertura (750 €) y tasación (350 €)', '+ seguros (400 € al año) = TAE'];
  return (
    <Figura titulo="Del TIN a la TAE, paso a paso (150.000 € a 25 años)">
      <Barras filas={pasos.map((t, i) => ({ nombre: nombres[i], valor: pct(t), partes: pasos.slice(0, i + 1).map((x, k) => ({ nombre: nombres[k], valor: k ? x - pasos[k - 1] : x, color: color[k] })) }))} />
    </Figura>
  );
}

// ── Fija, variable o mixta ──────────────────────────────────────────────────
export function DiagramaTipos() {
  // Un Euríbor inventado, el mismo para las tres
  const eur = [44, 52, 66, 60, 42, 30, 38, 58, 70, 62];
  const x = (i: number) => 10 + i * 20;
  const y = (v: number) => 100 - v;
  const escalones = (desde: number, mas: number) => eur.slice(desde).map((v, k) => `${k ? 'V' : 'M' + x(desde) + ','}${y(v + mas)}H${x(desde + k + 1)}`).join('');
  const dibujos = [
    { nombre: 'Fija', color: 'var(--serie-1)', d: `M${x(0)},${y(62)}H${x(10)}`, texto: 'Siempre igual, pase lo que pase con el Euríbor.' },
    { nombre: 'Variable', color: 'var(--serie-2)', d: escalones(0, 14), texto: 'Sigue al Euríbor, siempre un poco por encima.' },
    { nombre: 'Mixta', color: 'var(--serie-3)', d: `M${x(0)},${y(48)}H${x(5)}V${y(eur[5] + 14)}${escalones(5, 14).replace(/^M[^H]*/, '')}`, texto: 'Fija unos años; después, como una variable.' },
  ];
  return (
    <Figura ancha titulo="El interés que pagas a lo largo de los años" pie="Ejemplo inventado. La línea de puntos es el Euríbor, el mismo en los tres.">
      <div className="grid gap-5 sm:grid-cols-3">
        {dibujos.map((t) => (
          <div key={t.nombre}>
            <svg viewBox="0 0 220 108" className="block w-full max-w-[20rem]" role="img" aria-label={`${t.nombre}: ${t.texto}`}>
              <path d="M10,4V100H214" fill="none" stroke="var(--linea-fuerte)" strokeWidth="1.5" />
              <path d={eur.map((v, i) => `${i ? 'L' : 'M'}${x(i + 0.5)},${y(v)}`).join('')} fill="none" stroke="var(--tinta-2)" strokeWidth="1.75" strokeDasharray="2 5" strokeLinecap="round" />
              {t.nombre === 'Mixta' && <path d={`M${x(5)},6V100`} stroke="var(--linea-fuerte)" strokeDasharray="4 4" />}
              <path d={t.d} fill="none" stroke={t.color} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
            <p className="!mt-2 leading-snug"><strong>{t.nombre}.</strong> {t.texto}</p>
          </div>
        ))}
      </div>
    </Figura>
  );
}

// ── Revisión del Euríbor ────────────────────────────────────────────────────
export function DiagramaRevision() {
  const p = euribor.slice(-61);
  const mes = p.map((x) => x.valor);
  const aplicado = p.map((_, i) => p[i - (i % 12)].valor);
  return (
    <Figura ancha titulo="El Euríbor de cada mes y el que te aplicarían, con revisión anual"
      pie={`Los últimos cinco años, con una revisión cada ${mesLargo(p[0].mes).split(' ')[0]}. Entre una y otra tu cuota no se mueve, para bien y para mal.`}>
      <Lineas descripcion="Euríbor mensual y Euríbor aplicado en cada revisión." xs={p.map((_, i) => i)} marcasX={[0, 12, 24, 36, 48, 60]} titulo={(i) => mesLargo(p[i].mes)} etiquetaX={(i) => p[i].mes.slice(0, 4)}
        formato={pct} formatoEje={pct} alto={240} sinTabla
        series={[{ nombre: 'Euríbor del mes', color: 'var(--linea-fuerte)', valores: mes, discontinua: true }, { nombre: 'El que te aplican', color: 'var(--serie-2)', valores: aplicado }]} />
    </Figura>
  );
}

// ── Cuánto presta el banco ──────────────────────────────────────────────────
export function DiagramaPrestamo() {
  const { caso } = useEstado();
  const com = comunidad(caso.comunidad);
  const precio = 200_000;
  const gastos = Math.round(impuestoCompra(com, precio, false) + gastosEscritura(precio) + 350);
  const banda = (nombre: string, ancho: number, color: string, clara?: boolean) => (
    <div className={`flex min-w-0 items-center justify-center rounded-lg px-1.5 py-2.5 text-center text-[0.9rem] font-semibold leading-tight ${clara ? 'border-2 border-dashed' : 'border-2'}`} style={{ flexGrow: ancho, flexBasis: 0, borderColor: color, background: `color-mix(in oklab, ${color} 16%, var(--papel))` }}>{nombre}</div>
  );
  return (
    <Figura titulo={`Una casa usada de 200.000 € en ${com.nombre}`}
      pie={<>Necesitas ahorrados unos <strong className="text-tinta">{euros(40_000 + gastos)}</strong>: la entrada más los gastos. El dato cambia con la comunidad.</>}>
      <div className="flex gap-1">{banda('Banco 160.000\u00a0€', 160, 'var(--capital)')}{banda('Entrada 40.000\u00a0€', 66, 'var(--extra)')}{banda(`Gastos ${euros(gastos)}`, 60, 'var(--interes)', true)}</div>
      <p className="!mt-6 mb-2 font-semibold">Con 2.500 € netos al mes</p>
      <div className="flex gap-1">{banda('Deudas: hasta 875\u00a0€', 40, 'var(--interes)')}{banda('Para vivir: 1.625\u00a0€', 60, 'var(--extra)')}</div>
      <p className="!mt-2 text-[0.98rem] text-tinta-2">El 35 % es el límite habitual. Si ya pagas 200 € por un coche, para la hipoteca quedan 675 €.</p>
    </Figura>
  );
}

// ── Gastos de la compra ─────────────────────────────────────────────────────
export function DiagramaGastos() {
  const { caso } = useEstado();
  const com = comunidad(caso.comunidad);
  const precio = 200_000;
  const fila = (nombre: string, valor: number, color: string) => ({ nombre, valor: euros(valor), partes: [{ nombre, valor, color }] });
  const usada = impuestoCompra(com, precio, false);
  const nueva = impuestoCompra(com, precio, true);
  return (
    <Figura titulo={`Lo que pagas aparte del precio, por una casa de 200.000 € en ${com.nombre}`} pie="Impuestos con el tipo general, sin rebajas. Lo demás es una estimación.">
      <Barras filas={[fila('Impuestos si es usada (ITP)', usada, 'var(--interes)'), fila(`Impuestos si es nueva (${com.indirecto.nombre} y AJD)`, nueva, 'var(--interes)'),
        fila('Notaría, registro y gestoría', gastosEscritura(precio), 'var(--capital)'), fila('Tasación', 350, 'var(--capital)')]} />
    </Figura>
  );
}

// ── Productos: lo que ahorran y lo que cuestan ──────────────────────────────
export function DiagramaProductos() {
  const { xs, ahorro, corte } = useMemo(() => {
    const con = simular(fija(150_000, 25, 3), SIN_EURIBOR); const sin = simular(fija(150_000, 25, 3.3), SIN_EURIBOR);
    const anual = (r: typeof con, a: number) => r.filas.slice(a * 12, a * 12 + 12).reduce((s, f) => s + f.interes, 0);
    const v = Array.from({ length: 25 }, (_, a) => anual(sin, a) - anual(con, a));
    return { xs: v.map((_, a) => a + 1), ahorro: v, corte: v.findIndex((x) => x < 300) + 1 };
  }, []);
  return (
    <Figura ancha titulo="Un seguro de 300 € al año que te rebaja 0,30 puntos (150.000 € a 25 años)"
      pie={<>Hasta el año {corte - 1} ahorras más de lo que pagas. Desde el {corte}, el seguro cuesta más de lo que te rebaja: revísalo cada año.</>}>
      <Lineas descripcion="Ahorro de intereses y coste del seguro, año a año." xs={xs} marcasX={[1, 5, 10, 15, 20, 25]} titulo={(a) => `Año ${a}`} etiquetaX={String} formato={euros} formatoEje={eurosEje} alto={240} referencia={{ x: corte, texto: 'Deja de compensar' }}
        series={[{ nombre: 'Lo que ahorras en intereses', color: 'var(--extra)', valores: ahorro }, { nombre: 'Lo que cuesta el seguro', color: 'var(--interes)', valores: xs.map(() => 300) }]} />
    </Figura>
  );
}

// ── Reducir plazo o cuota ───────────────────────────────────────────────────
export function DiagramaAmortizar() {
  const { xs, series, r } = useMemo(() => {
    const con = (modo?: 'plazo' | 'cuota') => simular(fija(150_000, 25, 3, { amortizaciones: modo ? [{ id: 'a', importe: 30_000, mes: 60, cadaMeses: 0, modo }] : [] }), SIN_EURIBOR);
    const r = { nada: con(), plazo: con('plazo'), cuota: con('cuota') };
    const xs = Array.from({ length: 26 }, (_, a) => a);
    const deuda = (x: typeof r.nada) => xs.map((a) => (a === 0 ? 150_000 : x.filas[a * 12 - 1]?.saldo ?? (a * 12 - x.meses < 12 ? 0 : undefined)));
    return { xs, r, series: [
      { nombre: 'Sin amortizar', color: 'var(--linea-fuerte)', valores: deuda(r.nada), discontinua: true },
      { nombre: 'Reducir cuota', color: 'var(--serie-2)', valores: deuda(r.cuota) },
      { nombre: 'Reducir plazo', color: 'var(--extra)', valores: deuda(r.plazo) },
    ] };
  }, []);
  const cuota = r.cuota.filas[72].cuota;
  return (
    <Figura ancha titulo="Entregas 30.000 € en el año 5 (150.000 € a 25 años al 3 %)"
      pie={<>Reduciendo plazo sigues pagando {eurosCent(r.nada.cuotaInicial)}, acabas {duracion(300 - r.plazo.meses)} antes y ahorras {euros(r.nada.intereses - r.plazo.intereses)}. Reduciendo cuota pasas a {eurosCent(cuota)}, acabas igual y ahorras {euros(r.nada.intereses - r.cuota.intereses)}.</>}>
      <Lineas descripcion="Deuda pendiente cada año en los tres casos." xs={xs} marcasX={[0, 5, 10, 15, 20, 25]} titulo={(a) => (a ? `Tras ${a} ${a === 1 ? 'año' : 'años'}` : 'Al firmar')} etiquetaX={String} formato={euros} formatoEje={eurosEje} series={series} />
    </Figura>
  );
}

// ── Pagar en siete años ─────────────────────────────────────────────────────
export function DiagramaRapido() {
  const d = useMemo(() => {
    const h: Hipoteca = { ...cambiarTipo(hipotecaNueva('mixta', 150_000), 'mixta'), tin: 2.4, mesesIniciales: 60, diferencial: 0.6, vinculaciones: [], comisionApertura: 0, tasacion: 0, comisionAmortFijo: 0, comisionAmortVariable: 0 };
    const e = euriborConstante(3);
    const normal = simular(h, e); const plan = presupuestoParaTerminar(h, e, 84);
    const xs = Array.from({ length: 31 }, (_, a) => a);
    const deuda = (r: typeof normal) => xs.map((a) => (a === 0 ? 150_000 : r.filas[a * 12 - 1]?.saldo ?? (a * 12 - r.meses < 12 ? 0 : undefined)));
    return plan && { xs, normal, plan, a: deuda(normal), b: deuda(plan.resultado) };
  }, []);
  if (!d) return null;
  return (
    <Figura ancha titulo="Lo que debes con una mixta de 150.000 €: pagando normal y en 7 años"
      pie={<>Para acabar en 7 años hay que poner {euros(d.plan.mensual)} al mes en lugar de {euros(d.normal.cuotaInicial)}. Los intereses bajan de {euros(d.normal.intereses)} a {euros(d.plan.resultado.intereses)}. Al llegar a la etapa variable ya solo debes {euros(d.b[5] ?? 0)}. Ejemplo al 2,40 % durante 5 años y luego Euríbor (3 %) + 0,60, sin comisiones ni seguros.</>}>
      <Lineas descripcion="Deuda pendiente cada año pagando la cuota normal y con el plan de siete años." xs={d.xs} marcasX={[0, 5, 10, 15, 20, 25, 30]} titulo={(a) => (a ? `Tras ${a} ${a === 1 ? 'año' : 'años'}` : 'Al firmar')} etiquetaX={String} formato={euros} formatoEje={eurosEje}
        referencia={{ x: 5, texto: 'Empieza la etapa variable' }}
        series={[{ nombre: 'Cuota normal', color: 'var(--serie-2)', valores: d.a }, { nombre: 'Plan de 7 años', color: 'var(--extra)', valores: d.b }]} />
    </Figura>
  );
}

// ── Pasos en orden ──────────────────────────────────────────────────────────
function Pasos({ pasos }: { pasos: { titulo: string; texto: ReactNode; cuando?: string }[] }) {
  return (
    <ol className="!m-0 !list-none !p-0">
      {pasos.map((p, i) => (
        <li key={p.titulo} className="relative !m-0 flex gap-4 pb-5 last:pb-0">
          {i < pasos.length - 1 && <span aria-hidden className="absolute bottom-0 left-[17px] top-9 w-0.5 bg-linea-fuerte" />}
          <span aria-hidden className="z-[1] flex size-9 shrink-0 items-center justify-center rounded-full bg-marca font-semibold text-marca-tinta">{i + 1}</span>
          <div className="min-w-0 pt-1"><strong className="block leading-snug">{p.titulo}{p.cuando && <span className="font-normal text-tinta-2"> · {p.cuando}</span>}</strong><span className="block leading-snug text-tinta-2">{p.texto}</span></div>
        </li>
      ))}
    </ol>
  );
}

export const DiagramaFirma = () => (
  <Figura titulo="El camino hasta la firma" pie="Los tiempos son orientativos, menos los 10 días (14 en Cataluña): ese plazo es obligatorio.">
    <Pasos pasos={[
      { titulo: 'Pides ofertas', cuando: '1 o 2 semanas', texto: 'A tres bancos o más. Te piden nóminas y la declaración de la renta.' },
      { titulo: 'Tasan la casa', cuando: 'alrededor de una semana', texto: 'El tasador la visita y dice cuánto vale. El banco decide cuánto te presta.' },
      { titulo: 'Te dan la FEIN y el resto de papeles', cuando: 'día 0', texto: 'Es la oferta en firme: el banco ya no puede cambiarla.' },
      { titulo: 'Vas al notario a preguntar', cuando: 'entre el día 1 y el 9', texto: 'Sin el banco delante. Es gratis y obligatorio.' },
      { titulo: 'Firmas', cuando: 'desde el día 10', texto: 'La compra y la hipoteca, normalmente el mismo día.' },
    ]} />
  </Figura>
);

export const DiagramaApuros = () => (
  <Figura titulo="Qué hacer, en orden">
    <Pasos pasos={[
      { titulo: 'Habla con tu banco', cuando: 'antes de dejar de pagar', texto: 'Pide por escrito más plazo, carencia o reducir la cuota.' },
      { titulo: 'Pregunta por el Código de Buenas Prácticas', texto: 'Si cumples los requisitos, el banco adherido está obligado a ofrecerte alivios.' },
      { titulo: 'Reclama', texto: 'Primero al servicio de atención al cliente del banco. Si no responde o no te convence, al Banco de España.' },
      { titulo: 'Busca ayuda gratuita', texto: 'Servicios sociales, la oficina de vivienda de tu ayuntamiento o el turno de oficio.' },
    ]} />
  </Figura>
);

// ── Si ya tienes hipoteca ───────────────────────────────────────────────────
export function DiagramaDecision() {
  const ramas = [
    { si: 'Tu banco te mejora las condiciones', haz: 'Novación', texto: 'Te quedas donde estás. Lo más barato y rápido.' },
    { si: 'Tu banco no quiere y otro sí', haz: 'Subrogación', texto: 'El otro banco se queda tu hipoteca. Pagas la tasación y quizá una comisión.' },
    { si: 'Necesitas más dinero o cambiarlo todo', haz: 'Cancelar y firmar otra', texto: 'Lo más caro: pagas además la cancelación en el Registro.' },
  ];
  return (
    <Figura ancha titulo="Qué camino te toca">
      <div className="mx-auto w-fit rounded-xl border-2 border-marca bg-marca-suave px-4 py-2.5 text-center font-semibold">Pide a tu banco que te mejore la hipoteca</div>
      <div aria-hidden className="mx-auto h-5 w-0.5 bg-linea-fuerte" />
      <div className="grid gap-3 sm:grid-cols-3 sm:border-t-2 sm:border-linea-fuerte sm:pt-4">
        {ramas.map((r) => (
          <div key={r.haz} className="rounded-xl border border-linea-fuerte p-3.5">
            <p className="!mt-0 text-[0.98rem] leading-snug text-tinta-2">{r.si}</p>
            <p className="!mt-2 font-semibold"><span aria-hidden>→ </span>{r.haz}</p>
            <p className="!mt-1 text-[0.98rem] leading-snug">{r.texto}</p>
          </div>
        ))}
      </div>
    </Figura>
  );
}

// ── Ayuda de la familia ─────────────────────────────────────────────────────
export function DiagramaFamilia() {
  const ramas = [
    { si: 'No necesitan que lo devuelvas', haz: 'Donación', texto: 'En casi toda España un hijo paga poco o nada. No cuenta como deuda para el banco.' },
    { si: 'Quieren recuperarlo, o tu comunidad cobra mucho', haz: 'Préstamo al 0 %', texto: 'Sin impuestos, pero hay que devolverlo de verdad. El banco lo cuenta como una deuda más.' },
    { si: 'No tienen el dinero, pero sí una casa pagada', haz: 'Aval o doble garantía', texto: 'Sin impuestos. Si tú no pagas, responden ellos con lo que tienen.' },
  ];
  return (
    <Figura ancha titulo="Tres formas de ayudar">
      <div className="mx-auto w-fit rounded-xl border-2 border-marca bg-marca-suave px-4 py-2.5 text-center font-semibold">Tu familia quiere ayudarte con la casa</div>
      <div aria-hidden className="mx-auto h-5 w-0.5 bg-linea-fuerte" />
      <div className="grid gap-3 sm:grid-cols-3 sm:border-t-2 sm:border-linea-fuerte sm:pt-4">
        {ramas.map((r) => (
          <div key={r.haz} className="rounded-xl border border-linea-fuerte p-3.5">
            <p className="!mt-0 text-[0.98rem] leading-snug text-tinta-2">{r.si}</p>
            <p className="!mt-2 font-semibold"><span aria-hidden>→ </span>{r.haz}</p>
            <p className="!mt-1 text-[0.98rem] leading-snug">{r.texto}</p>
          </div>
        ))}
      </div>
    </Figura>
  );
}

// ── Lo que pasó de verdad ───────────────────────────────────────────────────
const DESDE = '2004-01';
export function DemoHistoria() {
  const { xs, variable, fija: cuotaFija } = useMemo(() => {
    const ini = euribor.findIndex((p) => p.mes === DESDE);
    const real = (mes: number) => euribor[Math.min(ini + mes - 1, euribor.length - 1)].valor;
    const n = Math.min(euribor.length - ini, 359);
    const v = simular({ ...hipotecaNueva('variable', 150_000), mesesIniciales: 0, diferencial: 0.6, vinculaciones: [] }, real);
    const f = simular(fija(150_000, 30, 4.5), SIN_EURIBOR);
    return { xs: Array.from({ length: n }, (_, i) => i + 1), variable: v.filas.slice(0, n).map((x) => x.cuota), fija: f.filas.slice(0, n).map((x) => x.cuota) };
  }, []);
  return (
    <Figura ancha titulo="Cuota de 150.000 € a 30 años firmados en enero de 2004, con el Euríbor real"
      pie={<>Pasó de unos {euros(variable[0])} a {euros(Math.max(...variable))} en 2008, y bajó hasta {euros(Math.min(...variable))} años después. Quien la firmó no podía saberlo.</>}>
      <Lineas descripcion="Cuota mensual desde 2004, variable y fija." xs={xs} marcasX={[13, 73, 133, 193, 253]} sinTabla etiquetaX={(m) => sumarMeses(DESDE, m - 1).slice(0, 4)}
        titulo={(m) => mesLargo(sumarMeses(DESDE, m - 1))} formato={eurosCent} formatoEje={eurosEje}
        series={[{ nombre: 'Variable: Euríbor + 0,60', color: 'var(--serie-2)', valores: variable }, { nombre: 'Fija al 4,50 % (ejemplo)', color: 'var(--serie-1)', valores: cuotaFija }]} />
    </Figura>
  );
}

export const AvisoOtras = () => <Nota tipo="aviso">Esta web calcula hipotecas normales para comprar una casa ya terminada. Para estas otras sirve de orientación, pero pide las cuentas por escrito.</Nota>;
