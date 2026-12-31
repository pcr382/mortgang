import { ArrowDown, ChevronRight, Maximize2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EtiquetasEscala } from '../components/graficos.tsx';
import { Mapa, type Pieza } from '../components/Mapa.tsx';
import { Buscador } from '../components/mercado/Buscador.tsx';
import { conUnidad, cuando, cuantos, esEstimacion, importe, PUBLICAN, unidad, useCarga, type Calle, type Sitio } from '../components/mercado/comun.ts';
import { Evolucion, FichaCalle, FichaZona } from '../components/mercado/Ficha.tsx';
import { Edificios, FUENTE_GASTOS } from '../components/mercado/Edificios.tsx';
import { ListaZonas } from '../components/mercado/ListaZonas.tsx';
import { Pestanas } from '../components/mercado/Pestanas.tsx';
import { Vivienda } from '../components/mercado/Vivienda.tsx';
import { Cabecera, Desplegable, EnlaceExterno, Nota, Opciones, Termino } from '../components/ui.tsx';
import { cargarBarrios, cargarBase, cargarCalles, cargarProvincia, type Base } from '../datos/vivienda.ts';
import { conCatastro, portalEn, trazadoDe, type Lugar } from '../lib/callejero.ts';
import { fechaLarga } from '../lib/formato.ts';
import { cajaDe, crearLocalizador, mitadDe, puntoInterior, zonasDeCalle, type Caja, type Forma, type Punto } from '../lib/mapa.ts';
import {
  cadena, cortes, datoDe, fechaDato, grupoDe, municipioDe, nivelDe, nombreClaro, nombreDe, provinciaDe, resumenCalle,
  type Almacen, type Contrato, type Operacion, type TipoAlquiler, type TipoCompra, type Vista,
} from '../lib/vivienda.ts';
import { COMUNIDADES, PROVINCIAS, zonaComunidad } from '../lib/zonas.ts';

type Detalle = 'calles' | 'barrios' | 'distritos';

const CLAVE = 'hipotecas:mercado';
const INICIAL: Vista = { operacion: 'compra', medida: 'm2', compra: 'total', alquiler: 'piso', contrato: 'nuevo' };
function vistaGuardada(): Vista {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Vista>;
    const de = <T extends string>(v: T | undefined, validos: readonly T[], si: T) => (v && validos.includes(v) ? v : si);
    return {
      operacion: de(x.operacion, ['compra', 'alquiler'], 'compra'), medida: de(x.medida, ['m2', 'precio'], 'm2'),
      compra: de(x.compra, ['total', 'nueva', 'usada', 'protegida'], 'total'), alquiler: de(x.alquiler, ['piso', 'casa'], 'piso'), contrato: de(x.contrato, ['nuevo', 'vigente'], 'nuevo'),
    };
  } catch { return INICIAL; }
}

const ir = (zona: string) => { location.hash = zona === 'ES' ? '#/mercado' : `#/mercado/${zona}`; };

/** En el mapa de España, Canarias se dibuja más cerca, en un recuadro, como en cualquier mapa del país. */
const acercarCanarias = ([lat, lon]: Punto): Punto => [36.45 + (lat - 28.5) * 0.92, lon + 5.4];
const RECUADRO: Punto[][] = [[[37.6, -13.1], [37.6, -7.75], [35.35, -7.75]]];
const CANARIAS = ['35', '38'];
/** Ceuta y Melilla no se ven a esta escala: van como un círculo */
const PEQUENAS: Record<string, Punto> = { 51: [35.89, -5.32], 52: [35.29, -2.94] };

/** Trozo de municipio que enseña el mapa al abrirlo: donde está la mayoría de las zonas, sin el campo ni las pedanías lejanas. */
function cajaUrbana(formas: Forma[]): Caja {
  const zonas = formas.map((f) => { const [[s, o], [n, e]] = cajaDe(f.flat()); return { f, lat: (s + n) / 2, lon: (o + e) / 2, area: (n - s) * (e - o) }; });
  const entre = (de: 'lat' | 'lon') => { const v = zonas.map((z) => z[de]).sort((a, b) => a - b); return (x: number) => x >= v[Math.floor(v.length * 0.07)] && x <= v[Math.ceil(v.length * 0.93) - 1]; };
  const [enLat, enLon] = [entre('lat'), entre('lon')];
  const centrales = zonas.filter((z) => enLat(z.lat) && enLon(z.lon)).sort((a, b) => a.area - b.area);
  const elegidas = centrales.slice(0, Math.ceil(centrales.length * 0.92));
  return cajaDe((zonas.length < 6 || elegidas.length < 3 ? zonas : elegidas).flatMap((z) => z.f.flat()));
}

export function Mercado({ seccion }: { seccion?: string }) {
  const { datos: base, error, reintentar } = useCarga('base', cargarBase);
  return (
    <>
      <Cabecera titulo="Mercado">Cuánto cuesta comprar o alquilar en cada sitio, con datos oficiales.</Cabecera>
      <Pestanas actual="mercado" />
      {base ? <Explorador base={base} pedida={seccion ?? 'ES'} /> : error
        ? <Nota tipo="aviso">No se han podido cargar los precios. Comprueba la conexión. <button type="button" className="enlace" onClick={reintentar}>Volver a intentarlo</button></Nota>
        : <p role="status" className="text-tinta-2">Cargando precios…</p>}
    </>
  );
}

function Explorador({ base, pedida }: { base: Base; pedida: string }) {
  const { buscador } = base;
  const existe = nivelDe(pedida) !== undefined && (!municipioDe(pedida, buscador) ? !/^(\d|ES\d)/.test(pedida) : municipioDe(pedida, buscador)! in buscador.municipios);
  // Las comunidades con una sola provincia se miran como provincia: así tienen sus municipios
  const zona = !existe ? 'ES' : nivelDe(pedida) === 'comunidad' ? zonaComunidad(pedida.slice(1)) : pedida;
  const nivel = nivelDe(zona)!;
  const municipio = municipioDe(zona, buscador);
  const provincia = provinciaDe(zona, buscador);

  const [v, setV] = useState(vistaGuardada);
  const [preferido, setPreferido] = useState<Detalle>('calles');
  const [calle, setCalle] = useState<Calle>();
  const [sitio, setSitio] = useState<Sitio>();
  const [foco, setFoco] = useState<{ de: string; caja: Caja }>();
  const [vez, setVez] = useState(0);
  const [aviso, setAviso] = useState<string>();
  const arriba = useRef<HTMLDivElement>(null);
  const ficha = useRef<HTMLDivElement>(null);
  useEffect(() => { try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch { /* da igual */ } }, [v]);
  const [cambioSolo, setCambioSolo] = useState<string>();
  const cambiar = (c: Partial<Vista>) => {
    const n = { ...v, ...c };
    setCambioSolo(undefined);
    // No se publica el precio medio de las protegidas, solo por metro
    if (n.operacion === 'compra' && n.compra === 'protegida' && n.medida === 'precio') {
      const porque = 'De la vivienda protegida solo se publica el precio por metro';
      if (c.medida) { n.compra = 'total'; setCambioSolo(`${porque}: para ver el total hemos pasado a «Todas».`); } else { n.medida = 'm2'; setCambioSolo(`${porque}: hemos pasado a «Por m²».`); }
    }
    setV(n);
  };

  // ── Datos ──
  const conBarrios = useMemo(() => new Set(Object.values(buscador.barrios).map(([, m]) => m)), [buscador]);
  const hayBarrios = !!municipio && conBarrios.has(municipio);
  const detalle: Detalle = nivel === 'barrio' ? 'barrios' : nivel === 'seccion' ? 'calles' : v.operacion === 'compra' ? (hayBarrios ? 'barrios' : 'calles') : preferido === 'barrios' && !hayBarrios ? 'calles' : preferido;
  const prov = useCarga(provincia, () => cargarProvincia(provincia!));
  const verCalles = !!municipio && (detalle !== 'barrios' || !!calle);
  const calles = useCarga(verCalles ? provincia : undefined, () => cargarCalles(provincia!));
  const barrios = useCarga(hayBarrios ? provincia : undefined, () => cargarBarrios(provincia!));
  const a = useMemo<Almacen>(() => ({
    resumen: base.resumen, espana: base.espana, alquileres: base.alquileres, nuevos: base.nuevos, buscador,
    compra: prov.datos?.compra, alquilerMunicipios: prov.datos?.alquilerMunicipios, alquilerSecciones: calles.datos?.alquilerSecciones,
  }), [base, buscador, prov.datos, calles.datos]);
  const fallo = [prov, calles, barrios].find((x) => x.error);
  const cargando = !!provincia && (!prov.datos || (verCalles && !calles.datos));

  // Barrio de la sección elegida, en las ciudades que los tienen
  const barrioDe = useMemo(() => {
    if (nivel !== 'seccion' || !calles.datos) return undefined;
    return Object.entries(calles.datos.mapa.barrios).find(([, s]) => s.includes(zona))?.[0];
  }, [nivel, zona, calles.datos]);
  const zonas = useMemo(() => cadena(zona, buscador, barrioDe), [zona, buscador, barrioDe]);

  // ── Qué se dibuja ──
  const { ids, formas } = useMemo(() => {
    const de = (m: Map<string, Forma>, prefijo = '', filtro: (id: string) => boolean = () => true) => new Map([...m].filter(([id]) => filtro(id)).map(([id, f]) => [prefijo + id, f] as const));
    if (nivel === 'pais' || nivel === 'comunidad') {
      const cerca = zona !== 'C05';
      const f = new Map([...base.mapa.zonas].filter(([p]) => cerca || CANARIAS.includes(p)).map(([p, x]) => [`P${p}`, cerca && CANARIAS.includes(p) ? x.map((q) => q.map((r) => r.map(acercarCanarias))) : x] as const));
      return { ids: [...f.keys()].sort(), formas: f };
    }
    if (nivel === 'provincia') { const f = prov.datos ? de(prov.datos.mapa.zonas) : new Map<string, Forma>(); return { ids: [...f.keys()], formas: f }; }
    if (detalle === 'barrios') { const f = barrios.datos ? de(barrios.datos.zonas, '', (id) => buscador.barrios[id]?.[1] === municipio) : new Map<string, Forma>(); return { ids: [...f.keys()], formas: f }; }
    if (!calles.datos) return { ids: [], formas: new Map<string, Forma>() };
    const secciones = de(calles.datos.mapa.zonas, '', (id) => id.startsWith(municipio!));
    if (detalle === 'calles') return { ids: [...secciones.keys()], formas: secciones };
    const distritos = new Map<string, Forma>();
    for (const [id, f] of secciones) distritos.set(id.slice(0, 7), [...(distritos.get(id.slice(0, 7)) ?? []), ...f]);
    return { ids: [...distritos.keys()], formas: distritos };
  }, [nivel, zona, detalle, municipio, base, buscador, prov.datos, calles.datos, barrios.datos]);

  // Dentro de un municipio, el precio de compra solo se publica por barrios
  const sinColor = v.operacion === 'compra' && !!municipio && detalle !== 'barrios';
  // De algunos tipos de vivienda no hay precio por municipios o barrios: el mapa enseña entonces el de todas
  const vMapa = useMemo<Vista>(() => {
    if (v.operacion !== 'compra' || v.compra === 'total' || ids.some((id) => datoDe(a, id, v))) return v;
    const todas: Vista = { ...v, compra: 'total' };
    return ids.some((id) => datoDe(a, id, todas)) ? todas : v;
  }, [ids, a, v]);
  const valores = useMemo(() => new Map(ids.flatMap((id) => { const d = sinColor ? undefined : datoDe(a, id, vMapa); return d ? [[id, d.valor] as const] : []; })), [ids, a, vMapa, sinColor]);
  const deComunidad = nivel === 'comunidad' ? COMUNIDADES[zona.slice(1)].provincias : undefined;
  const limites = useMemo(() => cortes([...valores].filter(([id]) => !deComunidad || deComunidad.includes(id.slice(1))).map(([, x]) => x)), [valores, deComunidad]);
  const piezas = useMemo<Pieza[]>(() => ids.map((id) => {
    const valor = valores.get(id);
    const grupo = valor === undefined ? undefined : limites.length ? Math.round((grupoDe(valor, limites) * 5) / limites.length) : 2;
    return { id, forma: formas.get(id)!, grupo, ...(PEQUENAS[id.slice(1)] && nivel !== 'provincia' && !municipio && { centro: PEQUENAS[id.slice(1)] }), ...(deComunidad && !deComunidad.includes(id.slice(1)) && { apagada: true }) };
  }), [ids, formas, valores, limites, nivel, municipio, deComunidad]);
  const vecinas = useMemo<Pieza[] | undefined>(() => (municipio && prov.datos ? [...prov.datos.mapa.zonas].filter(([id]) => id !== municipio).map(([id, forma]) => ({ id, forma })) : undefined), [municipio, prov.datos]);
  const bordes = useMemo(() => {
    if (nivel === 'pais') return RECUADRO;
    if (!municipio) return undefined;
    if (!calles.datos) return prov.datos?.mapa.zonas.get(municipio)?.flat();
    const suyas = [...calles.datos.mapa.zonas.keys()].filter((id) => id.startsWith(municipio));
    if (detalle !== 'distritos') return calles.datos.mapa.contorno(suyas);
    return ids.flatMap((d) => calles.datos!.mapa.contorno(suyas.filter((s) => s.startsWith(d))));
  }, [nivel, municipio, detalle, ids, calles.datos, prov.datos]);

  const marco = municipio ?? zona;
  const cajaZona = useMemo<Caja | undefined>(() => {
    if (nivel === 'pais') return [[35.1, -12.9], [43.95, 4.5]];
    if (nivel === 'comunidad') return cajaDe([...formas].filter(([id]) => COMUNIDADES[zona.slice(1)].provincias.includes(id.slice(1))).flatMap(([, f]) => f.flat()));
    if (nivel === 'provincia') return prov.datos && cajaDe([...prov.datos.mapa.zonas.values()].flatMap((f) => f.flat()));
    if (detalle === 'barrios' && barrios.datos) return cajaUrbana([...formas.values()]);
    if (!calles.datos) return undefined;
    return cajaUrbana([...calles.datos.mapa.zonas].filter(([id]) => id.startsWith(municipio!)).map(([, f]) => f));
  // El encuadre depende del municipio, no de lo que se elija dentro
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marco, prov.datos, !calles.datos, !barrios.datos]);
  const caja = foco?.de === marco ? foco.caja : cajaZona;

  // Al llegar con un enlace a un barrio o a unas calles, el mapa va directo allí
  const llegada = useRef(zona);
  useEffect(() => {
    const forma = formas.get(zona);
    if (llegada.current === zona && forma && municipio && zona !== municipio) { setFoco({ de: municipio, caja: cajaDe(forma.flat()) }); llegada.current = ''; }
  }, [zona, municipio, formas]);

  // ── Movimientos ──
  const elegir = useCallback((id: string) => { setAviso(undefined); ir(id); }, []);
  const alDetalle = useCallback((id: string) => {
    elegir(id);
    // En el móvil la ficha queda debajo del mapa: en la lista, hay que volver arriba para verla
    arriba.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [elegir]);
  const olvidar = () => { setCalle(undefined); setSitio(undefined); };
  const buscarZona = (id: string) => {
    olvidar();
    setFoco(undefined);
    llegada.current = id;
    setVez((n) => n + 1);
    elegir(id);
  };
  const seccionEn = async (punto: Punto, codigo: string) => {
    const { mapa } = await cargarCalles(codigo.slice(0, 2));
    return crearLocalizador([...mapa.zonas].filter(([id]) => id.startsWith(codigo)))(punto);
  };
  const irAlPortal = async (l: Lugar, punto: Punto) => {
    const s = await seccionEn(punto, l.municipio);
    olvidar();
    if (s) {
      setPreferido('calles');
      setSitio({ zona: s, nombre: l.nombre, punto, refCatastral: l.refCatastral, lugar: { ...l, punto } });
      setFoco({ de: l.municipio, caja: [[punto[0] - 0.0035, punto[1] - 0.0045], [punto[0] + 0.0035, punto[1] + 0.0045]] });
    }
    llegada.current = '';
    setVez((n) => n + 1);
    elegir(s ?? l.municipio);
  };
  const buscarLugar = async (l: Lugar) => {
    setAviso('Buscando la calle…');
    try {
      if (l.tipo === 'portal' && l.punto) { await irAlPortal(l, l.punto); return; }
      const [lineas, c] = await Promise.all([trazadoDe(l), cargarCalles(l.municipio.slice(0, 2))]);
      const tramos = zonasDeCalle(lineas, crearLocalizador([...c.mapa.zonas].filter(([id]) => id.startsWith(l.municipio))));
      setCalle({ lugar: l, lineas, tramos });
      setSitio(undefined);
      setPreferido('calles');
      setFoco({ de: l.municipio, caja: cajaDe(lineas) });
      llegada.current = '';
      setVez((n) => n + 1);
      elegir(l.municipio);
      // Un portal de la propia calle, para abrir el Catastro en el sitio justo
      const larga = [...lineas].sort((x, y) => y.length - x.length)[0];
      const nombre = l.nombre.split(' ').slice(1).join(' ').toLowerCase();
      for (const p of [mitadDe(lineas), larga[Math.floor(larga.length / 4)], larga[Math.floor((larga.length * 3) / 4)], larga[0]]) {
        const portal = await portalEn(p).catch(() => undefined);
        if (portal?.refCatastral) setSitio({ zona: l.municipio, nombre: portal.nombre, refCatastral: portal.refCatastral });
        if (portal?.nombre.toLowerCase().includes(nombre)) return;
      }
    } catch { setAviso('No se ha podido abrir esa calle. Prueba dentro de un momento.'); }
  };
  const ubicar = () => {
    setAviso('Buscando dónde estás…');
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const punto: Punto = [coords.latitude, coords.longitude];
      const portal = await portalEn(punto).catch(() => undefined);
      if (portal) await irAlPortal(portal, punto); else setAviso('No encontramos ninguna calle española cerca de ti.');
    }, () => setAviso('El dispositivo no ha dado permiso para saber dónde estás. Puedes escribir tu calle.'), { timeout: 15_000, maximumAge: 60_000 });
  };

  // Al elegir una zona pequeña, se le pone el nombre de una calle de dentro
  const formaElegida = nivel === 'seccion' || nivel === 'barrio' || nivel === 'distrito' ? formas.get(zona) : undefined;
  useEffect(() => {
    if (!formaElegida || sitio?.zona === zona) return undefined;
    const corte = new AbortController();
    portalEn(puntoInterior(formaElegida), corte.signal).then((l) => { if (l && l.municipio === municipio) setSitio({ zona, nombre: l.nombre, refCatastral: l.refCatastral }); }, () => { /* sin nombre de calle, pero con precios */ });
    return () => corte.abort();
  }, [formaElegida, zona, municipio, sitio?.zona]);

  const enCalle = calle?.lugar.municipio === municipio ? calle : undefined;
  const rCalle = enCalle && zona === municipio ? resumenCalle(a, enCalle.tramos, { ...v, operacion: 'alquiler', medida: 'm2', contrato: 'nuevo' }) : undefined;
  const detalles = municipio && v.operacion === 'alquiler' ? ([
    { valor: 'calles', texto: 'Unas calles' }, ...(hayBarrios ? [{ valor: 'barrios', texto: 'Barrios' }] : []), ...(new Set(ids.map((i) => i.slice(0, 7))).size > 1 || detalle !== 'calles' ? [{ valor: 'distritos', texto: 'Distritos' }] : []),
  ] as { valor: Detalle; texto: string }[]) : [];
  const nuevo = v.operacion === 'alquiler' && v.contrato === 'nuevo';
  const rotulo = (id: string) => {
    const d = datoDe(a, id, vMapa);
    return { nombre: nombreClaro(id, buscador), dato: d ? `${conUnidad(d.valor, v)}${esEstimacion(d) ? ' (estimado)' : ''}` : sinColor && id.length > 5 ? 'Toca para ver su precio' : nuevo ? 'Sin datos' : 'Sin precio oficial' };
  };
  const mediaCalle = enCalle && zona === municipio && v.operacion === 'alquiler' ? resumenCalle(a, enCalle.tramos, v)?.media : undefined;
  const propio = datoDe(a, zona, v)?.valor;
  const enMapa = enCalle && zona === municipio ? (mediaCalle ? conUnidad(mediaCalle, v) : 'Ver detalles') : propio !== undefined ? conUnidad(propio, v) : cargando ? 'Cargando…' : 'Ver el dato más cercano';
  // «Sevilla (provincia) › Sevilla», para no repetir el mismo nombre
  const enMiga = (z: string) => (municipio && nombreDe(z, buscador) === buscador.municipios[municipio] ? nombreClaro(z, buscador) : nombreDe(z, buscador));
  const titulos: Partial<Record<string, string>> = {
    pais: 'Todas las provincias', comunidad: `Provincias de ${nombreDe(zona, buscador)}`, provincia: `Municipios de ${nombreDe(zona, buscador)}`,
  };
  const listado = deComunidad ? ids.filter((id) => deComunidad.includes(id.slice(1))) : ids;

  return (
    <>
      <div ref={arriba} className="panel no-imprimir flex scroll-mt-4 flex-col gap-4 p-4 sm:p-5">
        <Buscador nombres={buscador} municipio={municipio ? { codigo: municipio, nombre: buscador.municipios[municipio] } : undefined} alElegirZona={buscarZona} alElegirCalle={(l) => void buscarLugar(l)} alUbicar={ubicar} />
        {aviso && <p role="status" className="text-[0.98rem]">{aviso}</p>}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 min-[22.5rem]:grid-cols-[auto_auto] lg:grid-cols-[1fr_2.4fr_1fr]">
          <Opciones<Operacion> oculta etiqueta="Comprar o alquilar" valor={v.operacion} opciones={[{ valor: 'compra', texto: 'Comprar' }, { valor: 'alquiler', texto: 'Alquilar' }]} onCambio={(operacion) => cambiar({ operacion })} />
          <div className="order-last min-[22.5rem]:col-span-2 lg:order-none lg:col-span-1">
            {v.operacion === 'compra'
              ? <Opciones<TipoCompra> oculta etiqueta="Tipo de vivienda" valor={v.compra} opciones={[{ valor: 'total', texto: 'Todas' }, { valor: 'nueva', texto: 'Obra nueva' }, { valor: 'usada', texto: 'Segunda mano' }, { valor: 'protegida', texto: 'Protegida' }]} onCambio={(compra) => cambiar({ compra })} />
              : <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
                <Opciones<Contrato> oculta etiqueta="Contrato nuevo o ya firmado" valor={v.contrato ?? 'nuevo'} opciones={[{ valor: 'nuevo', texto: 'Si alquilas hoy' }, { valor: 'vigente', texto: 'Ya alquilados' }]} onCambio={(contrato) => cambiar({ contrato })} />
                <Opciones<TipoAlquiler> oculta etiqueta="Tipo de vivienda" valor={v.alquiler} opciones={[{ valor: 'piso', texto: 'Pisos' }, { valor: 'casa', texto: 'Casas' }]} onCambio={(alquiler) => cambiar({ alquiler })} />
              </div>}
          </div>
          <Opciones oculta etiqueta="Precio por metro o entero" valor={v.medida} opciones={[{ valor: 'm2', texto: 'Por m²' }, { valor: 'precio', texto: v.operacion === 'compra' ? 'Total' : 'Al mes' }]} onCambio={(medida) => cambiar({ medida })} />
        </div>
        <div role="status" className="text-[0.98rem] empty:hidden [&>p+p]:mt-1.5">
          {cambioSolo && <p>{cambioSolo}</p>}
          {vMapa !== v && !sinColor && <p>El precio de {v.compra === 'nueva' ? 'la obra nueva' : v.compra === 'usada' ? 'la segunda mano' : 'la vivienda protegida'} no se publica por {nivel === 'provincia' ? 'municipios' : 'barrios'}: el mapa y la lista enseñan el de todas las viviendas.</p>}
        </div>
      </div>

      <nav aria-label="Zona" className="mt-5">
        <ol className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
          {[...zonas].reverse().filter((z) => nivelDe(z) !== 'distrito' || z === zona).map((z) => (
            <li key={z} className="flex items-center gap-1">
              {z !== 'ES' && <ChevronRight aria-hidden className="size-4 text-tinta-2" />}
              {z === zona && !enCalle ? <span aria-current="page" className="py-1.5 font-semibold">{enMiga(z)}</span>
                : <button type="button" className="enlace min-h-9" onClick={() => buscarZona(z)}>{enMiga(z)}</button>}
            </li>
          ))}
          {enCalle && zona === municipio && <li className="flex items-center gap-1"><ChevronRight aria-hidden className="size-4 text-tinta-2" /><span aria-current="page" className="py-1.5 font-semibold">{enCalle.lugar.nombre}</span></li>}
        </ol>
      </nav>

      {fallo && <div className="mt-3"><Nota tipo="aviso">No se han podido cargar los datos de esta zona. <button type="button" className="enlace" onClick={fallo.reintentar}>Volver a intentarlo</button></Nota></div>}

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div>
          <Mapa piezas={piezas} vecinas={vecinas} bordes={bordes} seleccion={zona} calle={enCalle?.lineas} punto={sitio?.zona === zona ? sitio.punto : undefined} caja={caja} vez={vez} conCalles={!!provincia || zona === 'C05'} bajo={!provincia}
            rotulo={rotulo} alElegir={elegir} descripcion={`Mapa de ${nombreDe(marco, buscador)}. Las mismas zonas están en la tabla de más abajo.`}>
            {municipio && <button type="button" className="boton boton-mini absolute right-3 top-3 z-[1]" onClick={() => { buscarZona(calle || zona !== municipio || foco ? municipio : `P${provincia}`); }}><Maximize2 aria-hidden className="size-4" />{calle || zona !== municipio || foco ? `Volver a ${buscador.municipios[municipio!]}` : 'Toda la provincia'}</button>}
            {/* En el móvil la ficha queda debajo: el precio de lo que se toca sale también sobre el mapa */}
            {provincia && <button type="button" className="no-imprimir absolute bottom-7 left-3 z-[1] max-w-[calc(100%-1.5rem)] rounded-xl border border-linea bg-papel px-3.5 py-2 text-left shadow-md lg:hidden" onClick={() => ficha.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              <span className="block truncate text-[0.95rem] leading-tight">{enCalle && zona === municipio ? enCalle.lugar.nombre : nombreClaro(zona, buscador)}</span>
              <span className="mt-0.5 flex items-center gap-1.5 font-semibold leading-tight">{enMapa}<ArrowDown aria-hidden className="size-4 shrink-0 text-tinta-2" /></span>
            </button>}
          </Mapa>
          <Leyenda limites={limites} hay={valores.size > 0} faltan={piezas.some((p) => p.grupo === undefined && !p.apagada)} v={vMapa} />
          {detalles.length > 1 && <div className="no-imprimir mt-4 max-w-md"><Opciones<Detalle> etiqueta="Ver el mapa por" valor={detalle} opciones={detalles} onCambio={(d) => { setPreferido(d); if (zona !== municipio) ir(municipio!); }} /></div>}
          {sinColor && <p className="mt-3 max-w-[60ch] text-[0.98rem] text-tinta-2">Aquí el precio de compra no se publica por barrios. {conCatastro(provincia!) && 'Toca una zona del mapa para abrir el de sus calles en el Catastro. '}<button type="button" className="enlace" onClick={() => cambiar({ operacion: 'alquiler' })}>Ver el alquiler por zonas</button></p>}
        </div>
        <div ref={ficha} className="panel scroll-mt-4 p-4 sm:p-6" aria-live="polite">
          {enCalle && zona === municipio
            ? <FichaCalle a={a} calle={enCalle} v={v} sitio={sitio} cargando={cargando} alElegir={elegir} />
            : <FichaZona a={a} zona={zona} zonas={zonas} v={v} cargando={cargando} sitio={sitio?.zona === zona ? { ...sitio, refCatastral: conCatastro(provincia!) ? sitio.refCatastral : undefined } : undefined}
              volver={enCalle ? { texto: `Volver a ${enCalle.lugar.nombre}`, alPulsar: () => ir(municipio!) } : undefined} />}
        </div>
      </div>

      {v.operacion === 'alquiler' && <div className="mt-6"><Nota>{nuevo ? 'Es el precio de un contrato nuevo, publicado o estimado. En los anuncios suelen pedir más.' : <>Son todos los alquileres en vigor en {base.alquileres.anios.at(-1)}, también los de hace años, según las declaraciones de la renta. Un contrato nuevo cuesta más: lo tienes en <button type="button" className="enlace" onClick={() => cambiar({ contrato: 'nuevo' })}>Si alquilas hoy</button>.</>}</Nota></div>}

      {!cargando && <Vivienda a={a} zonas={zonas} provincia={provincia} compra={v.compra} alquiler={v.alquiler} porMetroCalle={rCalle?.media} />}
      {!cargando && !(enCalle && zona === municipio) && <Evolucion a={a} zonas={zonas} v={v} />}
      {!sinColor && <ListaZonas key={`${marco}${detalle}`} a={a} ids={listado} v={vMapa} seleccion={zona} alElegir={alDetalle} titulo={titulos[nivel] ?? `${{ calles: 'Zonas', barrios: 'Barrios', distritos: 'Distritos' }[detalle]} de ${nombreDe(municipio ?? zona, buscador)}`} />}
      {!cargando && <Edificios municipio={municipio} nombre={municipio ? buscador.municipios[municipio] : ''} provincia={provincia ?? (deComunidad?.[0])} />}
      <Fuentes base={base} />
    </>
  );
}

function Leyenda({ limites, hay, faltan, v }: { limites: number[]; hay: boolean; faltan: boolean; v: Vista }) {
  if (!hay) return null;
  const n = limites.length + 1;
  return (
    <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2 text-[0.88rem] text-tinta-2">
      {limites.length > 0 && (
        <div className="min-w-0 flex-1 basis-72" role="img" aria-label={`Colores del mapa, de más barato a más caro. Límites: ${limites.map((l) => importe(l, v)).join(', ')} ${unidad(v)}.`}>
          <p className="mb-1.5 leading-none">Euros {unidad(v)}</p>
          <div className="flex gap-0.5">{Array.from({ length: n }, (_, i) => <span key={i} className="h-3 flex-1 first:rounded-l-full last:rounded-r-full" style={{ background: `var(--mapa-${Math.round((i * 5) / limites.length) + 1})` }} />)}</div>
          <EtiquetasEscala etiquetas={limites.map((l, i) => ({ en: ((i + 1) / n) * 100, texto: importe(l, v).replace(/\s€$/, '') }))} />
        </div>
      )}
      {faltan && <span className="flex items-center gap-2 pb-1 leading-3"><span aria-hidden className="size-3 rounded-[3px] border border-linea-fuerte bg-(--mapa-nada)" />{v.operacion === 'alquiler' && v.contrato === 'nuevo' ? 'Sin datos' : 'Sin precio oficial'}</span>}
    </div>
  );
}

function Fuentes({ base }: { base: Base }) {
  const { fechas, actualizado } = base.resumen;
  return (
    <section className="mt-12" id="fuentes">
      <h2>De dónde salen los precios</h2>
      <p className="mt-2 max-w-[68ch] text-tinta-2">Todos salen de organismos oficiales; cuando algo es una estimación nuestra, lo decimos. La web mira cada día si hay datos nuevos; los de compra cambiaron por última vez el {fechaLarga(actualizado)}.</p>
      <div className="panel mt-4 divide-y divide-linea px-5">
        <div className="py-4"><Desplegable titulo="Compra: provincias y ciudades" resumen={`Ministerio de Vivienda y Agenda Urbana · ${fechaDato(fechas.m2)}`}>
          <div className="prosa">
            <p>El precio por metro es el <strong>valor de tasación</strong>, de la vivienda libre y de la <Termino id="vivienda-protegida">protegida</Termino>. Sale para todas las provincias y para los municipios de más de 25.000 habitantes. «Obra nueva» son las viviendas de hasta 5 años.</p>
            <p>El precio de la vivienda entera y el número de ventas salen de las compras ante notario, hasta el {fechaDato(fechas.ventas)}. Las ventas se publican para todos los municipios.</p>
            <p><EnlaceExterno href="https://www.mivau.gob.es/el-ministerio/observatorios-y-estadisticas/estadisticas/valor-tasado-vivienda">Valor tasado</EnlaceExterno> · <EnlaceExterno href="https://boletinestadistico.transportes.gob.es/2?nivel=2&orden=34000000">Ventas</EnlaceExterno></p>
          </div>
        </Desplegable></div>
        <div className="py-4"><Desplegable titulo="Compra: barrios de 17 ciudades" resumen={`INE, Indicadores Urbanos · ${fechas.ine}`}>
          <div className="prosa">
            <p>Precio que pone en las <strong>escrituras</strong>, por barrios de las ciudades grandes y para los municipios de más de 20.000 habitantes. Cuenta los metros útiles y solo vivienda libre, así que no coincide con la tasación.</p>
            <p><EnlaceExterno href="https://www.ine.es/dyngs/Prensa/UA2026.htm">Indicadores Urbanos del INE</EnlaceExterno></p>
          </div>
        </Desplegable></div>
        <div className="py-4"><Desplegable titulo="Alquiler: si alquilas hoy" resumen={`Comunidades autónomas e INE · ${base.nuevos.anio}`}>
          <div className="prosa">
            <p>De seis comunidades hay datos de lo que se paga en los <strong>contratos nuevos</strong>, casi siempre a partir de las fianzas. Allí, el alquiler al mes es ese:</p>
            <ul>{(Object.keys(PUBLICAN) as (keyof typeof PUBLICAN)[]).map((f) => <li key={f}><EnlaceExterno href={PUBLICAN[f].url}>{PUBLICAN[f].donde}</EnlaceExterno>: contratos firmados {cuando(base.nuevos.fuentes[f].periodo)}.</li>)}</ul>
            <p>En el resto lo <strong>estimamos</strong>. Partimos del cuarto más caro de los alquileres en vigor en {base.nuevos.base}, que se parece a lo que pagaban los contratos nuevos de ese año, y le sumamos lo que suben los contratos nuevos de cada provincia según el INE. La subida de los años que el INE aún no ha publicado la suponemos igual a la última.</p>
            <p>Hemos ajustado la cuenta con {cuantos(base.nuevos.comprobados)} municipios donde se publican los dos datos: allí, el fallo habitual es del {base.nuevos.fallo} %. Por barrios, calles y por metro siempre es una estimación, y para las casas suponemos la misma diferencia que en los pisos.</p>
            <p><EnlaceExterno href="https://www.ine.es/dyngs/Prensa/es/IPVA2024.htm">Índice de alquiler del INE</EnlaceExterno></p>
          </div>
        </Desplegable></div>
        <div className="py-4"><Desplegable titulo="Alquiler: ya alquilados, hasta unas pocas calles" resumen={`SERPAVI, Ministerio de Vivienda y Agenda Urbana · ${base.alquileres.anios.at(-1)}`}>
          <div className="prosa">
            <p>Todos los alquileres de vivienda habitual que los dueños declaran a Hacienda, también los firmados hace años: por eso salen más bajos que un contrato nuevo. La zona más pequeña es la <Termino id="seccion-censal">sección censal</Termino>: unas pocas calles. Donde hay muy pocos alquileres no se publica nada, para proteger a quien vive allí.</p>
            <p>Al buscar una calle, miramos por qué zonas pasa y hacemos la media según los metros de cada tramo.</p>
            <p><EnlaceExterno href="https://www.mivau.gob.es/vivienda/alquila-bien-es-tu-derecho/serpavi">Sistema de precios del alquiler (SERPAVI)</EnlaceExterno></p>
          </div>
        </Desplegable></div>
        <div className="py-4"><Desplegable titulo="Compra: calle a calle" resumen="Se consulta en su web, no se puede copiar">
          <div className="prosa">
            <p>Ninguna fuente oficial deja reutilizar el precio de compra de cada calle. Estas dos lo enseñan en sus propias páginas:</p>
            <ul>
              <li><EnlaceExterno href="https://www.sedecatastro.gob.es/Accesos/SECAccvr.aspx?EJERCICIO=2027">Catastro</EnlaceExterno>: precio por m² de cada grupo de calles. Al elegir una zona o una calle, te lo abrimos en el sitio exacto.</li>
              <li><EnlaceExterno href="https://www.penotariado.com/inmobiliario/home">Notariado</EnlaceExterno>: precio de las compras por código postal.</li>
            </ul>
          </div>
        </Desplegable></div>
        <div className="py-4"><Desplegable titulo="Edificios, gastos y certificados" resumen="Catastro, INE, Agencia Tributaria y Comunidad de Madrid">
          <div className="prosa">
            <p>En <a className="enlace" href="#/piso">Este piso</a>, el año, los metros y la planta se piden en el momento a la <strong>Dirección General del Catastro</strong>. No cubre el País Vasco ni Navarra.</p>
            <p>La letra del certificado energético sale del registro de la <strong>Comunidad de Madrid</strong>, con más de 800.000 viviendas; la web lo revisa cada día. El ascensor, el garaje y la edad de los edificios son del <strong>INE</strong> (2021), para ciudades de más de 50.000 habitantes y capitales.</p>
            <p>La comunidad y los tributos son la media de las viviendas alquiladas que declaran sus dueños a la <strong>Agencia Tributaria</strong>, según la comunidad donde viven. No incluye el País Vasco ni Navarra.</p>
            <p><EnlaceExterno href="https://www.sedecatastro.gob.es/">Catastro</EnlaceExterno> · <EnlaceExterno href="https://datos.comunidad.madrid/dataset/registro_certificados_eficiencia_energetica">Certificados de Madrid</EnlaceExterno> · <EnlaceExterno href="https://www.ine.es/jaxi/Tabla.htm?tpx=56929">Ascensor y garaje</EnlaceExterno> · <EnlaceExterno href={FUENTE_GASTOS}>Gastos</EnlaceExterno></p>
          </div>
        </Desplegable></div>
        <div className="py-4"><Desplegable titulo="Mapa y callejero" resumen="Instituto Geográfico Nacional e INE">
          <div className="prosa">
            <p>Las calles del fondo y el buscador son del Instituto Geográfico Nacional (CartoCiudad, CC BY 4.0, scne.es). Los límites de municipios, barrios y secciones son del INE. El Instituto recibe la calle que buscas y la zona del mapa que miras o tocas, nada más.</p>
          </div>
        </Desplegable></div>
      </div>
      <p className="mt-4 text-[0.95rem] text-tinta-2">Hay {Object.keys(PROVINCIAS).length} provincias y ciudades autónomas, {cuantos(Object.keys(base.buscador.municipios).length)} municipios y {Object.keys(base.buscador.barrios).length} barrios.</p>
    </section>
  );
}
