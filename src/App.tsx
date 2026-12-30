import { BookOpen, Calculator, FlaskConical, MapPinned, Scale } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from 'react';
import { BotonesTema, MenuLateral } from './components/Menu.tsx';
import { ProveedorGlosario } from './components/ui.tsx';
import { NOMBRE } from './config.ts';
import { ProveedorEstado } from './estado.tsx';
import { Aprender } from './views/Aprender.tsx';
import { Ayudas } from './views/Ayudas.tsx';
import { Capacidad } from './views/Capacidad.tsx';
import { Comparar } from './views/Comparar.tsx';
import { Comprobacion } from './views/Comprobacion.tsx';
import { Datos } from './views/Datos.tsx';
import { Estrategias } from './views/Estrategias.tsx';
import { Inicio } from './views/Inicio.tsx';
import { Legal } from './views/Legal.tsx';
import { Simulador } from './views/Simulador.tsx';
import { Soporte } from './views/Soporte.tsx';

// El mapa pesa más que todo lo demás junto: se carga solo al abrir «Mercado»
const Mercado = lazy(() => import('./views/Mercado.tsx').then((m) => ({ default: m.Mercado })));

const Piso = lazy(() => import('./views/Piso.tsx').then((m) => ({ default: m.Piso })));

const VISTAS: Record<string, { titulo: string; Vista: ComponentType<{ seccion?: string }> }> = {
  '': { titulo: '', Vista: Inicio },
  aprender: { titulo: 'Aprender', Vista: Aprender },
  simulador: { titulo: 'Simulador', Vista: Simulador },
  comparar: { titulo: 'Comparar', Vista: Comparar },
  estrategias: { titulo: 'Estrategias', Vista: Estrategias },
  capacidad: { titulo: '¿Cuánto puedo pagar?', Vista: Capacidad },
  ayudas: { titulo: 'Ayudas para comprar', Vista: Ayudas },
  mercado: { titulo: 'Mercado', Vista: Mercado },
  piso: { titulo: 'Este piso', Vista: Piso },
  datos: { titulo: 'Datos de hoy', Vista: Datos },
  comprobacion: { titulo: 'Cómo se calcula', Vista: Comprobacion },
  soporte: { titulo: 'Soporte', Vista: Soporte },
  legal: { titulo: 'Aviso legal y privacidad', Vista: Legal },
};

/** Lo principal: arriba en el ordenador y en la barra de abajo en el móvil */
const MENU = [
  { ruta: 'aprender', texto: 'Aprender', Icono: BookOpen },
  { ruta: 'simulador', texto: 'Simular', Icono: Calculator },
  { ruta: 'comparar', texto: 'Comparar', Icono: Scale },
  { ruta: 'estrategias', texto: 'Estrategias', Icono: FlaskConical },
  { ruta: 'mercado', texto: 'Mercado', Icono: MapPinned },
] as const;
/** En el móvil, estas van en el menú de arriba a la derecha */
const SOLO_ORDENADOR = [{ ruta: 'ayudas', texto: 'Ayudas' }, { ruta: 'datos', texto: 'Datos' }, { ruta: 'soporte', texto: 'Soporte' }] as const;

function leerRuta() {
  const [vista = '', seccion] = location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
  return { vista: vista in VISTAS ? vista : '', seccion };
}

function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
      <path d="M4 14 16 4l12 10v14H4z" fill="var(--marca)" />
      <path d="M9 28V15h4v13z" fill="var(--interes)" />
      <path d="M14 28v-9h4v9z" fill="var(--papel)" />
      <path d="M19 28v-5h4v5z" fill="var(--papel)" />
    </svg>
  );
}

export function App() {
  const [ruta, setRuta] = useState(leerRuta);
  useEffect(() => {
    const alCambiar = () => setRuta(leerRuta());
    addEventListener('hashchange', alCambiar);
    return () => removeEventListener('hashchange', alCambiar);
  }, []);

  const { titulo, Vista } = VISTAS[ruta.vista];
  // «Este piso» es la otra mitad de «Mercado»
  const enMenu = ruta.vista === 'piso' ? 'mercado' : ruta.vista;
  useEffect(() => { document.title = titulo ? `${titulo} · ${NOMBRE}` : NOMBRE; }, [titulo]);
  const anterior = useRef<string>(undefined);
  useEffect(() => {
    // En «Mercado» la dirección cambia con cada zona del mapa: la página se queda donde está
    const mismaVista = anterior.current === ruta.vista;
    anterior.current = ruta.vista;
    if (mismaVista && ruta.vista === 'mercado') return;
    // Cada vista se abre arriba, o en la sección que diga la dirección
    const destino = ruta.seccion && document.getElementById(ruta.seccion);
    if (destino) destino.scrollIntoView({ behavior: 'instant' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }, [ruta]);

  return (
    <ProveedorEstado>
      <ProveedorGlosario>
        <a href="#contenido" onClick={(e) => { e.preventDefault(); document.getElementById('contenido')?.focus(); }}
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-papel focus:p-3">Saltar al contenido</a>

        <header className="no-imprimir border-b border-linea bg-papel pt-[env(safe-area-inset-top)]">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <a href="#/" className="flex items-center gap-2.5 font-titulo text-[1.2rem] font-bold leading-none"><Logo />{NOMBRE}</a>
            <div className="flex items-center gap-1 lg:gap-3">
              <nav aria-label="Principal" className="hidden lg:flex">
                {[...MENU, ...SOLO_ORDENADOR].map((m) => (
                  <a key={m.ruta} href={`#/${m.ruta}`} aria-current={enMenu === m.ruta ? 'page' : undefined}
                    className="flex h-16 items-center border-b-[3px] border-transparent px-3 pt-[3px] font-semibold text-tinta-2 hover:text-tinta aria-[current]:border-marca aria-[current]:text-tinta">{m.texto}</a>
                ))}
              </nav>
              <BotonesTema />
              <MenuLateral actual={[ruta.vista, ruta.seccion].filter(Boolean).join('/')} />
            </div>
          </div>
        </header>

        <main id="contenido" tabIndex={-1} className="mx-auto max-w-6xl px-4 pb-16 outline-none sm:px-6">
          <Suspense fallback={<p role="status" className="pt-12 text-tinta-2">Cargando…</p>}><Vista key={ruta.vista} seccion={ruta.seccion} /></Suspense>
        </main>

        <footer className="no-imprimir border-t border-linea pb-[calc(7rem+env(safe-area-inset-bottom))] pt-8 lg:pb-10">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 text-[0.98rem] text-tinta-2 sm:px-6">
            <p className="max-w-[70ch]">Web educativa, gratuita, sin publicidad y sin relación con ningún banco. Los resultados son simulaciones, no ofertas ni consejos financieros.</p>
            <nav aria-label="Pie" className="flex flex-wrap gap-x-6 gap-y-2">
              <a className="enlace" href="#/capacidad">¿Cuánto puedo pagar?</a>
              <a className="enlace" href="#/ayudas">Ayudas</a>
              <a className="enlace" href="#/piso">Este piso</a>
              <a className="enlace" href="#/aprender/glosario">Glosario</a>
              <a className="enlace" href="#/comprobacion">Cómo se calcula</a>
              <a className="enlace" href="#/soporte">Soporte</a>
              <a className="enlace" href="#/legal">Aviso legal y privacidad</a>
            </nav>
          </div>
        </footer>

        <nav aria-label="Principal" className="no-imprimir fixed inset-x-0 bottom-0 z-30 border-t border-linea bg-papel pb-[env(safe-area-inset-bottom)] lg:hidden">
          <div className="mx-auto flex max-w-lg">
            {MENU.map((m) => (
              <a key={m.ruta} href={`#/${m.ruta}`} aria-current={enMenu === m.ruta ? 'page' : undefined}
                className="flex min-h-[58px] flex-1 flex-col items-center justify-center gap-0.5 text-[0.78rem] font-semibold text-tinta-2 aria-[current]:text-marca max-[22.5rem]:text-[0.69rem]">
                <m.Icono aria-hidden className="size-[22px]" />{m.texto}
              </a>
            ))}
          </div>
        </nav>
      </ProveedorGlosario>
    </ProveedorEstado>
  );
}
