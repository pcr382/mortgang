// Para abrir «Este piso» con una dirección ya buscada en el mapa
import type { Lugar } from '../../lib/callejero.ts';

let pendiente: Lugar | undefined;
export function abrirPiso(lugar: Lugar) { pendiente = lugar; location.hash = '#/piso'; }
export function recogerLugar(): Lugar | undefined { const l = pendiente; pendiente = undefined; return l; }
