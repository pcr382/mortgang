// Mapa interactivo de «Mercado», con Leaflet. Las calles del fondo son del Instituto
// Geográfico Nacional; las zonas de colores salen de nuestros ficheros.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, type ReactNode } from 'react';
import { useOscuro } from '../tema.ts';
import type { Caja, Forma, Punto } from '../lib/mapa.ts';

export interface Pieza {
  id: string;
  forma: Forma;
  /** De 0 (barato) a 5 (caro); sin grupo, no hay dato */
  grupo?: number;
  /** Zona demasiado pequeña para verla: se dibuja como un círculo */
  centro?: Punto;
  /** Fuera de lo que se está mirando */
  apagada?: boolean;
}

const CALLES = 'https://www.ign.es/wmts/ign-base?layer=IGNBase-gris&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image%2Fjpeg&TileMatrix={z}&TileCol={x}&TileRow={y}';
const CREDITO = '© <a href="https://www.ign.es/" target="_blank" rel="noopener noreferrer">Instituto Geográfico Nacional</a>';
const tactil = matchMedia('(hover: none)').matches;

// Leaflet puede repintar un instante después de cerrar el mapa, cuando ya no hay lienzo
const lienzo = L.Canvas.prototype as unknown as { _ctx?: unknown; _redraw: () => void };
const repintar = lienzo._redraw;
lienzo._redraw = function (this: typeof lienzo) { if (this._ctx) repintar.call(this); };

/** El dibujo se hace en un lienzo, que no entiende var(--color): hay que leer el valor. */
const color = (nombre: string) => getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();

export function Mapa({ piezas, vecinas, bordes, seleccion, calle, punto, caja, vez, conCalles, bajo, rotulo, alElegir, descripcion, children }: {
  piezas: Pieza[];
  /** Municipios de alrededor: solo el borde, para poder saltar a ellos */
  vecinas?: Pieza[];
  bordes?: Punto[][];
  seleccion?: string;
  calle?: Punto[][];
  punto?: Punto;
  caja?: Caja;
  /** Al cambiar, vuelve a encuadrar aunque la caja sea la misma */
  vez?: number;
  conCalles: boolean;
  /** Menos alto en el móvil: España es apaisada */
  bajo?: boolean;
  /** Texto al pasar el ratón: nombre y dato */
  rotulo: (id: string) => { nombre: string; dato: string };
  alElegir: (id: string) => void;
  descripcion: string;
  children?: ReactNode;
}) {
  const caja0 = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map>(undefined);
  const capas = useRef<{ zonas: L.LayerGroup; encima: L.LayerGroup; calles: L.TileLayer; aviso: L.Tooltip }>(undefined);
  // Durante una animación, Leaflet no hace caso a otro encuadre: se guarda para cuando acabe
  const movimiento = useRef<{ animando: boolean; despues?: () => void; primero: boolean }>({ animando: false, primero: true });
  // Los avisos del mapa llegan más tarde: que usen siempre las funciones de ahora
  const actual = useRef({ rotulo, alElegir });
  actual.current = { rotulo, alElegir };
  const oscuro = useOscuro();

  useEffect(() => {
    const el = caja0.current!;
    const m = L.map(el, {
      preferCanvas: true, renderer: L.canvas({ padding: 0.4, tolerance: tactil ? 6 : 2 }), zoomControl: false, zoomSnap: 0.25, zoomDelta: 1,
      wheelPxPerZoomLevel: 90, scrollWheelZoom: false, minZoom: 4, maxZoom: 18, center: [40, -4], zoom: 5,
    });
    L.control.zoom({ zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(m);
    m.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">Leaflet</a>');
    // La rueda solo acerca después de tocar el mapa: así no atrapa a quien baja por la página
    m.on('mousedown', () => m.scrollWheelZoom.enable());
    const mov = movimiento.current = { animando: false, primero: true } as typeof movimiento.current;
    m.on('zoomanim', () => { mov.animando = true; });
    m.on('zoomend', () => { mov.animando = false; const f = mov.despues; mov.despues = undefined; f?.(); });
    el.addEventListener('mouseleave', () => m.scrollWheelZoom.disable());
    // El recuadro de «seleccionado» solo hace falta al moverse con el teclado
    el.addEventListener('pointerdown', () => { el.dataset.raton = ''; });
    el.addEventListener('keydown', () => { delete el.dataset.raton; });
    capas.current = {
      zonas: L.layerGroup().addTo(m), encima: L.layerGroup().addTo(m),
      calles: L.tileLayer(CALLES, { maxZoom: 18, minZoom: 5, attribution: CREDITO, className: 'mapa-calles' }),
      aviso: L.tooltip({ direction: 'top', offset: [0, -8], opacity: 1, className: 'mapa-rotulo' }),
    };
    mapa.current = m;
    const ob = new ResizeObserver(() => m.invalidateSize());
    ob.observe(el);
    // En papel, del mismo ancho que en pantalla y repintado ya, sin esperar al siguiente fotograma
    const alImprimir = () => {
      el.parentElement!.style.setProperty('--ancho', `${el.offsetWidth}px`);
      (m.options.renderer as unknown as typeof lienzo)._redraw();
    };
    addEventListener('beforeprint', alImprimir);
    return () => { removeEventListener('beforeprint', alImprimir); ob.disconnect(); m.remove(); mapa.current = undefined; };
  }, []);

  useEffect(() => {
    const m = mapa.current!;
    const { calles } = capas.current!;
    if (conCalles) calles.addTo(m); else calles.remove();
    // En el mapa de España cabe todo: con el dedo se mueve la página, no el mapa
    if (tactil && !conCalles) m.dragging.disable(); else m.dragging.enable();
  }, [conCalles]);

  // Zonas de colores
  useEffect(() => {
    const m = mapa.current!;
    const { zonas, aviso } = capas.current!;
    zonas.clearLayers();
    const papel = color('--papel');
    const anadir = (p: Pieza, estilo: L.PathOptions) => {
      const capa = p.centro ? L.circleMarker(p.centro, { ...estilo, radius: 6 }) : L.polygon(p.forma, estilo);
      capa.on('click', () => { aviso.remove(); actual.current.alElegir(p.id); });
      if (!tactil) {
        capa.on('mousemove', (e: L.LeafletMouseEvent) => {
          const { nombre, dato } = actual.current.rotulo(p.id);
          const texto = document.createElement('div');
          texto.append(Object.assign(document.createElement('strong'), { textContent: nombre }), Object.assign(document.createElement('div'), { textContent: dato }));
          aviso.setLatLng(e.latlng).setContent(texto).addTo(m);
        });
        capa.on('mouseout', () => aviso.remove());
      }
      zonas.addLayer(capa);
      return capa;
    };
    for (const p of vecinas ?? []) anadir(p, { stroke: true, color: color('--linea-fuerte'), weight: 1, opacity: 0.7, fill: true, fillColor: color('--fondo'), fillOpacity: 0.45 });
    // Con muchas zonas pequeñas, el borde fino para que no se lo coma todo
    const grosor = piezas.length > 400 ? 0.4 : 0.9;
    for (const p of piezas) {
      anadir(p, {
        // Sin color, el borde es lo único que enseña que ahí hay una zona
        color: p.grupo === undefined && conCalles ? color('--linea-fuerte') : papel, weight: grosor, opacity: 0.9, lineJoin: 'round',
        fillColor: p.grupo === undefined ? color('--mapa-nada') : color(`--mapa-${p.grupo + 1}`),
        fillOpacity: (p.grupo === undefined ? 0.55 : conCalles ? 0.72 : 1) * (p.apagada ? 0.3 : 1),
      });
    }
    return () => { aviso.remove(); };
  }, [piezas, vecinas, conCalles, oscuro]);

  // Lo que va encima: borde de la zona elegida, calle y portal
  useEffect(() => {
    const { encima } = capas.current!;
    encima.clearLayers();
    const tinta = color('--tinta');
    const linea = (puntos: Punto[][], o: L.PolylineOptions) => encima.addLayer(L.polyline(puntos, { interactive: false, lineJoin: 'round', ...o }));
    if (bordes?.length) linea(bordes, { color: tinta, weight: 1.6, opacity: 0.8 });
    const elegida = seleccion && piezas.find((p) => p.id === seleccion);
    if (elegida) {
      if (elegida.centro) encima.addLayer(L.circleMarker(elegida.centro, { interactive: false, radius: 9, color: tinta, weight: 3, fill: false }));
      else linea(elegida.forma.flat().map((a) => [...a, a[0]]), { color: tinta, weight: 3 });
    }
    if (calle) { linea(calle, { color: color('--papel'), weight: 9, opacity: 0.9 }); linea(calle, { color: color('--interes'), weight: 5 }); }
    if (punto) encima.addLayer(L.circleMarker(punto, { interactive: false, radius: 8, color: color('--papel'), weight: 3, fillColor: color('--interes'), fillOpacity: 1 }));
  }, [piezas, bordes, seleccion, calle, punto, oscuro]);

  // Solo se mueve el mapa cuando cambia lo que hay que enseñar
  const encuadre = caja?.flat().join();
  useEffect(() => {
    if (!caja) return;
    const m = mapa.current!;
    const mov = movimiento.current;
    const encuadrar = () => {
      m.invalidateSize();
      m.fitBounds(caja, { padding: [14, 14], maxZoom: 17, animate: !mov.primero && !matchMedia('(prefers-reduced-motion: reduce)').matches });
      mov.primero = false;
    };
    if (mov.animando) mov.despues = encuadrar; else encuadrar();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encuadre, vez]);

  return (
    // El alto va en la caja de fuera: si cambiaran las clases del mapa, React borraría las que le pone Leaflet
    <div className={`caja-mapa relative sm:h-[28rem] lg:h-[33rem] ${bajo ? 'h-[16.5rem]' : 'h-[min(60svh,28rem)]'}`}>
      <div ref={caja0} role="region" aria-label={descripcion} className="mapa size-full overflow-hidden rounded-xl border border-linea" />
      {children}
    </div>
  );
}
