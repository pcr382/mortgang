// Lo que se sabe de la zona o la calle elegida
import { TrendingDown, TrendingUp, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  cadena, comparables, datoCercano, datoDe, enAnios, escribirPeriodo, fechaDato, nivelDe, nombreClaro, nombreDe, porEdificio, resumenCalle, serieDe,
  TIPOS_COMPRA, ventasDe, type Almacen, type Contrato, type Dato, type TipoAlquiler, type TipoCompra, type Vista,
} from '../../lib/vivienda.ts';
import { conCatastro, enlaceCatastro } from '../../lib/callejero.ts';
import { Lineas } from '../graficos.tsx';
import { abrirPiso } from '../piso/entrada.ts';
import { EnlaceExterno, Termino } from '../ui.tsx';
import { cambioPct, conUnidad, cuando, cuantos, importe, NOMBRES_COMPRA, PUBLICAN, QUE_ES, unidad, type Calle, type Sitio } from './comun.ts';

const provinciaConArticulo = (zona: string, a: Almacen) => (nivelDe(zona) === 'provincia' ? `la provincia de ${nombreDe(zona, a.buscador)}` : nivelDe(zona) === 'pais' ? 'España' : nombreDe(zona, a.buscador));

function Cambio({ dato }: { dato: Dato }) {
  if (dato.variacion === undefined) return null;
  const Icono = dato.variacion >= 0 ? TrendingUp : TrendingDown;
  return <p className="mt-2 flex items-center gap-1.5 font-semibold"><Icono aria-hidden className="size-5 text-tinta-2" />{cambioPct(dato.variacion)} en un año</p>;
}

/** La mitad central de los alquileres, sobre una regla */
function Rango({ dato, v }: { dato: Dato; v: Vista }) {
  if (!dato.rango) return null;
  const [bajo, alto] = dato.rango;
  const margen = (alto - bajo) * 0.45;
  const en = (x: number) => `${((x - bajo + margen) / (alto - bajo + margen * 2)) * 100}%`;
  return (
    <div className="mt-5">
      <p>La mitad paga entre <strong>{importe(bajo, v)}</strong> y <strong>{importe(alto, v)}</strong>.</p>
      <div aria-hidden className="relative mt-3 h-3 rounded-full bg-hundido">
        <div className="absolute inset-y-0 rounded-full bg-marca/45" style={{ left: en(bajo), right: `calc(100% - ${en(alto)})` }} />
        <div className="absolute -inset-y-1 w-1 rounded-full bg-tinta" style={{ left: en(dato.valor) }} />
      </div>
      <div aria-hidden className="relative mt-1 h-5 text-[0.88rem] text-tinta-2">
        <span className="absolute -translate-x-1/2" style={{ left: en(bajo) }}>{importe(bajo, v)}</span>
        <span className="absolute -translate-x-1/2" style={{ left: en(alto) }}>{importe(alto, v)}</span>
      </div>
    </div>
  );
}

function Comparacion({ a, zona, dato, zonas, v }: { a: Almacen; zona: string; dato: Dato; zonas: string[]; v: Vista }) {
  const partes = comparables(a, zonas, v).flatMap((z) => {
    // Con la misma fuente: un barrio se compara con las escrituras de su municipio, no con sus tasaciones
    const otro = v.contrato === 'nuevo' && v.operacion === 'alquiler' ? datoDe(a, z, v)?.valor : serieDe(a, z, v, dato.fuente)?.v.findLast((x) => x !== undefined);
    if (!otro || v.medida !== 'm2') return [];
    const d = Math.round((dato.valor / otro - 1) * 100);
    const donde = provinciaConArticulo(z, a);
    return [{ z, texto: d === 0 ? `igual que en ${donde}` : d >= 100 ? `${(dato.valor / otro).toLocaleString('es-ES', { maximumFractionDigits: 1 })} veces el de ${donde}` : `un ${Math.abs(d)} % ${d > 0 ? 'más' : 'menos'} que en ${donde}` }];
  });
  if (!partes.length || nivelDe(zona) === 'pais') return null;
  return <p className="mt-3">Es {partes.map((p) => p.texto).join(' y ')}.</p>;
}

/** De dónde sale el precio de un contrato nuevo, y cuánto pagan quienes ya están dentro */
function DeDonde({ a, zona, dato, v }: { a: Almacen; zona: string; dato: Dato; v: Vista }) {
  const { segun, margen, casos } = dato;
  const ya = datoDe(a, zona, { ...v, contrato: 'vigente' });
  return (
    <>
      {ya && <p className="mt-3">Quienes ya viven de alquiler pagan <strong>{conUnidad(ya.valor, v)}</strong>, con contratos que a menudo son de hace años.</p>}
      <p className="mt-3 text-[0.95rem] text-tinta-2">
        {dato.fuente === 'nuevo' && segun ? <>{casos ? `${segun.media ? 'Media' : 'El del medio'} de los ${cuantos(casos)} contratos firmados` : 'Media de los contratos firmados'} {cuando(segun.periodo)}, según {PUBLICAN[segun.fuente].quien}. Junta pisos y casas.</>
          : segun ? <><strong>Es una estimación</strong>, ajustada a los contratos firmados {cuando(segun.periodo)} en {segun.zona === zona ? 'esta zona' : provinciaConArticulo(segun.zona, a)}, que publica {PUBLICAN[segun.fuente].quien}.</>
            : <><strong>Es una estimación</strong>: {zona === 'ES' ? 'de la mayoría de comunidades no hay' : 'aquí no hay'} datos abiertos de lo que se firma. Sale de los alquileres de {a.nuevos?.base} y de lo que suben los contratos nuevos, según el INE.{margen && <> Lo normal es que el real esté entre {importe(margen[0], v)} y {importe(margen[1], v)}.</>}</>}
      </p>
    </>
  );
}

const marca = <span className="text-tinta-2">*</span>;

/** Compra: todo lo que se publica, por tipo de vivienda */
function TablaCompra({ a, zonas }: { a: Almacen; zonas: string[] }) {
  const [zona] = zonas;
  const mia = nivelDe(zona) === 'seccion' || nivelDe(zona) === 'distrito' ? zonas.find((z) => nivelDe(z) === 'municipio')! : zona;
  const desde = zonas.slice(zonas.indexOf(mia));
  const celda = (medida: Vista['medida'], tipo: TipoCompra): ReactNode => {
    const v: Vista = { operacion: 'compra', medida, compra: tipo, alquiler: 'piso' };
    const c = datoCercano(a, desde, v);
    if (!c || nivelDe(c.zona) === 'pais' && mia !== 'ES') return '—';
    return c.zona === mia ? importe(c.dato.valor, v) : <span className="text-tinta-2">{importe(c.dato.valor, v)}{marca}</span>;
  };
  const conVentas = ventasDe(a, mia, 'total');
  const edificios = (['piso', 'casa'] as const).filter((e) => porEdificio(a, mia, 'm2', e));
  // De qué zonas mayores vienen los datos con asterisco
  const prestadas = [...new Set(TIPOS_COMPRA.flatMap((t) => (['m2', 'precio'] as const).flatMap((m) => {
    const c = t === 'protegida' && m === 'precio' ? undefined : datoCercano(a, desde, { operacion: 'compra', medida: m, compra: t, alquiler: 'piso' });
    return c && c.zona !== mia && nivelDe(c.zona) !== 'pais' ? [provinciaConArticulo(c.zona, a)] : [];
  })))];
  return (
    <>
      <div className="mt-5 overflow-x-auto">
        <table className="tabla tabla-justa">
          <thead><tr><th>Vivienda</th><th>Por m²</th><th>Precio medio</th>{conVentas && <th>Ventas en un año</th>}</tr></thead>
          <tbody>
            {TIPOS_COMPRA.map((t) => (
              <tr key={t} className={t === 'total' ? 'font-semibold' : undefined}>
                <td className="xl:whitespace-nowrap">{NOMBRES_COMPRA[t]}</td><td>{celda('m2', t)}</td><td>{t === 'protegida' ? '—' : celda('precio', t)}</td>{conVentas && <td>{cuantos(ventasDe(a, mia, t)?.ventas ?? 0)}</td>}
              </tr>
            ))}
            {edificios.map((e) => {
              const [m2, precio] = (['m2', 'precio'] as const).map((m) => porEdificio(a, mia, m, e));
              return <tr key={e}><td>{e === 'piso' ? 'Pisos' : 'Casas'}<span className="text-tinta-2"> †</span></td><td>{m2 ? importe(m2.valor, { operacion: 'compra', medida: 'm2' }) : '—'}</td><td>{precio ? importe(precio.valor, { operacion: 'compra', medida: 'precio' }) : '—'}</td>{conVentas && <td />}</tr>;
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[0.92rem] text-tinta-2">
        {prestadas.length > 0 && <span className="block">* Media de {prestadas.join(' o de ')}: de aquí no se publica.</span>}
        {edificios.length > 0 && <span className="block">† Según las escrituras y por m² útil: sale más caro que por m² construido.</span>}
      </p>
    </>
  );
}

function TablaAlquiler({ a, zona }: { a: Almacen; zona: string }) {
  const tipos = (['piso', 'casa'] as const).filter((t) => datoDe(a, zona, { operacion: 'alquiler', medida: 'm2', compra: 'total', alquiler: t }));
  if (!tipos.length) return null;
  const ver = (t: TipoAlquiler, medida: Vista['medida'], contrato: Contrato) => { const v: Vista = { operacion: 'alquiler', medida, compra: 'total', alquiler: t, contrato }; const d = datoDe(a, zona, v); return d ? importe(d.valor, v) : '—'; };
  const d = (t: TipoAlquiler) => datoDe(a, zona, { operacion: 'alquiler', medida: 'm2', compra: 'total', alquiler: t });
  const juntos = d('piso')?.fuente === 'alquilerIne';
  return (
    <div className="mt-5 overflow-x-auto">
      <table className="tabla tabla-justa">
        <thead><tr><th>Alquiler</th>{tipos.map((t) => <th key={t}>{juntos ? 'Pisos y casas' : t === 'piso' ? 'Pisos' : 'Casas'}</th>)}</tr></thead>
        <tbody>
          {([['nuevo', 'Si alquilas hoy'], ['vigente', 'Ya alquilados']] as const).flatMap(([c, texto]) => (['precio', 'm2'] as const).map((m) => (
            <tr key={c + m} className={m === 'precio' ? 'font-semibold' : undefined}><td>{texto}, {m === 'precio' ? 'al mes' : 'por m²'}</td>{tipos.map((t) => <td key={t}>{ver(t, m, c)}</td>)}</tr>
          )))}
          {!juntos && <tr><td>Tamaño habitual</td>{tipos.map((t) => <td key={t}>{d(t)?.tamano ? `${d(t)!.tamano} m²` : '—'}</td>)}</tr>}
          {!juntos && <tr><td>Alquileres en vigor</td>{tipos.map((t) => <td key={t}>{d(t)?.casos ? cuantos(d(t)!.casos!) : '—'}</td>)}</tr>}
        </tbody>
      </table>
    </div>
  );
}

/** Evolución de la zona y de las que la contienen, con la misma fuente */
export function Evolucion({ a, zonas, v: pedida }: { a: Almacen; zonas: string[]; v: Vista }) {
  // De los contratos nuevos no hay una serie igual para todas las zonas
  const v: Vista = { ...pedida, contrato: 'vigente' };
  const cercano = datoCercano(a, zonas, v);
  if (!cercano) return null;
  const desde = zonas.slice(zonas.indexOf(cercano.zona));
  const principal = serieDe(a, cercano.zona, v);
  if (!principal || principal.v.filter((x) => x !== undefined).length < 2) return null;
  const { fuente } = cercano.dato;
  const enMetros: Vista = v.operacion === 'alquiler' ? { ...v, medida: 'm2' } : v;
  const colores = ['var(--marca)', 'var(--serie-2)', 'var(--serie-1)'];
  const series = [cercano.zona, ...comparables(a, desde, v)].slice(0, 3).map((z, i) => {
    const s = i ? serieDe(a, z, v, fuente)! : principal;
    const en = new Map(s.xs.map((x, k) => [x, s.v[k]]));
    return { nombre: nombreClaro(z, a.buscador), color: colores[i], valores: principal.xs.map((x) => en.get(x)) };
  });
  const anios = principal.xs.filter((x) => Number.isInteger(x));
  const cada = anios.length > 24 ? 5 : anios.length > 12 ? 4 : 2;
  return (
    <section className="mt-12">
      <h2>Cómo ha cambiado</h2>
      <p className="mt-2 max-w-[68ch] text-tinta-2">{QUE_ES[fuente]}{fuente === 'tasacion' ? '' : `, ${unidad(enMetros)}`}{v.operacion === 'compra' ? (v.compra === 'total' ? '' : `. ${NOMBRES_COMPRA[v.compra]}`) : fuente === 'alquiler' ? `. ${v.alquiler === 'piso' ? 'Pisos' : 'Casas'}` : ''}. Sin descontar la inflación.{pedida.operacion === 'alquiler' && pedida.contrato === 'nuevo' && ' De los contratos nuevos no hay una serie igual para toda España.'}</p>
      <div className="panel mt-4 p-4 sm:p-6">
        <Lineas key={`${cercano.zona}${v.operacion}${v.medida}${v.compra}${v.alquiler}`} xs={principal.xs} series={series} marcasX={anios.filter((x) => x % cada === 0)} etiquetaX={String}
          titulo={(x) => fechaDato(escribirPeriodo(x, principal.trimestral))} formato={(x) => importe(x, enMetros)} formatoEje={(x) => (Math.abs(x) < 100 ? `${x.toLocaleString('es-ES')} €` : `${cuantos(x)} €`)}
          descripcion={`Evolución del precio en ${nombreClaro(cercano.zona, a.buscador)}.`} />
      </div>
    </section>
  );
}

/** Enlace al mapa del Catastro, centrado en el portal más cercano */
function Catastro({ sitio, calle }: { sitio?: Sitio; calle?: boolean }) {
  if (!sitio?.refCatastral) return null;
  return (
    <p className="mt-4 rounded-xl bg-hundido px-4 py-3">
      <EnlaceExterno href={enlaceCatastro(sitio.refCatastral)}>{calle ? 'Precio de compra en esta calle' : `Precio de compra junto a ${sitio.nombre}`}</EnlaceExterno>
      <span className="mt-1 block text-[0.95rem] text-tinta-2">Es el mapa oficial del <Termino id="valor-referencia">Catastro</Termino>, con el precio por m² de cada grupo de calles. No permite copiar sus datos, por eso se abre aparte.</span>
    </p>
  );
}

export function FichaZona({ a, zona, zonas, v, sitio, cargando, volver }: {
  a: Almacen; zona: string; zonas: string[]; v: Vista; sitio?: Sitio; cargando: boolean; volver?: { texto: string; alPulsar: () => void };
}) {
  const cercano = datoCercano(a, zonas, v);
  const propio = cercano?.zona === zona;
  const nuevo = v.operacion === 'alquiler' && v.contrato === 'nuevo';
  const nivel = nivelDe(zona)!;
  const fecha = cercano && fechaDato(cercano.dato.fecha);
  const queBusca = v.operacion === 'compra' ? (v.compra === 'total' ? 'compra' : NOMBRES_COMPRA[v.compra].toLowerCase()) : `alquiler de ${v.alquiler === 'piso' ? 'pisos' : 'casas'}`;
  return (
    <div>
      {volver && <button type="button" className="boton boton-mini mb-4" onClick={volver.alPulsar}><Undo2 aria-hidden className="size-4" />{volver.texto}</button>}
      <h2>{nombreClaro(zona, a.buscador)}</h2>
      {sitio && (nivel === 'seccion' || nivel === 'distrito') && <p className="mt-1 text-tinta-2">Alrededor de {sitio.nombre}</p>}
      {cargando && !cercano ? <p className="mt-5 text-tinta-2" role="status">Cargando precios…</p> : cercano ? (
        <>
          {!propio && <p className="mt-4">No se publica un precio de {queBusca} para {nivel === 'municipio' ? 'este municipio' : nivel === 'barrio' ? 'este barrio' : 'una zona tan pequeña'}. El más cercano es el de <strong>{provinciaConArticulo(cercano.zona, a)}</strong>:</p>}
          <p className="mt-4 text-[clamp(2.2rem,1.7rem+2vw,3.2rem)] font-semibold leading-none tracking-tight">{importe(cercano.dato.valor, v)}</p>
          <p className="mt-1.5 text-[1.05rem]">{unidad(v)}</p>
          <Cambio dato={cercano.dato} />
          <Comparacion a={a} zona={cercano.zona} dato={cercano.dato} zonas={zonas.slice(zonas.indexOf(cercano.zona))} v={v} />
          {nuevo ? <DeDonde a={a} zona={cercano.zona} dato={cercano.dato} v={v} /> : <p className="mt-3 text-[0.95rem] text-tinta-2">{QUE_ES[cercano.dato.fuente]}, {fecha}.{cercano.dato.casos !== undefined && cercano.dato.casos < 30 && ` Solo hay ${cuantos(cercano.dato.casos)}: tómalo como una pista.`}</p>}
          <Rango dato={cercano.dato} v={v} />
        </>
      ) : <p className="mt-4">{nivel === 'pais' && v.operacion === 'alquiler' ? 'De toda España solo se publica el alquiler de pisos y casas juntos. Toca una provincia en el mapa para ver el de las casas, o elige «Pisos».' : `No hay ningún dato oficial de ${queBusca} aquí. Prueba con otra opción o con una zona mayor.`}</p>}
      {v.operacion === 'compra' && <Catastro sitio={sitio} />}
      {sitio?.lugar && <button type="button" className="boton mt-4" onClick={() => abrirPiso(sitio.lugar!)}>Rellenar la ficha de un piso aquí</button>}
      {v.operacion === 'compra' ? <TablaCompra a={a} zonas={zonas} /> : cercano && <TablaAlquiler a={a} zona={cercano.zona} />}
    </div>
  );
}

/** Una calle entera: qué se paga en las zonas por las que pasa */
export function FichaCalle({ a, calle, v, sitio, cargando, alElegir }: { a: Almacen; calle: Calle; v: Vista; sitio?: Sitio; cargando: boolean; alElegir: (zona: string) => void }) {
  const r = v.operacion === 'alquiler' ? resumenCalle(a, calle.tramos, v) : undefined;
  const total = calle.tramos.reduce((s, t) => s + t.metros, 0);
  const cercano = v.operacion === 'compra' ? datoCercano(a, cadena(calle.lugar.municipio, a.buscador), v) : undefined;
  return (
    <div>
      <h2>{calle.lugar.nombre}</h2>
      <p className="mt-1 text-tinta-2">{calle.lugar.nombreMunicipio}</p>
      {v.operacion === 'compra' ? (
        <>
          {cercano && <p className="mt-4">Ninguna fuente oficial deja copiar el precio de compra de cada calle. En {provinciaConArticulo(cercano.zona, a)} la media es de <strong>{conUnidad(cercano.dato.valor, v)}</strong>, y el Catastro enseña el de esta calle:</p>}
          {conCatastro(calle.lugar.municipio.slice(0, 2)) ? <Catastro sitio={sitio} calle /> : <p className="mt-4 text-tinta-2">El mapa de precios del Catastro no cubre el País Vasco ni Navarra.</p>}
        </>
      ) : r ? (
        <>
          <p className="mt-4 text-[clamp(2.2rem,1.7rem+2vw,3.2rem)] font-semibold leading-none tracking-tight">{importe(r.media, v)}</p>
          <p className="mt-1.5 text-[1.05rem]">{unidad(v)}, de media en la calle{v.contrato === 'nuevo' && ' si alquilas hoy (estimación)'}</p>
          {r.conDato > 1 && <p className="mt-3">Según el tramo, entre <strong>{importe(r.minimo, v)}</strong> y <strong>{importe(r.maximo, v)}</strong>.</p>}
        </>
      ) : <p className="mt-4" role="status">{cargando ? 'Cargando precios…' : `No hay alquileres de ${v.alquiler === 'piso' ? 'pisos' : 'casas'} suficientes en esta calle para dar un precio.`}</p>}
      {v.operacion === 'alquiler' && !cargando && (
        <>
          <h3 className="mt-6">Tramo a tramo</h3>
          <p className="mt-1 text-[0.95rem] text-tinta-2">Las zonas por las que pasa. Cada una junta unas pocas calles.</p>
          <div className="mt-2 max-h-80 overflow-auto">
            <table className="tabla tabla-justa">
              <thead className="sticky top-0 bg-papel"><tr><th>Zona</th><th>Parte de la calle</th><th>Alquiler</th></tr></thead>
              <tbody>{calle.tramos.map((t) => {
                const d = datoDe(a, t.id, v);
                return <tr key={t.id}><td><button type="button" className="enlace min-h-9 text-left leading-tight" onClick={() => alElegir(t.id)}>{nombreDe(t.id, a.buscador)}</button></td><td>{Math.max(1, Math.round((t.metros / total) * 100))} %</td><td>{d ? importe(d.valor, v) : '—'}</td></tr>;
              })}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/** Año del último dato, para los textos */
export const anioDe = (fecha: string) => Math.floor(enAnios(fecha));
