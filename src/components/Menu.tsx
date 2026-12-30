// Botones de tema y menú de la parte de arriba
import { BookA, ChartLine, Download, FileText, HandCoins, House, LifeBuoy, Menu as IconoMenu, Moon, ShieldCheck, Sun, Wallet, X } from 'lucide-react';
import { useRef } from 'react';
import { NOMBRE } from '../config.ts';
import { instalar, useInstalable } from '../instalar.ts';
import { elegirTema, useOscuro, useTema, type Tema } from '../tema.ts';
import { Opciones } from './ui.tsx';

/** Sol y luna, siempre a la vista. Queda marcado el que se está viendo, aunque lo haya puesto el dispositivo. */
export function BotonesTema() {
  const oscuro = useOscuro();
  return (
    <div role="group" aria-label="Tema de color" className="flex shrink-0 rounded-full bg-hundido p-1">
      {([['claro', 'Claro', Sun], ['oscuro', 'Oscuro', Moon]] as const).map(([tema, texto, Icono]) => (
        <button key={tema} type="button" aria-pressed={(tema === 'oscuro') === oscuro} aria-label={`Tema ${tema}`} title={`Tema ${tema}`} onClick={() => elegirTema(tema)}
          className="flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full px-2 text-[0.95rem] font-semibold text-tinta-2 hover:text-tinta aria-pressed:bg-elegido aria-pressed:text-tinta aria-pressed:shadow-sm">
          <Icono aria-hidden className="size-5" /><span className="hidden xl:inline">{texto}</span>
        </button>
      ))}
    </div>
  );
}

export function ElegirTema() {
  const tema = useTema();
  return <Opciones<Tema> etiqueta="Tema de color" valor={tema} opciones={[{ valor: 'claro', texto: 'Claro' }, { valor: 'oscuro', texto: 'Oscuro' }, { valor: 'sistema', texto: 'Automático' }]} onCambio={elegirTema} />;
}

const ENLACES = [
  { ruta: 'ayudas', texto: 'Ayudas para comprar', Icono: HandCoins },
  { ruta: 'datos', texto: 'Datos de hoy', Icono: ChartLine },
  { ruta: 'capacidad', texto: '¿Cuánto puedo pagar?', Icono: Wallet },
  { ruta: 'piso', texto: 'Este piso', Icono: House },
  { ruta: 'aprender/glosario', texto: 'Glosario', Icono: BookA },
  { ruta: 'comprobacion', texto: 'Cómo se calcula', Icono: ShieldCheck },
  { ruta: 'soporte', texto: 'Soporte', Icono: LifeBuoy },
  { ruta: 'legal', texto: 'Aviso legal y privacidad', Icono: FileText },
] as const;

/** Menú del móvil: lo que no cabe en la barra de abajo */
export function MenuLateral({ actual }: { actual: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const instalable = useInstalable();
  const cerrar = () => ref.current?.close();
  return (
    <>
      <button type="button" aria-label="Menú" aria-haspopup="dialog" className="flex size-11 items-center justify-center rounded-full hover:bg-hundido lg:hidden" onClick={() => ref.current?.showModal()}><IconoMenu aria-hidden className="size-6" /></button>
      <dialog ref={ref} aria-label="Menú" onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}
        className="m-0 ml-auto h-dvh max-h-none w-[min(21rem,88vw)] max-w-none overflow-y-auto border-l border-linea bg-papel p-0 text-tinta">
        <div className="flex min-h-full flex-col gap-6 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(0.6rem+env(safe-area-inset-top))]">
          <div className="flex items-center justify-between pl-3"><h2 className="text-[1.3rem]">Menú</h2><button type="button" aria-label="Cerrar" className="flex size-11 items-center justify-center rounded-full hover:bg-hundido" onClick={cerrar}><X aria-hidden className="size-6" /></button></div>
          <nav aria-label="Más secciones">
            <ul>
              {ENLACES.map((e) => (
                <li key={e.ruta}><a href={`#/${e.ruta}`} onClick={cerrar} aria-current={actual === e.ruta ? 'page' : undefined} className="flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold hover:bg-hundido aria-[current]:bg-marca-suave"><e.Icono aria-hidden className="size-5 shrink-0 text-tinta-2" />{e.texto}</a></li>
              ))}
            </ul>
          </nav>
          <div className="px-3"><ElegirTema /></div>
          {instalable && <div className="px-3"><button type="button" className="boton w-full" onClick={() => { cerrar(); void instalar(); }}><Download aria-hidden className="size-5" />Instalar {NOMBRE}</button></div>}
        </div>
      </dialog>
    </>
  );
}
