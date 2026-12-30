import { ArrowRight } from 'lucide-react';
import { useDeferredValue, useMemo } from 'react';
import { Columnas } from '../components/graficos.tsx';
import { Campo, PieCifra, Termino } from '../components/ui.tsx';
import { condicionesTipicas, euriborActual, ine, mercado } from '../datos/index.ts';
import { useEstado, useRecordado } from '../estado.tsx';
import { hipotecaNueva } from '../lib/caso.ts';
import { duracion, euros, eurosCent, eurosEje, mesLargo, pct } from '../lib/formato.ts';
import { euriborConstante, porAnios, simular } from '../lib/motor.ts';

const SERIES = [
  { nombre: 'Intereses', color: 'var(--interes)' },
  { nombre: 'Capital', color: 'var(--capital)' },
  { nombre: 'Extra', color: 'var(--extra)' },
];

const CAMINOS = [
  { href: '#/aprender', titulo: 'No sé nada de hipotecas', texto: 'Una guía corta, con ejemplos que puedes tocar, desde «qué es» hasta «qué miro antes de firmar».' },
  { href: '#/capacidad', titulo: 'Quiero saber qué casa puedo pagar', texto: 'Con tus ingresos y ahorros, hasta qué precio llegas contando impuestos y gastos.' },
  { href: '#/ayudas', titulo: 'Quiero saber qué ayudas hay', texto: 'Avales, dinero y rebajas de impuestos del Estado, tu comunidad y los ayuntamientos.' },
  { href: '#/simulador', titulo: 'Tengo una oferta y quiero simularla', texto: 'Cuota, intereses, seguros, comisiones y amortizaciones cuando quieras.' },
  { href: '#/comparar', titulo: 'Dudo entre fija, mixta y variable', texto: 'Las tres frente a frente, y qué pasa con cada una si sube el Euríbor.' },
  { href: '#/mercado', titulo: 'Quiero saber cuánto cuesta una casa', texto: 'Precios oficiales de compra y alquiler en un mapa: provincias, ciudades, barrios y calles.' },
  { href: '#/piso', titulo: 'Estoy mirando un piso concreto', texto: 'Si es caro para su zona y cuánto pagarías cada mes con la comunidad, el IBI y la hipoteca.' },
  { href: '#/estrategias', titulo: 'Quiero acabar de pagar cuanto antes', texto: 'Cuánto tendrías que poner al mes, cuánto ahorras y si te conviene más guardar.' },
];

export function Inicio() {
  const { cambiar } = useEstado();
  const [capital, setCapital] = useRecordado('inicio-capital', 200_000);
  const [anios, setAnios] = useRecordado('inicio-anios', 30);
  const [tin, setTin] = useRecordado('inicio-tin', () => condicionesTipicas('fija').tin);
  const [extra, setExtra] = useRecordado('inicio-extra', 0);
  const d = useDeferredValue({ capital, anios, tin, extra });

  const { r, base } = useMemo(() => {
    const h = { ...hipotecaNueva('fija', d.capital, d.anios * 12), tin: d.tin };
    const e = euriborConstante(0);
    return { base: simular(h, e), r: simular({ ...h, amortizaciones: d.extra ? [{ id: 'x', importe: d.extra, mes: 1, cadaMeses: 1, modo: 'plazo' }] : [] }, e) };
  }, [d]);
  const columnas = useMemo(() => {
    const a = porAnios(r.filas);
    // Se mantienen los años que sobran, vacíos, para que se vea lo que se acorta
    return Array.from({ length: d.anios }, (_, i) => ({ titulo: `Año ${i + 1}`, corto: String(i + 1), valores: a[i] ? [a[i].interes, a[i].principal, a[i].amortizado] : [0, 0, 0] }));
  }, [r, d.anios]);

  return (
    <>
      <section className="grid items-center gap-x-12 gap-y-8 pt-8 sm:pt-12 lg:grid-cols-[5fr_7fr]">
        <div>
          <h1>Entiende tu hipoteca antes de firmarla</h1>
          <p className="mt-4 text-[1.15rem] leading-relaxed text-tinta-2">Pides {euros(d.capital)} y devuelves <strong className="text-tinta">{euros(d.capital + r.intereses)}</strong>. Mueve los controles y mira de dónde sale la diferencia.</p>
          <div className="mt-6 space-y-4">
            <Campo etiqueta="Dinero que pides" valor={capital} min={1000} max={5_000_000} unidad="€" deslizador={{ min: 50_000, max: 500_000, paso: 5000 }} onCambio={setCapital} />
            <div className="grid grid-cols-2 gap-4">
              <Campo etiqueta="Años" valor={anios} min={1} max={40} entero deslizador={{ min: 5, max: 40, paso: 1 }} onCambio={setAnios} />
              <Campo etiqueta="Interés fijo" valor={tin} min={0} max={15} unidad="%" deslizador={{ min: 0.5, max: 6, paso: 0.05 }} onCambio={(v) => setTin(Math.round(v * 100) / 100)} />
            </div>
            <Campo etiqueta="Si cada mes pones de más…" valor={extra} min={0} max={50_000} unidad="€" deslizador={{ min: 0, max: 2000, paso: 50 }} onCambio={setExtra} />
          </div>
        </div>

        <div className="panel p-4 sm:p-6">
          <div className="mb-5 grid grid-cols-3 gap-4">
            <div><div className="text-[0.95rem] leading-tight text-tinta-2">Cuota al mes</div><div className="mt-1 text-[clamp(1.25rem,0.9rem+1.6vw,1.9rem)] font-semibold leading-tight">{eurosCent(r.cuotaInicial)}</div></div>
            <div><div className="text-[0.95rem] leading-tight text-tinta-2">Intereses</div><div className="mt-1 text-[clamp(1.25rem,0.9rem+1.6vw,1.9rem)] font-semibold leading-tight">{euros(r.intereses)}</div></div>
            <div><div className="text-[0.95rem] leading-tight text-tinta-2">Terminas en</div><div className="mt-1 text-[clamp(1.05rem,0.8rem+1.2vw,1.5rem)] font-semibold leading-tight">{duracion(r.meses)}</div></div>
          </div>
          <Columnas descripcion="Pagos de cada año divididos en intereses, capital y dinero extra." columnas={columnas} series={SERIES} formato={euros} formatoEje={eurosEje} total="en total" alto={290} />
          <p className="mt-3 min-h-14 text-[1.05rem] leading-snug" aria-live="polite">
            {d.extra > 0 ? <>Con {euros(d.extra)} más al mes te ahorras <strong>{euros(base.intereses - r.intereses)}</strong> de intereses y acabas <strong>{duracion(base.meses - r.meses)} antes</strong>.</>
              : <>Cada columna es un año. Al principio pagas más <Termino id="interes">intereses</Termino>, porque debes más dinero. Prueba a poner algo de más cada mes.</>}
          </p>
          <button type="button" className="boton mt-4" onClick={() => {
            cambiar({ nombre: 'Mi hipoteca', hipoteca: { ...hipotecaNueva('fija', capital, anios * 12), tin, amortizaciones: extra ? [{ id: 'inicio', importe: extra, mes: 1, cadaMeses: 1, modo: 'plazo' }] : [] } });
            location.hash = '#/simulador';
          }}>Seguir con estos números en el simulador</button>
        </div>
      </section>

      <section className="mt-16">
        <h2>¿Por dónde empiezas?</h2>
        <ul className="mt-4 divide-y divide-linea border-y border-linea">
          {CAMINOS.map((c) => (
            <li key={c.href}>
              <a href={c.href} className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 py-4 hover:bg-hundido sm:grid-cols-[minmax(16rem,2fr)_3fr_auto] sm:px-3">
                <strong className="font-titulo text-[1.2rem] font-semibold leading-tight">{c.titulo}</strong>
                <span className="text-tinta-2 max-sm:row-start-2">{c.texto}</span>
                <ArrowRight aria-hidden className="size-5 text-marca transition-transform group-hover:translate-x-1 max-sm:row-span-2" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16">
        <h2>Cómo están las cosas</h2>
        <p className="mt-2 text-tinta-2">Datos oficiales que se actualizan solos.</p>
        <dl className="mt-5 grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-4">
          {[
            [<Termino key="e" id="euribor">Euríbor</Termino>, pct(euriborActual.valor), `Media de ${mesLargo(euriborActual.mes)}`],
            ['Interés medio al firmar', pct(ine.nacional.tipoMedio), `Vivienda, ${mesLargo(ine.nacional.mes)}`],
            ['Hipoteca media', euros(ine.nacional.importeMedio), `A ${ine.nacional.plazoMedio} años`],
            ['Eligen tipo fijo', `${Math.round(ine.nacional.porcentajeFijo)} de cada 100`, `Tipo oficial del BCE: ${pct(mercado.tipoOficial)}`],
          ].map(([n, v, nota], i) => (
            <div key={i}><dt className="text-tinta-2">{n}</dt><dd className="mt-1 text-left text-[1.7rem] font-semibold leading-tight">{v}</dd><dd><PieCifra className="mt-1">{nota}</PieCifra></dd></div>
          ))}
        </dl>
        <a className="enlace mt-6 inline-block" href="#/datos">Ver Euríbor, bancos y comunidades</a>
      </section>
    </>
  );
}
