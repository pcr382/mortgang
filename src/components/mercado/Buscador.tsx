// Buscador de zonas: comunidades, provincias, municipios y barrios al momento, y calles y
// portales del callejero oficial en cuanto se deja de escribir.
import { Home, LocateFixed, MapPin, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { buscarZonas, prepararMunicipios, prepararZonas } from '../../lib/busqueda.ts';
import { buscarCalles, buscarCallesEn, llano, separarMunicipio, type Lugar, type Municipio } from '../../lib/callejero.ts';
import type { Buscador as Nombres } from '../../lib/vivienda.ts';

interface Opcion { id: string; nombre: string; detalle: string; lugar?: Lugar }

export function Buscador({ nombres, municipio: mirado, etiqueta = '¿Dónde?', ejemplo = 'Municipio, barrio o calle', conPortal, alElegirZona, alElegirCalle, alUbicar }: {
  nombres: Nombres;
  /** Municipio que se está mirando: sus calles salen primero */
  municipio?: Municipio;
  etiqueta?: string;
  ejemplo?: string;
  /** Hace falta el número: al elegir una calle, lo pide. Tampoco salen provincias ni comunidades. */
  conPortal?: boolean;
  alElegirZona: (id: string) => void;
  alElegirCalle: (l: Lugar) => void;
  alUbicar: () => void;
}) {
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(0);
  const [calles, setCalles] = useState<{ de: string; lista: Lugar[]; error?: boolean }>();
  const id = useId();
  const caja = useRef<HTMLInputElement>(null);
  // Calle elegida a la que le falta el número: sus portales van delante
  const [sinNumero, setSinNumero] = useState<Lugar>();
  const municipio = sinNumero ? { codigo: sinNumero.municipio, nombre: sinNumero.nombreMunicipio } : mirado;
  const zonas = useMemo(() => prepararZonas(nombres).filter((z) => !conPortal || !/^(ES$|[CP]\d\d$)/.test(z.id)), [nombres, conPortal]);
  const municipios = useMemo(() => prepararMunicipios(nombres), [nombres]);
  const q = llano(texto);

  const deZona = useMemo(() => buscarZonas(zonas, q), [q, zonas]);

  useEffect(() => {
    if (q.length < 4) return undefined;
    const corte = new AbortController();
    const espera = setTimeout(() => {
      const escrito = separarMunicipio(texto, municipios);
      (escrito ? buscarCallesEn(escrito.calle, escrito.municipio, corte.signal) : buscarCalles(texto.trim(), municipio, corte.signal)).then((lista) => setCalles({ de: q, lista: lista.slice(0, 8) }), () => { if (!corte.signal.aborted) setCalles({ de: q, lista: [], error: true }); });
    }, 350);
    return () => { clearTimeout(espera); corte.abort(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, municipio?.codigo]);

  const buscando = q.length >= 4 && calles?.de !== q;
  const deCalle: Opcion[] = q.length >= 4 && calles ? calles.lista.map((l) => ({ id: l.id, nombre: l.nombre, detalle: `${l.tipo === 'portal' ? 'Portal' : 'Calle'} · ${l.nombreMunicipio}${l.nombreMunicipio === l.provincia ? '' : `, ${l.provincia}`}`, lugar: l })) : [];
  const opciones: Opcion[] = [...deZona, ...deCalle];
  const elegida = Math.min(activa, opciones.length - 1);
  const elegir = (o: Opcion | undefined) => {
    if (!o) return;
    if (conPortal && o.lugar?.tipo === 'calle') {
      setSinNumero(o.lugar);
      setTexto(`${o.nombre} `);
      setActiva(0);
      caja.current?.focus();
      return;
    }
    setSinNumero(undefined);
    setAbierto(false);
    setTexto('');
    caja.current?.blur();
    if (o.lugar) alElegirCalle(o.lugar); else alElegirZona(o.id);
  };
  const visible = abierto && q.length >= 2;

  // Se cierra al tocar fuera o al pasar a otro control. Si solo se esconde el teclado («Listo» en el iPhone), los resultados se quedan.
  const marco = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!visible) return undefined;
    const fuera = (e: PointerEvent) => { if (!marco.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [visible]);

  return (
    <div className="relative flex items-end gap-2">
      <div ref={marco} className="min-w-0 flex-1" onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setAbierto(false); }}>
        <label htmlFor={id} className="mb-1.5 block font-semibold leading-tight">{etiqueta}</label>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-tinta-2" />
          <input ref={caja} id={id} className={`entrada text-ellipsis !pl-10 ${texto ? '!pr-11' : ''}`} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false} placeholder={ejemplo}
            role="combobox" aria-expanded={visible} aria-controls={`${id}-lista`} aria-autocomplete="list" aria-activedescendant={visible && opciones.length ? `${id}-${elegida}` : undefined}
            value={texto} onFocus={() => setAbierto(true)} onChange={(e) => { setTexto(e.target.value); setAbierto(true); setActiva(0); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAbierto(true); setActiva((elegida + (e.key === 'ArrowDown' ? 1 : -1) + opciones.length) % Math.max(1, opciones.length)); }
              else if (e.key === 'Enter') { e.preventDefault(); elegir(opciones[elegida]); }
              else if (e.key === 'Escape') { setAbierto(false); }
            }} />
          {texto && <button type="button" aria-label="Borrar lo escrito" className="absolute right-1 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-tinta-2 hover:bg-hundido" onClick={() => { setTexto(''); setSinNumero(undefined); caja.current?.focus(); }}><X aria-hidden className="size-4" /></button>}
        </div>
        {visible && (
          <div className="absolute inset-x-0 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-linea bg-papel shadow-xl">
            <ul id={`${id}-lista`} role="listbox" aria-label="Resultados" className="max-h-[min(24rem,55svh)] overflow-y-auto py-1">
              {opciones.map((o, i) => (
                <li key={o.id} id={`${id}-${i}`} role="option" aria-selected={i === elegida} onPointerMove={() => setActiva(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => elegir(o)}
                  className="flex min-h-12 cursor-pointer items-center gap-3 px-3.5 py-1.5 aria-selected:bg-hundido">
                  {o.lugar?.tipo === 'portal' ? <Home aria-hidden className="size-5 shrink-0 text-tinta-2" /> : <MapPin aria-hidden className="size-5 shrink-0 text-tinta-2" />}
                  <span className="min-w-0"><span className="block font-semibold leading-tight">{o.nombre}</span><span className="block text-[0.9rem] leading-tight text-tinta-2">{o.detalle}</span></span>
                </li>
              ))}
            </ul>
            <p role="status" className="px-3.5 text-[0.92rem] text-tinta-2 empty:hidden [&:not(:empty)]:pb-2.5 [&:not(:empty)]:pt-1">
              {sinNumero && !/\d/.test(texto.slice(sinNumero.nombre.length)) && q.startsWith(llano(sinNumero.nombre)) ? 'Ahora escribe el número del portal.' : buscando ? 'Buscando calles…' : calles?.error && q.length >= 4 ? 'El callejero no responde. Prueba dentro de un momento.' : opciones.length ? '' : q.length < 4 ? 'Sigue escribiendo para buscar también calles.' : 'No encontramos nada con ese nombre.'}
            </p>
          </div>
        )}
      </div>
      {'geolocation' in navigator && (
        <button type="button" className="boton min-h-[46px] shrink-0 !px-3" onClick={alUbicar} title="Usar mi ubicación"><LocateFixed aria-hidden className="size-5" /><span className="max-sm:sr-only">Mi ubicación</span></button>
      )}
    </div>
  );
}
