// Estado compartido: la simulación en curso y las guardadas. Vive solo en el navegador.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { casoInicial, decodificar, revisarCaso, type Caso } from './lib/caso.ts';
import type { Hipoteca } from './lib/motor.ts';

export const MAX_GUARDADOS = 4;

function leer(clave: string): unknown {
  try { return JSON.parse(localStorage.getItem(`hipotecas:${clave}`) ?? 'null'); } catch { return null; }
}
function escribir(clave: string, valor: unknown) {
  try { localStorage.setItem(`hipotecas:${clave}`, JSON.stringify(valor)); } catch { /* sin espacio o en modo privado */ }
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
