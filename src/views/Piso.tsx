// «Este piso»: la ficha de una vivienda concreta que alguien está mirando
import { BookmarkPlus, Check, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Comparacion } from '../components/piso/Comparacion.tsx';
import { Direccion } from '../components/piso/Direccion.tsx';
import { Comunidad, ElEdificio, Gastos, PrecioZona, QuePedir } from '../components/piso/Resultado.tsx';
import { useCarga } from '../components/mercado/comun.ts';
import { Pestanas } from '../components/mercado/Pestanas.tsx';
import { Cabecera, Campo, CampoTexto, Casilla, Desplegable, Nota, Opciones, Selector, Termino } from '../components/ui.tsx';
import { cargarBase, cargarEnergia, cargarProvincia, type Base } from '../datos/vivienda.ts';
import { useEstado } from '../estado.tsx';
import { hipotecaNueva } from '../lib/caso.ts';
import { LETRAS, letraDe } from '../lib/energia.ts';
import { COMUNIDADES } from '../lib/impuestos.ts';
import { cuentas, MAX_PISOS, mediaZona, pisoNuevo, PLANTAS, revisarPiso, type Media, type Piso as DatosPiso, type SiNo } from '../lib/piso.ts';
import { cadena, nombreClaro, nombreDe, provinciaDe, type Almacen } from '../lib/vivienda.ts';

function leer(clave: string): unknown {
  try { return JSON.parse(localStorage.getItem(`hipotecas:${clave}`) ?? 'null'); } catch { return null; }
}
function escribir(clave: string, valor: unknown) {
  try { localStorage.setItem(`hipotecas:${clave}`, JSON.stringify(valor)); } catch { /* sin espacio o en modo privado */ }
}

export function Piso() {
  const { datos: base, error, reintentar } = useCarga('base', cargarBase);
  return (
    <>
      <Cabecera titulo="Este piso">Mira si una vivienda es cara para su zona y cuánto pagarías cada mes con todo.</Cabecera>
      <Pestanas actual="piso" />
      {base ? <Ficha base={base} /> : error
        ? <Nota tipo="aviso">No se han podido cargar los precios. Comprueba la conexión. <button type="button" className="enlace" onClick={reintentar}>Volver a intentarlo</button></Nota>
        : <p role="status" className="text-tinta-2">Cargando…</p>}
    </>
  );
}

function Ficha({ base }: { base: Base }) {
  const { caso, cambiar: cambiarCaso } = useEstado();
  const { buscador } = base;
  const [p, setP] = useState<DatosPiso>(() => { const x = leer('piso'); return x ? revisarPiso(x) : pisoNuevo(caso.comunidad); });
  const [pisos, setPisos] = useState<DatosPiso[]>(() => { const x = leer('pisos'); return Array.isArray(x) ? x.slice(0, MAX_PISOS).map(revisarPiso) : []; });
  useEffect(() => escribir('piso', p), [p]);
  useEffect(() => escribir('pisos', pisos), [pisos]);
  const cambiar = (c: Partial<DatosPiso>) => setP((x) => ({ ...x, ...c }));

  // ── Precio de la zona ──
  const zona = p.barrio ?? p.municipio;
  const provincia = zona && provinciaDe(zona, buscador);
  const prov = useCarga(provincia, () => cargarProvincia(provincia!));
  const media = useMemo<Media | undefined>(() => {
    if (!zona || !prov.datos) return undefined;
    const a: Almacen = { resumen: base.resumen, espana: base.espana, alquileres: base.alquileres, buscador, compra: prov.datos.compra };
    const m = mediaZona(a, cadena(zona, buscador), p.obraNueva);
    return m && { ...m, nombre: nombreClaro(m.zona, buscador) };
  }, [zona, prov.datos, base, buscador, p.obraNueva]);

  // ── Certificado, si está en el registro de Madrid ──
  const conRegistro = p.ref && p.municipio?.startsWith('28') ? p.ref : undefined;
  const energia = useCarga(conRegistro, () => cargarEnergia(conRegistro!));
  const oficial = energia.datos?.propio ?? energia.datos?.edificio;
  const letra = oficial ? letraDe(oficial) : p.letra;

  const completo: DatosPiso = { ...p, ...(letra && { letra }), media };
  const guardado = pisos.find((x) => x.id === p.id);
  const igual = guardado && JSON.stringify(revisarPiso(JSON.parse(JSON.stringify(completo)))) === JSON.stringify(revisarPiso(JSON.parse(JSON.stringify(guardado))));
  const lleno = !guardado && pisos.length >= MAX_PISOS;
  const guardar = () => setPisos((l) => (l.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? completo : x)) : [...l, completo]));
  /** Piso en blanco con la misma hipoteca y en la misma zona */
  const otro = (de: DatosPiso): DatosPiso => ({ ...pisoNuevo(de.region), ltv: de.ltv, anios: de.anios, tin: de.tin, seguro: de.seguro });

  const municipio = p.municipio && nombreDe(p.municipio, buscador);
  const simular = () => {
    cambiarCaso({
      nombre: p.nombre.slice(0, 60) || 'Mi hipoteca', precio: p.precio, comunidad: p.region, obraNueva: p.obraNueva,
      hipoteca: { ...hipotecaNueva('fija', Math.max(1000, Math.round(cuentas(p).capital)), p.anios * 12), tin: p.tin },
    });
    location.hash = '#/simulador';
  };

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-6">
          <section className="panel space-y-5 p-5 sm:p-6" aria-label="Dónde está">
            <Direccion piso={p} nombres={buscador}
              alUbicar={(c) => setP((x) => ({ ...(pisos.some((g) => g.id === x.id) ? otro(x) : x), ...c }))} alRellenar={cambiar} />
          </section>
          <section className="panel space-y-5 p-5 sm:p-6" aria-label="Lo que dice el anuncio">
            <h2>Lo que dice el anuncio</h2>
            <Campo etiqueta="Precio" valor={p.precio} min={1000} max={20_000_000} unidad="€" deslizador={{ min: 50_000, max: 1_000_000, paso: 5000 }} onCambio={(precio) => cambiar({ precio })} />
            <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3">
              <Campo etiqueta="Metros construidos" valor={p.metros} min={10} max={5000} unidad="m²" onCambio={(metros) => cambiar({ metros })} />
              <Campo etiqueta="Reforma" valor={p.reforma} min={0} max={5_000_000} unidad="€" onCambio={(reforma) => cambiar({ reforma })} />
              <Campo etiqueta="Comunidad al mes" valor={p.comunidad} min={0} max={10_000} unidad="€" onCambio={(comunidad) => cambiar({ comunidad })} />
              <Campo etiqueta="IBI al año" valor={p.ibi} min={0} max={50_000} unidad="€" onCambio={(ibi) => cambiar({ ibi })} />
              <Selector etiqueta="Planta" valor={p.planta} opciones={PLANTAS.map((x) => ({ valor: x as string, texto: x || 'Sin indicar' }))} onCambio={(planta) => cambiar({ planta })} />
              <Selector etiqueta="Certificado" valor={letra ?? ''} opciones={[{ valor: '', texto: 'No lo sé' }, ...LETRAS.map((l) => ({ valor: l as string, texto: `Letra ${l}` }))].filter((o) => !oficial || o.valor === letra)} onCambio={(l) => cambiar({ letra: l || undefined })} />
            </div>
            <Opciones<SiNo> etiqueta="Ascensor" valor={p.ascensor} opciones={[{ valor: 'si', texto: 'Sí' }, { valor: 'no', texto: 'No' }, { valor: 'nose', texto: 'No lo sé' }]} onCambio={(ascensor) => cambiar({ ascensor })} />
            <Casilla etiqueta="El garaje va incluido" activa={p.garaje} onCambio={(garaje) => cambiar({ garaje })} />
            <Opciones etiqueta="Vivienda" valor={p.obraNueva ? 'nueva' : 'usada'} opciones={[{ valor: 'usada', texto: 'Usada' }, { valor: 'nueva', texto: 'Nueva' }]} onCambio={(v) => cambiar({ obraNueva: v === 'nueva' })} />
          </section>
          <section className="panel p-5 sm:p-6">
            <Desplegable titulo="Tu hipoteca y otros gastos" resumen={p.ltv ? `${p.ltv} % del precio, ${p.anios} años` : 'Pago al contado'}>
              <div className="space-y-5">
                <Campo etiqueta={<>El banco presta (<Termino id="ltv">LTV</Termino>)</>} valor={p.ltv} min={0} max={100} unidad="%" deslizador={{ min: 0, max: 100, paso: 5 }} onCambio={(ltv) => cambiar({ ltv })} />
                <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3">
                  <Campo etiqueta="Años" valor={p.anios} min={1} max={50} entero onCambio={(anios) => cambiar({ anios })} />
                  <Campo etiqueta="Interés fijo" valor={p.tin} min={0} max={15} unidad="%" onCambio={(tin) => cambiar({ tin })} />
                </div>
                <Campo etiqueta="Seguro del hogar al año" valor={p.seguro} min={0} max={20_000} unidad="€" onCambio={(seguro) => cambiar({ seguro })} />
                <Selector etiqueta="Comunidad autónoma" valor={p.region} opciones={COMUNIDADES.map((c) => ({ valor: c.id, texto: c.nombre }))} onCambio={(region) => cambiar({ region })} ayuda="Para calcular los impuestos." />
              </div>
            </Desplegable>
          </section>
        </div>

        <div className="space-y-6">
          {prov.error && <Nota tipo="aviso">No se ha podido cargar el precio de la zona. <button type="button" className="enlace" onClick={prov.reintentar}>Volver a intentarlo</button></Nota>}
          <PrecioZona p={p} media={media} municipio={municipio} fecha={base.resumen.fechas.m2} />
          <Gastos p={p} alSimular={simular} />
          <Comunidad p={p} />
          <ElEdificio p={completo} municipio={municipio} energia={energia.datos} />
          <section className="panel p-5 sm:p-6"><Desplegable titulo="Qué pedir antes de dar una señal" resumen="Cinco papeles que evitan sustos"><QuePedir /></Desplegable></section>
          <section className="panel no-imprimir space-y-4 p-5 sm:p-6" aria-label="Guardar">
            <CampoTexto etiqueta="Nombre, para reconocerlo" valor={p.nombre} max={80} onCambio={(nombre) => cambiar({ nombre })} />
            <div className="flex flex-wrap gap-2">
              <button type="button" className="boton boton-marca" onClick={guardar} disabled={!!igual || lleno}>{igual ? <Check aria-hidden className="size-5" /> : <BookmarkPlus aria-hidden className="size-5" />}{igual ? 'Guardado' : guardado ? 'Guardar cambios' : 'Guardar para comparar'}</button>
              <button type="button" className="boton" onClick={() => { setP(otro(p)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Plus aria-hidden className="size-5" />Otro piso</button>
            </div>
            {lleno && <p>Ya hay {MAX_PISOS} pisos guardados. Quita uno para guardar este.</p>}
            {!!pisos.length && <p role="status" className="text-tinta-2">{pisos.length === 1 ? 'Tienes un piso guardado' : `Tienes ${pisos.length} pisos guardados`}, más abajo.</p>}
          </section>
        </div>
      </div>
      <Comparacion pisos={pisos} actual={p.id} alAbrir={(x) => { setP(x); window.scrollTo({ top: 0, behavior: 'smooth' }); }} alQuitar={(id) => setPisos((l) => l.filter((x) => x.id !== id))} />
    </>
  );
}
