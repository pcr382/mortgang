// Estado compartido: la simulación en curso y las guardadas. Vive solo en el navegador.
import { createContext, useContext, useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { casoInicial, decodificar, revisarCaso, type Caso } from './lib/caso.ts';
import type { Hipoteca } from './lib/motor.ts';

export const MAX_GUARDADOS = 4;

function leer(clave: string): unknown {
  try { return JSON.parse(localStorage.getItem(`hipotecas:${clave}`) ?? 'null'); } catch { return null; }
}
function escribir(clave: string, valor: unknown) {
  try { localStorage.setItem(`hipotecas:${clave}`, JSON.stringify(valor)); } catch { /* sin espacio o en modo privado */ }
}

// ── Lo que se elige en cada pantalla ─────────────────────────────────────────

const recordado = (clave: string) => `hipotecas:pantalla:${clave}`;
/** Guarda una elección para la próxima vez que se abra esa pantalla. */
export function recordar(clave: string, valor: unknown) {
  try { sessionStorage.setItem(recordado(clave), JSON.stringify(valor)); } catch { /* en modo privado se olvida */ }
}
/** ¿Lo guardado sirve? Si la web ha cambiado mientras tanto, puede tener otra forma. */
function mismaForma(x: unknown, modelo: unknown): boolean {
  if (typeof x !== typeof modelo || Array.isArray(x) !== Array.isArray(modelo) || (x === null) !== (modelo === null)) return false;
  return !modelo || typeof modelo !== 'object' || Array.isArray(modelo) || Object.keys(modelo).every((k) => k in (x as object));
}
/** Como useState, pero no se pierde al cambiar de pantalla ni al recargar. Se olvida al cerrar la web. */
export function useRecordado<T>(clave: string, inicial: T | (() => T), vale: (x: T) => boolean = () => true): [T, Dispatch<SetStateAction<T>>] {
  const [valor, setValor] = useState<T>(() => {
    const base = typeof inicial === 'function' ? (inicial as () => T)() : inicial;
    try {
      const x = JSON.parse(sessionStorage.getItem(recordado(clave)) ?? 'null') as T;
      return mismaForma(x, base) && vale(x) ? x : base;
    } catch { return base; }
  });
  useEffect(() => recordar(clave, valor), [clave, valor]);
  return [valor, setValor];
}

/** Igual, pero no se olvida al cerrar: para lo que se va haciendo en varios días. */
export function useGuardado<T>(clave: string, base: T, vale: (x: T) => boolean = () => true): [T, Dispatch<SetStateAction<T>>] {
  const [valor, setValor] = useState<T>(() => {
    const x = leer(clave) as T;
    return mismaForma(x, base) && vale(x) ? x : base;
  });
  useEffect(() => escribir(clave, valor), [clave, valor]);
  return [valor, setValor];
}

/** La comunidad es la misma en toda la web; en las listas de bancos se puede elegir además «Toda España». */
export function useZona(): [string, (z: string) => void] {
  const { caso, cambiar } = useEstado();
  const [todas, setTodas] = useRecordado('toda-espana', false);
  return [todas ? 'todas' : caso.comunidad, (z) => { setTodas(z === 'todas'); if (z !== 'todas') cambiar({ comunidad: z }); }];
}

interface Estado {
  caso: Caso;
  cambiar: (c: Partial<Caso>) => void;
  cambiarHipoteca: (h: Partial<Hipoteca>) => void;
  guardados: Caso[];
  guardar: (c: Caso) => void;
  quitar: (i: number) => void;
  /** Simulación propia que había antes de abrir un enlace compartido. */
  anterior?: Caso;
  recuperar: () => void;
}

const Contexto = createContext<Estado | null>(null);

export function useEstado(): Estado {
  const e = useContext(Contexto);
  if (!e) throw new Error('Falta ProveedorEstado');
  return e;
}

/** Si la dirección trae una simulación compartida, la saca y limpia la dirección. */
function casoCompartido(): Caso | undefined {
  const c = new URLSearchParams(location.hash.split('?')[1]).get('c');
  if (!c) return undefined;
  history.replaceState(null, '', location.hash.split('?')[0]);
  return decodificar(c);
}

function inicial(): { caso: Caso; anterior?: Caso } {
  const previo = leer('caso');
  const compartido = casoCompartido();
  const propio = previo ? revisarCaso(previo) : undefined;
  return { caso: compartido ?? propio ?? casoInicial(), ...(compartido && propio && { anterior: propio }) };
}

export function ProveedorEstado({ children }: { children: ReactNode }) {
  const [{ caso, anterior }, setDatos] = useState<{ caso: Caso; anterior?: Caso }>(inicial);
  const [guardados, setGuardados] = useState<Caso[]>(() => {
    const g = leer('guardados');
    return Array.isArray(g) ? g.slice(0, MAX_GUARDADOS).map(revisarCaso) : [];
  });

  useEffect(() => escribir('caso', caso), [caso]);
  useEffect(() => escribir('guardados', guardados), [guardados]);
  useEffect(() => {
    // Un enlace compartido abierto con la web ya cargada
    const alCambiar = () => {
      const c = casoCompartido();
      if (c) setDatos((d) => ({ caso: c, anterior: d.caso }));
    };
    addEventListener('hashchange', alCambiar);
    return () => removeEventListener('hashchange', alCambiar);
  }, []);

  const valor = useMemo<Estado>(() => ({
    caso, anterior, guardados,
    cambiar: (c) => setDatos((d) => ({ ...d, caso: { ...d.caso, ...c } })),
    cambiarHipoteca: (h) => setDatos((d) => ({ ...d, caso: { ...d.caso, hipoteca: { ...d.caso.hipoteca, ...h } } })),
    guardar: (c) => setGuardados((g) => [...g.slice(-(MAX_GUARDADOS - 1)), c]),
    quitar: (i) => setGuardados((g) => g.filter((_, k) => k !== i)),
    recuperar: () => setDatos((d) => ({ caso: d.anterior ?? d.caso })),
  }), [caso, anterior, guardados]);

  return <Contexto value={valor}>{children}</Contexto>;
}
