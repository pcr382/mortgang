// La dirección del piso: con ella se rellenan los metros, el año y, en Madrid, el certificado
import { MapPin, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cargarBarrios } from '../../datos/vivienda.ts';
import { conCatastro, portalEn, type Lugar } from '../../lib/callejero.ts';
import { ENTERA, pedirEdificio, type Inmueble } from '../../lib/catastro.ts';
import { crearLocalizador } from '../../lib/mapa.ts';
import { plantaDe, type Piso } from '../../lib/piso.ts';
import { municipioDe, nivelDe, nombreDe, type Buscador as Nombres } from '../../lib/vivienda.ts';
import { COMUNIDADES, comunidadDe } from '../../lib/zonas.ts';
import { Buscador } from '../mercado/Buscador.tsx';
import { Nota, Selector } from '../ui.tsx';
import { recogerLugar } from './entrada.ts';

type Ubicacion = Pick<Piso, 'nombre' | 'region'> & Partial<Pick<Piso, 'municipio' | 'barrio'>>;
/** Lo que se borra al cambiar de sitio */
const VACIO = { barrio: undefined, ref: undefined, situacion: undefined, anio: undefined, letra: undefined, media: undefined } as const;

const regionDe = (municipio: string) => COMUNIDADES[comunidadDe(municipio.slice(0, 2))]?.region;

export function Direccion({ piso, nombres, alUbicar, alRellenar }: {
  piso: Piso; nombres: Nombres;
  /** Otro sitio: si el piso ya estaba guardado, empieza uno nuevo */
  alUbicar: (c: Partial<Piso>) => void;
  alRellenar: (c: Partial<Piso>) => void;
}) {
  const [viviendas, setViviendas] = useState<Inmueble[]>();
  const [elegida, setElegida] = useState(-1);
  const [aviso, setAviso] = useState<{ texto: string; malo?: boolean }>();
  // Si se busca otra dirección antes de que llegue la anterior, la vieja no cuenta
  const turno = useRef(0);

  const situar = (u: Ubicacion) => { setViviendas(undefined); setElegida(-1); alUbicar({ ...VACIO, ...u }); };
  const rellenar = (v: Inmueble, i: number) => {
    setElegida(i);
    const entera = v.nombre === ENTERA;
    alRellenar({ ref: v.ref, situacion: v.nombre, metros: v.metros, anio: v.anio, planta: entera ? 'Casa' : plantaDe(v.planta), letra: undefined });
  };

  const elegirPortal = async (l: Lugar) => {
    const mio = ++turno.current;
    setAviso({ texto: 'Buscando el edificio en el Catastro…' });
    const provincia = l.municipio.slice(0, 2);
    situar({ nombre: l.nombre, municipio: l.municipio, region: regionDe(l.municipio) ?? piso.region });
    const hayBarrios = Object.values(nombres.barrios).some(([, m]) => m === l.municipio);
    if (hayBarrios && l.punto) {
      const punto = l.punto;
      void cargarBarrios(provincia).then((m) => {
        const barrio = crearLocalizador([...m.zonas].filter(([id]) => nombres.barrios[id]?.[1] === l.municipio))(punto);
        if (barrio && mio === turno.current) alRellenar({ barrio });
      }, () => { /* se compara con toda la ciudad */ });
    }
    if (!conCatastro(provincia)) { setAviso({ texto: 'El País Vasco y Navarra tienen su propio catastro y aquí no se puede consultar. Escribe los metros y el año a mano.' }); return; }
    try {
      const ref = l.refCatastral ?? (l.punto && (await portalEn(l.punto))?.refCatastral);
      if (mio !== turno.current) return;
      if (!ref) { setAviso({ texto: 'El callejero no dice qué edificio es. Escribe los metros y el año a mano.' }); return; }
      const e = await pedirEdificio(ref);
      if (mio !== turno.current) return;
      if (!e.viviendas.length) { setAviso({ texto: 'En ese número el Catastro no tiene viviendas. Revisa el portal o escribe los datos a mano.' }); return; }
      setAviso(undefined);
      setViviendas(e.viviendas);
      if (e.viviendas.length === 1) rellenar(e.viviendas[0], 0); else alRellenar({ anio: e.anio });
    } catch { if (mio === turno.current) setAviso({ texto: 'El Catastro no responde. Prueba dentro de un momento o escribe los datos a mano.', malo: true }); }
  };

  const elegirZona = (id: string) => {
    turno.current++;
    const municipio = municipioDe(id, nombres)!;
    setAviso(undefined);
    situar({ nombre: '', municipio, ...(nivelDe(id) === 'barrio' && { barrio: id }), region: regionDe(municipio) ?? piso.region });
  };
  const ubicar = () => {
    setAviso({ texto: 'Buscando dónde estás…' });
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const l = await portalEn([coords.latitude, coords.longitude]).catch(() => undefined);
      if (l) await elegirPortal({ punto: [coords.latitude, coords.longitude], ...l }); else setAviso({ texto: 'No encontramos ninguna calle española cerca de ti.' });
    }, () => setAviso({ texto: 'El dispositivo no ha dado permiso para saber dónde estás. Puedes escribir la dirección.' }), { timeout: 15_000, maximumAge: 60_000 });
  };

  // Dirección que viene del mapa de «Mercado»
  useEffect(() => { const l = recogerLugar(); if (l) void elegirPortal(l); /* solo al abrir */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lugar = piso.municipio && [piso.barrio && nombreDe(piso.barrio, nombres), nombreDe(piso.municipio, nombres)].filter(Boolean).join(', ');
  return (
    <div className="space-y-4">
      <Buscador nombres={nombres} municipio={piso.municipio ? { codigo: piso.municipio, nombre: nombreDe(piso.municipio, nombres) } : undefined} etiqueta="Dirección, con el número" ejemplo="Calle, número y ciudad" conPortal
        alElegirZona={elegirZona} alElegirCalle={(l) => void elegirPortal(l)} alUbicar={ubicar} />
      {lugar && (
        <div className="flex items-start gap-3 rounded-xl bg-hundido px-4 py-3">
          <MapPin aria-hidden className="mt-0.5 size-5 shrink-0 text-tinta-2" />
          <p className="min-w-0 flex-1 leading-snug">{piso.nombre && <strong className="block">{piso.nombre}</strong>}{lugar}{piso.situacion && !viviendas && <span className="block text-tinta-2">{piso.situacion}</span>}</p>
          <button type="button" aria-label="Quitar la dirección" title="Quitar la dirección" className="-mr-2 -mt-1 flex size-9 shrink-0 items-center justify-center rounded-full text-tinta-2 hover:bg-papel" onClick={() => { turno.current++; setAviso(undefined); situar({ nombre: '', municipio: undefined, region: piso.region }); }}><X aria-hidden className="size-4" /></button>
        </div>
      )}
      <div role="status" className="empty:hidden">{aviso && (aviso.malo ? <Nota tipo="aviso">{aviso.texto}</Nota> : <p className="leading-snug">{aviso.texto}</p>)}</div>
      {viviendas && viviendas.length > 1 && (
        <Selector<number> etiqueta="¿Cuál es?" valor={elegida} onCambio={(i) => { if (i >= 0) rellenar(viviendas[i], i); }}
          opciones={[{ valor: -1, texto: `Elige entre ${viviendas.length} viviendas` }, ...viviendas.map((v, i) => ({ valor: i, texto: `${v.nombre} · ${v.metros} m²` }))]} />
      )}
      {elegida >= 0 && viviendas?.[elegida] && <p className="text-[0.95rem] leading-snug text-tinta-2">Metros construidos según el Catastro{viviendas[elegida].nombre === ENTERA ? '' : viviendas[elegida].sinComunes ? ', sin las zonas comunes' : ', con su parte de portal y escalera'}. En el anuncio pueden poner otros.</p>}
    </div>
  );
}
