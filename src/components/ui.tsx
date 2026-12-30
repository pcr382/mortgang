import { ChevronDown, Info, Minus, TriangleAlert, X } from 'lucide-react';
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { buscarTermino, type Termino as DatosTermino } from '../datos/glosario.ts';
import { numero, numeroExacto } from '../lib/formato.ts';

const unir = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

/** «1.234,5» → 1234.5. En un interés no hay miles: «1.925» es lo mismo que «1,925». */
function leerNumero(t: string, esInteres: boolean): number | undefined {
  const limpio = t.replace(/[^\d,.-]/g, '');
  // Con coma, el punto separa miles; sin coma, un punto con 1 o 2 cifras detrás es decimal
  const normal = esInteres ? limpio.replace(',', '.') : limpio.includes(',') ? limpio.replaceAll('.', '').replace(',', '.')
    : /^-?\d+\.\d{1,2}$/.test(limpio) ? limpio : limpio.replaceAll('.', '');
  const n = Number(normal);
  return normal && normal !== '-' && Number.isFinite(n) ? n : undefined;
}

interface PropsCampo {
  etiqueta: ReactNode;
  valor: number;
  onCambio: (v: number) => void;
  min: number;
  max: number;
  unidad?: string;
  /** Añade un deslizador; puede tener un recorrido más corto que el máximo. */
  deslizador?: { min?: number; max?: number; paso: number };
  ayuda?: ReactNode;
  entero?: boolean;
  compacto?: boolean;
}

export function Campo({ etiqueta, valor, onCambio, min, max, unidad, deslizador, ayuda, entero, compacto }: PropsCampo) {
  const id = useId();
  const [texto, setTexto] = useState<string>();
  const limitar = (n: number) => Math.min(max, Math.max(min, entero ? Math.round(n) : n));
  // Los intereses se enseñan con sus tres decimales: hay ofertas al 1,925 %
  const esInteres = unidad === '%' || unidad === 'pts';
  const escribir = esInteres ? numeroExacto : numero;
  const dMin = deslizador?.min ?? min;
  const dMax = deslizador?.max ?? max;

  return (
    <div>
      <label htmlFor={id} className={unir('block font-semibold leading-tight', compacto && 'text-[0.95rem]')}>{etiqueta}</label>
      <div className="relative mt-1.5">
        <input
          id={id}
          className={unir('entrada tabular-nums', !!unidad && (unidad.length > 1 ? 'pr-12' : 'pr-8'))}
          inputMode={min < 0 ? 'text' : 'decimal'}
          autoComplete="off"
          value={texto ?? escribir(valor)}
          onFocus={(e) => {
            setTexto(escribir(valor));
            const el = e.currentTarget;
            // Seleccionar también enfoca: si ya se ha pasado a otro campo, se quitarían el foco uno a otro sin parar
            requestAnimationFrame(() => { if (document.activeElement === el) el.select(); });
          }}
          onChange={(e) => {
            setTexto(e.target.value);
            const n = leerNumero(e.target.value, esInteres);
            // Mientras escribe solo se aplica si ya es válido; al salir se ajusta al límite
            if (n !== undefined && n >= min && n <= max) onCambio(limitar(n));
          }}
          onBlur={(e) => {
            const n = leerNumero(e.target.value, esInteres);
            if (n !== undefined && limitar(n) !== valor) onCambio(limitar(n));
            setTexto(undefined);
          }}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        />
        {unidad && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-tinta-2">{unidad}</span>}
      </div>
      {deslizador && (
        <input
          type="range"
          aria-label={typeof etiqueta === 'string' ? etiqueta : 'Ajustar valor'}
          className="mt-1 block"
          min={dMin} max={dMax} step={deslizador.paso}
          value={Math.min(dMax, Math.max(dMin, valor))}
          style={{ ['--lleno' as string]: `${((Math.min(dMax, Math.max(dMin, valor)) - dMin) / (dMax - dMin)) * 100}%` }}
          onChange={(e) => onCambio(limitar(Number(e.target.value)))}
        />
      )}
      {ayuda && <p className={unir('text-[0.9375rem] leading-snug text-tinta-2', deslizador ? 'mt-0.5' : 'mt-1.5')}>{ayuda}</p>}
    </div>
  );
}

/** Nombre o texto corto que escribe la persona. */
export function CampoTexto({ etiqueta, valor, onCambio, max = 60 }: { etiqueta: ReactNode; valor: string; onCambio: (v: string) => void; max?: number }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-[0.95rem] font-semibold leading-tight">{etiqueta}</label>
      <input id={id} className="entrada mt-1.5" autoComplete="off" maxLength={max} value={valor} onChange={(e) => onCambio(e.target.value)} />
    </div>
  );
}

export function Selector<T extends string | number>({ etiqueta, valor, opciones, onCambio, ayuda }: {
  etiqueta: ReactNode; valor: T; opciones: readonly { valor: T; texto: string }[]; onCambio: (v: T) => void; ayuda?: ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block font-semibold leading-tight">{etiqueta}</label>
      <div className="relative mt-1.5">
        <select id={id} className="entrada appearance-none pr-10" value={String(valor)}
          onChange={(e) => { const o = opciones.find((x) => String(x.valor) === e.target.value); if (o) onCambio(o.valor); }}>
          {opciones.map((o) => <option key={String(o.valor)} value={String(o.valor)}>{o.texto}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-tinta-2" />
      </div>
      {ayuda && <p className="mt-1.5 text-[0.9375rem] leading-snug text-tinta-2">{ayuda}</p>}
    </div>
  );
}

/** Varias opciones a la vista; solo una activa. */
export function Opciones<T extends string>({ etiqueta, valor, opciones, onCambio, oculta }: {
  etiqueta: string; valor: T; opciones: readonly { valor: T; texto: string }[]; onCambio: (v: T) => void; oculta?: boolean;
}) {
  const nombre = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={oculta ? 'sr-only' : 'mb-1.5 font-semibold leading-tight'}>{etiqueta}</legend>
      <div className="flex rounded-[10px] bg-hundido p-1">
        {opciones.map((o) => (
          <label key={o.valor} className={unir(
            'flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-[7px] px-1 text-center text-[0.86rem] font-semibold leading-tight has-focus-visible:outline-3 has-focus-visible:outline-marca',
            // En los móviles estrechos la letra encoge un poco para que quepan cuatro opciones
            'min-[22.5rem]:px-1.5 min-[22.5rem]:text-[0.92rem] min-[26rem]:px-2 min-[26rem]:text-[0.98rem]',
            o.valor === valor ? 'bg-elegido text-tinta shadow-sm' : 'text-tinta-2 hover:text-tinta',
          )}>
            <input type="radio" className="sr-only" name={nombre} checked={o.valor === valor} onChange={() => onCambio(o.valor)} />
            {o.texto}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Casilla({ etiqueta, activa, onCambio }: { etiqueta: ReactNode; activa: boolean; onCambio: (v: boolean) => void }) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-3">
      <input type="checkbox" className="size-5 shrink-0 accent-(--marca)" checked={activa} onChange={(e) => onCambio(e.target.checked)} />
      <span className="leading-snug">{etiqueta}</span>
    </label>
  );
}

export function Desplegable({ titulo, resumen, children, abierto }: { titulo: ReactNode; resumen?: ReactNode; children: ReactNode; abierto?: boolean }) {
  const [visible, setVisible] = useState(!!abierto);
  // Se abre solo cuando hay algo dentro, pero no se cierra solo: al quitar lo último hay que poder añadir otro
  useEffect(() => { if (abierto) setVisible(true); }, [abierto]);
  return (
    <details className="group" open={visible} onToggle={(e) => setVisible(e.currentTarget.open)}>
      <summary className="flex min-h-11 list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-titulo text-[1.15rem] font-semibold leading-tight">{titulo}</span>
          {resumen && <span className="block text-[0.95rem] text-tinta-2">{resumen}</span>}
        </span>
        <ChevronDown aria-hidden className="size-5 shrink-0 text-tinta-2 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

/** Letra pequeña bajo una cifra: en columnas muy estrechas no se justifica, porque quedarían dos o tres palabras sueltas por línea. */
export function PieCifra({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={unir('@container text-[0.95rem] text-tinta-2', className)}><div className="hyphens-manual text-left @min-[14rem]:hyphens-auto @min-[14rem]:text-justify">{children}</div></div>;
}

/** Una cifra con su nombre. */
export function Cifra({ etiqueta, valor, nota, grande, color }: { etiqueta: ReactNode; valor: ReactNode; nota?: ReactNode; grande?: boolean; color?: string }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-[0.95rem] leading-tight text-tinta-2">
        {color && <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />}
        <span className="text-left">{etiqueta}</span>
      </div>
      <div className={unir('mt-1 text-left font-semibold leading-none tracking-tight', grande ? 'text-[clamp(2.5rem,1.9rem+2.6vw,3.6rem)]' : 'text-[1.6rem]')}>{valor}</div>
      {nota && (grande ? <div className="mt-1.5 text-[0.95rem] leading-snug text-tinta-2">{nota}</div> : <PieCifra className="mt-1.5 leading-snug">{nota}</PieCifra>)}
    </div>
  );
}

export function Nota({ tipo = 'info', children }: { tipo?: 'info' | 'aviso'; children: ReactNode }) {
  const Icono = tipo === 'aviso' ? TriangleAlert : Info;
  return (
    <div className={unir('nota flex gap-3 rounded-xl px-4 py-3 text-[0.98rem] leading-snug', tipo === 'aviso' ? 'border border-aviso-linea bg-aviso' : 'bg-marca-suave')}>
      <Icono aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Cabecera({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <header className="pb-7 pt-8 sm:pt-12">
      <h1>{titulo}</h1>
      {children && <p className="mt-3 max-w-[62ch] text-[1.15rem] leading-relaxed text-tinta-2">{children}</p>}
    </header>
  );
}

/** De dónde sale un papel impreso y cuándo se hizo. */
export function Pie() {
  return <>Calculado con Mortgang el {new Date().toLocaleDateString('es-ES', { dateStyle: 'long' })}. Es una estimación, no una oferta.</>;
}

export function EnlaceExterno({ href, children }: { href: string; children: ReactNode }) {
  return <a className="enlace" href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}

// ── Glosario emergente ──────────────────────────────────────────────────────

const AbrirTermino = createContext<(id: string) => void>(() => {});

/** Palabra técnica que se explica al tocarla. */
export function Termino({ id, children }: { id: string; children: ReactNode }) {
  const abrir = useContext(AbrirTermino);
  return (
    <button type="button" onClick={(e) => { e.preventDefault(); abrir(id); }}
      className="relative cursor-help text-left font-[inherit] underline before:absolute before:-inset-x-1 before:-inset-y-1.5 before:content-[''] decoration-marca decoration-dotted decoration-2 underline-offset-4 hover:decoration-solid">
      {children}
    </button>
  );
}

export function ProveedorGlosario({ children }: { children: ReactNode }) {
  const [t, setT] = useState<DatosTermino>();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (t) ref.current?.showModal(); }, [t]);
  return (
    <AbrirTermino value={(id) => setT(buscarTermino(id))}>
      {children}
      <dialog ref={ref} onClose={() => setT(undefined)} onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}
        aria-labelledby="titulo-termino"
        className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-2xl border border-linea bg-papel p-0 text-tinta max-sm:mb-4">
        {t && (
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <h2 id="titulo-termino" className="text-[1.5rem]">{t.nombre}</h2>
              <button type="button" className="boton boton-mini -mr-1 -mt-1 !px-2" onClick={() => ref.current?.close()} aria-label="Cerrar"><X className="size-5" /></button>
            </div>
            <p className="mt-3">{t.texto}</p>
            {t.ejemplo && <p className="mt-3 rounded-xl bg-hundido px-4 py-3"><strong>Ejemplo:</strong> {t.ejemplo}</p>}
            <a className="enlace mt-4 inline-block" href="#/aprender/glosario" onClick={() => ref.current?.close()}>Ver todo el glosario</a>
          </div>
        )}
      </dialog>
    </AbrirTermino>
  );
}

export function BotonQuitar({ onClick, texto }: { onClick: () => void; texto: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={texto} title={texto}
      className="flex size-9 shrink-0 items-center justify-center rounded-full border border-linea-fuerte text-tinta-2 hover:bg-hundido hover:text-tinta">
      <Minus aria-hidden className="size-4" />
    </button>
  );
}
