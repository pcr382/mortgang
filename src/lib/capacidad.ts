// Hasta qué precio puedes llegar con tus ingresos y tus ahorros.
import { gastosEscritura, impuestoCompra, type Comunidad } from './impuestos.ts';
import { cuotaFrancesa } from './motor.ts';

export interface EntradaCapacidad {
  ingresos: number;
  deudas: number;
  ahorro: number;
  meses: number;
  tin: number;
  /** % máximo de los ingresos para deudas. */
  esfuerzo: number;
  /** % máximo del precio que presta el banco. */
  ltv: number;
  comunidad: Comunidad;
  obraNueva: boolean;
  tasacion: number;
}

export interface Capacidad {
  precio: number;
  capital: number;
  cuota: number;
  entrada: number;
  gastos: number;
  limite: 'ingresos' | 'ahorro';
}

export function capacidad(e: EntradaCapacidad): Capacidad {
  const cuotaMaxima = Math.max(0, (e.ingresos * e.esfuerzo) / 100 - e.deudas);
  const prestamoMaximo = cuotaMaxima / cuotaFrancesa(1, e.tin, e.meses);
  const prestamo = (precio: number) => Math.min((precio * e.ltv) / 100, prestamoMaximo);
  const gastos = (precio: number) => impuestoCompra(e.comunidad, precio, e.obraNueva) + gastosEscritura(precio) + e.tasacion;

  let lo = 0;
  let hi = 20_000_000;
  for (let i = 0; i < 60; i++) {
    const precio = (lo + hi) / 2;
    if (precio - prestamo(precio) + gastos(precio) <= e.ahorro) lo = precio;
    else hi = precio;
  }
  const precio = Math.floor(lo / 100) * 100;
  const capital = prestamo(precio);
  return {
    precio,
    capital,
    cuota: capital * cuotaFrancesa(1, e.tin, e.meses),
    entrada: precio - capital,
    gastos: precio > 0 ? gastos(precio) : 0,
    limite: prestamoMaximo < (precio * e.ltv) / 100 + 100 ? 'ingresos' : 'ahorro',
  };
}
