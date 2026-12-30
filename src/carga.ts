// Carga de los ficheros de datos de la propia web (los de public/)
import { useCallback, useEffect, useState } from 'react';

const pedidos = new Map<string, Promise<unknown>>();

/** Pide un fichero una sola vez; si falla, la próxima vez lo vuelve a intentar. */
export function pedirFichero<T>(ruta: string, preparar: (x: never) => unknown = (x) => x): Promise<T> {
  let p = pedidos.get(ruta);
  if (!p) {
    p = fetch(`/${ruta}.json`).then(async (r) => {
      // Un fichero que no existe puede devolver la página de inicio
      if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(`No se ha podido cargar ${ruta}`);
      return preparar(await r.json() as never);
    });
    p.catch(() => pedidos.delete(ruta));
    pedidos.set(ruta, p);
  }
  return p as Promise<T>;
}

export interface Carga<T> { datos?: T; error: boolean; reintentar: () => void }
/** Carga algo cuando cambia la clave. Sin clave no carga nada. */
export function useCarga<T>(clave: string | undefined, cargar: () => Promise<T>): Carga<T> {
  const [estado, setEstado] = useState<{ clave: string; datos?: T; error?: boolean }>();
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    if (!clave) return undefined;
    let vigente = true;
    cargar().then((datos) => { if (vigente) setEstado({ clave, datos }); }, () => { if (vigente) setEstado({ clave, error: true }); });
    return () => { vigente = false; };
  // «cargar» depende solo de la clave
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, intento]);
  const reintentar = useCallback(() => { setEstado(undefined); setIntento((n) => n + 1); }, []);
  const mio = estado?.clave === clave ? estado : undefined;
  return { datos: mio?.datos, error: !!mio?.error, reintentar };
}
