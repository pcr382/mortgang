// Gráficos propios en SVG: columnas apiladas y líneas. Todos tienen lectura al pasar el
// ratón, con el dedo y con el teclado, leyenda y tabla con los mismos datos.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

function useAncho() {
  const ref = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ob = new ResizeObserver(([e]) => setAncho(Math.floor(e.contentRect.width)));
    ob.observe(el);
    return () => ob.disconnect();
  }, []);
  return { ref, ancho };
}

/** Marcas «redondas» para un eje. */
export function marcas(min: number, max: number, cuantas = 4): number[] {
  const rango = max - min || 1;
  const bruto = rango / cuantas;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto) ?? bruto;
  const res: number[] = [];
  for (let v = Math.floor(min / paso) * paso; ; v += paso) {
    res.push(Math.round(v * 1e6) / 1e6);
    if (v >= max - 1e-9) return res;
  }
}

/** Números bajo una escala. Si en horizontal se pisan, se inclinan todos a la vez. */
export function EtiquetasEscala({ etiquetas }: { etiquetas: { en: number; texto: string }[] }) {
  const { ref, ancho } = useAncho();
  const [alto, setAlto] = useState(0);
  const clave = etiquetas.map((e) => `${e.en}:${e.texto}`).join('|');
  useLayoutEffect(() => {
    const caja = ref.current;
    if (!caja) return;
    // offsetWidth no cambia al girar: siempre es el ancho del número en horizontal
    const cajas = ([...caja.children] as HTMLElement[]).map((el, i) => ({ centro: (etiquetas[i].en / 100) * caja.clientWidth, ancho: el.offsetWidth, alto: el.offsetHeight }));
    const caben = cajas.every((c, i) => i === 0 || c.centro - c.ancho / 2 - (cajas[i - 1].centro + cajas[i - 1].ancho / 2) >= 8);
    setAlto(caben ? 0 : Math.ceil(Math.max(...cajas.map((c) => (c.ancho + c.alto) * Math.SQRT1_2))));
  }, [ancho, clave]);
  return (
    <div ref={ref} className="relative mt-1 h-5" style={alto ? { height: alto } : undefined}>
      {etiquetas.map((e) => (
        <span key={e.en} className={`absolute top-0 whitespace-nowrap tabular-nums ${alto ? 'origin-top-right -rotate-45' : '-translate-x-1/2'}`}
          style={alto ? { right: `${100 - e.en}%` } : { left: `${e.en}%` }}>{e.texto}</span>
      ))}
    </div>
  );
}

export interface Serie { nombre: string; color: string }

function Leyenda({ series, linea }: { series: readonly Serie[]; linea?: boolean }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-[0.95rem]">
      {series.map((s) => (
        <li key={s.nombre} className="m-0 flex items-center gap-2">
          <span aria-hidden className={linea ? 'h-[3px] w-5 rounded-full' : 'size-3 rounded-[3px]'} style={{ background: s.color }} />
          {s.nombre}
        </li>
      ))}
    </ul>
  );
}

function Lectura({ x, ancho, titulo, filas }: { x: number; ancho: number; titulo: string; filas: { serie?: Serie; nombre: string; valor: string }[] }) {
  const derecha = x < ancho / 2;
  return (
    <div className="pointer-events-none absolute top-1 z-10 min-w-40 max-w-[15rem] rounded-xl border border-linea bg-papel px-3 py-2 text-[0.92rem] shadow-lg"
      style={derecha ? { left: Math.min(x + 14, ancho - 170) } : { right: Math.min(ancho - x + 14, ancho - 170) }}>
      <div className="mb-1 text-tinta-2">{titulo}</div>
      {filas.map((f) => (
        <div key={f.nombre} className="flex items-center gap-2 leading-snug">
          <span aria-hidden className="h-[3px] w-3 shrink-0 rounded-full" style={{ background: f.serie?.color ?? 'transparent' }} />
          <strong className="tabular-nums">{f.valor}</strong>
          <span className="text-tinta-2">{f.nombre}</span>
        </div>
      ))}
    </div>
  );
}

function TablaDatos({ cabeceras, filas }: { cabeceras: string[]; filas: string[][] }) {
  return (
    <details className="no-imprimir mt-2 text-[0.95rem]">
      <summary className="inline-flex min-h-9 items-center text-tinta-2 underline decoration-linea-fuerte underline-offset-4">Ver los datos en una tabla</summary>
      <div className="mt-2 max-h-80 overflow-auto rounded-xl border border-linea bg-papel px-2 sm:px-0">
        <table className="tabla text-[0.8rem] tracking-tight min-[24rem]:text-[0.86rem] min-[24rem]:tracking-normal sm:text-[0.95rem]">
          <thead className="sticky top-0 bg-papel"><tr>{cabeceras.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{filas.map((f) => <tr key={f[0]}>{f.map((c, i) => <td key={cabeceras[i]}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

function useCursor(n: number, indiceEn: (x: number) => number) {
  const [i, setI] = useState<number>();
  const activo = i !== undefined && i < n ? i : undefined;
  return {
    i: activo,
    eventos: {
      tabIndex: 0,
      onPointerMove: (e: PointerEvent<HTMLElement>) => setI(Math.max(0, Math.min(n - 1, indiceEn(e.clientX - e.currentTarget.getBoundingClientRect().left)))),
      onPointerDown: (e: PointerEvent<HTMLElement>) => setI(Math.max(0, Math.min(n - 1, indiceEn(e.clientX - e.currentTarget.getBoundingClientRect().left)))),
      onPointerLeave: (e: PointerEvent<HTMLElement>) => { if (e.pointerType === 'mouse') setI(undefined); },
      onBlur: () => setI(undefined),
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (e.key === 'Escape') setI(undefined);
        else if (paso) { e.preventDefault(); setI((v) => (v === undefined ? (paso > 0 ? 0 : n - 1) : Math.max(0, Math.min(n - 1, v + paso)))); }
      },
    },
  };
}

const MARGEN = { arriba: 10, abajo: 26, izquierda: 74, derecha: 8 };

export interface Columna { titulo: string; corto: string; valores: number[] }

/** Columnas apiladas de abajo arriba en el orden de las series. */
export function Columnas({ columnas, series, formato, formatoEje, descripcion, alto = 270, maximo, total, sinTabla, resaltada }: {
  columnas: Columna[]; resaltada?: number; series: readonly Serie[]; formato: (x: number) => string; formatoEje: (x: number, max: number) => string;
  descripcion: string; alto?: number; maximo?: number; total?: string; sinTabla?: boolean;
}) {
  const { ref, ancho } = useAncho();
  const tope = Math.max(maximo ?? 0, ...columnas.map((c) => c.valores.reduce((a, b) => a + b, 0)), 1);
  const ejes = marcas(0, tope);
  const yMax = ejes[ejes.length - 1];
  const w = Math.max(0, ancho - MARGEN.izquierda - MARGEN.derecha);
  const h = alto - MARGEN.arriba - MARGEN.abajo;
  const banda = w / Math.max(1, columnas.length);
  const grosor = Math.max(1.5, Math.min(24, banda - Math.max(1.5, Math.min(8, banda * 0.28))));
  const y = (v: number) => MARGEN.arriba + h - (v / yMax) * h;
  const { i, eventos } = useCursor(columnas.length, (x) => Math.floor((x - MARGEN.izquierda) / banda));
  // Etiquetas del eje: como mucho una cada 34 px
  const cada = [1, 2, 5, 10, 20].find((n) => banda * n >= 34) ?? 20;
  const usadas = series.filter((_, s) => columnas.some((c) => c.valores[s] > 0));

  return (
    <div>
      {usadas.length > 1 && <Leyenda series={usadas} />}
      <div ref={ref} {...eventos} role="group" aria-label={`${descripcion} Usa las flechas para recorrer los datos.`} className="caja-grafico relative mt-2 touch-pan-y" style={{ height: alto }}>
        {ancho > 0 && (
          <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} className="grafico" style={{ '--ancho': `${ancho}px` } as CSSProperties} aria-hidden>
            {ejes.map((v) => (
              <g key={v}>
                <line x1={MARGEN.izquierda} x2={ancho - MARGEN.derecha} y1={y(v)} y2={y(v)} stroke="var(--linea)" />
                <text x={MARGEN.izquierda - 8} y={y(v) + 4} textAnchor="end" fontSize="13" fill="var(--tinta-2)" className="tabular-nums">{formatoEje(v, yMax)}</text>
              </g>
            ))}
            {columnas.map((c, k) => {
              const x = MARGEN.izquierda + banda * k + (banda - grosor) / 2;
              const ultimo = c.valores.reduce((u, v, s) => (v > 0 ? s : u), -1);
              let base = 0;
              return (
                <g key={c.titulo} opacity={(i ?? resaltada ?? k) === k ? 1 : 0.45}>
                  {c.valores.map((v, s) => {
                    if (v <= 0) return null;
                    const y0 = y(base) - (base > 0 ? 2 : 0);
                    base += v;
                    const y1 = Math.min(y(base), y0 - 0.5);
                    const r = s === ultimo ? Math.min(4, grosor / 2, y0 - y1) : 0;
                    return <path key={series[s].nombre} fill={series[s].color} d={`M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + grosor - r}Q${x + grosor},${y1} ${x + grosor},${y1 + r}V${y0}Z`} />;
                  })}
                  {((k + 1) % cada === 0 || (k === 0 && cada > 2)) && (
                    <text x={x + grosor / 2} y={alto - 7} textAnchor="middle" fontSize="13" fill="var(--tinta-2)">{c.corto}</text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
        {i !== undefined && (
          <Lectura x={MARGEN.izquierda + banda * (i + 0.5)} ancho={ancho} titulo={columnas[i].titulo}
            filas={[
              ...usadas.map((s) => ({ serie: s, nombre: s.nombre.toLowerCase(), valor: formato(columnas[i].valores[series.indexOf(s)]) })).reverse(),
              ...(total && usadas.length > 1 ? [{ nombre: total, valor: formato(columnas[i].valores.reduce((a, b) => a + b, 0)) }] : []),
            ]} />
        )}
      </div>
      {!sinTabla && <TablaDatos cabeceras={['', ...usadas.map((s) => s.nombre)]} filas={columnas.map((c) => [c.titulo, ...usadas.map((s) => formato(c.valores[series.indexOf(s)]))])} />}
    </div>
  );
}

export interface SerieLinea extends Serie { valores: (number | undefined)[]; discontinua?: boolean }

/** Líneas que comparten el mismo eje horizontal. */
export function Lineas({ xs, series, titulo, etiquetaX, formato, formatoEje, descripcion, alto = 280, marcasX, desdeCero = true, referencia, area, sinTabla, pie }: {
  xs: number[]; series: readonly SerieLinea[]; titulo: (x: number) => string; etiquetaX: (x: number) => string;
  formato: (x: number) => string; formatoEje: (x: number, max: number) => string; descripcion: string; alto?: number;
  marcasX: number[]; desdeCero?: boolean; referencia?: { x: number; texto: string }; area?: boolean; sinTabla?: boolean; pie?: ReactNode;
}) {
  const { ref, ancho } = useAncho();
  const todos = series.flatMap((s) => s.valores.filter((v) => v !== undefined));
  const min = desdeCero ? Math.min(0, ...todos) : Math.min(...todos);
  const ejes = marcas(min, Math.max(...todos, min + 1e-6));
  const yMin = ejes[0];
  const yMax = ejes[ejes.length - 1];
  const w = Math.max(1, ancho - MARGEN.izquierda - MARGEN.derecha - 6);
  const h = alto - MARGEN.arriba - MARGEN.abajo;
  const x0 = xs[0];
  const x1 = xs[xs.length - 1];
  const px = (v: number) => MARGEN.izquierda + ((v - x0) / (x1 - x0 || 1)) * w;
  const py = (v: number) => MARGEN.arriba + h - ((v - yMin) / (yMax - yMin)) * h;
  const { i, eventos } = useCursor(xs.length, (x) => {
    const v = x0 + ((x - MARGEN.izquierda) / w) * (x1 - x0);
    let mejor = 0;
    for (let k = 1; k < xs.length; k++) if (Math.abs(xs[k] - v) < Math.abs(xs[mejor] - v)) mejor = k;
    return mejor;
  });
  const camino = (vs: (number | undefined)[]) => {
    let d = '';
    vs.forEach((v, k) => { if (v !== undefined) d += `${d && vs[k - 1] !== undefined ? 'L' : 'M'}${px(xs[k]).toFixed(1)},${py(v).toFixed(1)}`; });
    return d;
  };
  const finales = series.map((s) => s.valores.findLastIndex((v) => v !== undefined));
  const refX = referencia && px(referencia.x);
  // El rótulo de la línea vertical va hacia el lado con más sitio y, si no cabe entero, en dos líneas
  const rotulo = (() => {
    if (!referencia || refX === undefined) return undefined;
    const largo = (t: string) => t.length * 7.1;
    const sitio = { fin: refX - 7 - MARGEN.izquierda, inicio: ancho - refX - 7 };
    const lado = refX > ancho / 2 ? 'fin' : 'inicio';
    const otro = lado === 'fin' ? 'inicio' : 'fin';
    if (largo(referencia.texto) <= sitio[lado]) return { lado, lineas: [referencia.texto] };
    if (largo(referencia.texto) <= sitio[otro]) return { lado: otro, lineas: [referencia.texto] };
    const mitad = referencia.texto.length / 2;
    const corte = [...referencia.texto.matchAll(/ /g)].map((m) => m.index).sort((a, b) => Math.abs(a - mitad) - Math.abs(b - mitad))[0] ?? referencia.texto.length;
    return { lado: sitio.fin > sitio.inicio ? 'fin' : 'inicio', lineas: [referencia.texto.slice(0, corte), referencia.texto.slice(corte + 1)] };
  })();
  // En pantallas estrechas no caben todas las etiquetas: sale una de cada dos, de cada tres… contando desde la última
  const enEje = marcasX.filter((v) => v >= x0 && v <= x1);
  const letra = Math.max(0, ...enEje.map((v) => etiquetaX(v).length)) * 7.6;
  const salto = [1, 2, 3, 4, 5].find((n) => enEje.every((v, k) => k < n || px(v) - px(enEje[k - n]) >= letra + 10)) ?? 5;
  const etiquetas = enEje.filter((_, k) => (enEje.length - 1 - k) % salto === 0);

  return (
    <div>
      {series.length > 1 && <Leyenda series={series} linea />}
      <div ref={ref} {...eventos} role="group" aria-label={`${descripcion} Usa las flechas para recorrer los datos.`} className="caja-grafico relative mt-2 touch-pan-y" style={{ height: alto }}>
        {ancho > 0 && (
          <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} className="grafico" style={{ '--ancho': `${ancho}px` } as CSSProperties} aria-hidden>
            {ejes.map((v) => (
              <g key={v}>
                <line x1={MARGEN.izquierda} x2={ancho - MARGEN.derecha} y1={py(v)} y2={py(v)} stroke={v === 0 && yMin < 0 ? 'var(--linea-fuerte)' : 'var(--linea)'} />
                <text x={MARGEN.izquierda - 8} y={py(v) + 4} textAnchor="end" fontSize="13" fill="var(--tinta-2)" className="tabular-nums">{formatoEje(v, Math.max(Math.abs(yMin), yMax))}</text>
              </g>
            ))}
            {etiquetas.map((v) => <text key={v} x={Math.min(px(v), ancho - letra / 2)} y={alto - 7} textAnchor="middle" fontSize="13" fill="var(--tinta-2)">{etiquetaX(v)}</text>)}
            {refX !== undefined && (
              <g>
                <line x1={refX} x2={refX} y1={MARGEN.arriba} y2={MARGEN.arriba + h} stroke="var(--tinta-2)" strokeWidth="1.5" strokeDasharray="6 4" />
                {rotulo!.lineas.map((t, k) => <text key={k} x={refX + (rotulo!.lado === 'fin' ? -7 : 7)} y={MARGEN.arriba + 13 + k * 16} textAnchor={rotulo!.lado === 'fin' ? 'end' : 'start'} fontSize="13" fill="var(--tinta)">{t}</text>)}
              </g>
            )}
            {area && series.length === 1 && (
              <path d={`${camino(series[0].valores)}L${px(xs[finales[0]])},${py(Math.max(0, yMin))}L${px(x0)},${py(Math.max(0, yMin))}Z`} fill={series[0].color} opacity="0.12" />
            )}
            {i !== undefined && <line x1={px(xs[i])} x2={px(xs[i])} y1={MARGEN.arriba} y2={MARGEN.arriba + h} stroke="var(--linea-fuerte)" />}
            {series.map((s) => <path key={s.nombre} d={camino(s.valores)} fill="none" stroke={s.color} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.discontinua ? '2 6' : undefined} />)}
            {series.map((s, k) => {
              const j = i ?? finales[k];
              const v = s.valores[j];
              return v === undefined ? null : <circle key={s.nombre} cx={px(xs[j])} cy={py(v)} r="5" fill={s.color} stroke="var(--papel)" strokeWidth="2" />;
            })}
          </svg>
        )}
        {i !== undefined && (
          <Lectura x={px(xs[i])} ancho={ancho} titulo={titulo(xs[i])}
            filas={series.flatMap((s) => (s.valores[i] === undefined ? [] : [{ serie: s, nombre: series.length > 1 ? s.nombre : '', valor: formato(s.valores[i]) }]))} />
        )}
      </div>
      {pie && <p className="mt-1 text-[0.95rem] text-tinta-2">{pie}</p>}
      {!sinTabla && <TablaDatos cabeceras={['', ...series.map((s) => s.nombre)]} filas={xs.map((x, k) => [titulo(x), ...series.map((s) => (s.valores[k] === undefined ? '—' : formato(s.valores[k])))])} />}
    </div>
  );
}

/** Un total repartido en partes: barra horizontal con sus importes. */
export function Reparto({ partes, formato, descripcion }: { partes: { nombre: string; valor: number; color: string }[]; formato: (x: number) => string; descripcion: string }) {
  const visibles = partes.filter((p) => p.valor > 0);
  const total = visibles.reduce((s, p) => s + p.valor, 0) || 1;
  return (
    <div>
      <div className="flex h-4 gap-0.5" role="img" aria-label={`${descripcion}: ${visibles.map((p) => `${p.nombre} ${formato(p.valor)}`).join(', ')}`}>
        {visibles.map((p) => <div key={p.nombre} className="h-full min-w-1 rounded-[4px]" style={{ background: p.color, flexGrow: p.valor / total, flexBasis: 0 }} />)}
      </div>
      <dl className="mt-3 space-y-1.5">
        {visibles.map((p) => (
          <div key={p.nombre} className="flex items-baseline justify-between gap-4">
            <dt className="flex items-baseline gap-2"><span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: p.color }} />{p.nombre}</dt>
            <dd className="font-semibold tabular-nums">{formato(p.valor)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
