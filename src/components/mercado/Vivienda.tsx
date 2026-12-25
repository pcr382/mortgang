// «Una vivienda aquí»: lo que costaría comprarla o alquilarla, y el paso al simulador
import { Calculator } from 'lucide-react';
import { useState } from 'react';
import { ine } from '../../datos/index.ts';
import { useEstado } from '../../estado.tsx';
import { duracion, euros, pct } from '../../lib/formato.ts';
import { cuotaFrancesa } from '../../lib/motor.ts';
import { COMUNIDADES, comunidadDe } from '../../lib/zonas.ts';
import { datoCercano, enAnios, nivelDe, nombreClaro, type Almacen, type TipoAlquiler, type TipoCompra } from '../../lib/vivienda.ts';
import { Campo, Cifra, Termino } from '../ui.tsx';

const ANIOS = 30;

export function Vivienda({ a, zonas, provincia, compra, alquiler, porMetroCalle }: {
  a: Almacen; zonas: string[]; provincia?: string; compra: TipoCompra; alquiler: TipoAlquiler;
  /** Alquiler por m² de la calle elegida, si hay una */
  porMetroCalle?: number;
}) {
  const { caso, cambiar } = useEstado();
  const [metros, setMetros] = useState(80);
  const venta = datoCercano(a, zonas, { operacion: 'compra', medida: 'm2', compra, alquiler });
  const renta = datoCercano(a, zonas, { operacion: 'alquiler', medida: 'm2', compra, alquiler });
  if (!venta || !renta) return null;
  const precio = Math.round((venta.dato.valor * metros) / 1000) * 1000;
  const mes = (porMetroCalle ?? renta.dato.valor) * metros;
  const tipo = ine.nacional.tipoFijo;
  const cuota = cuotaFrancesa(precio * 0.8, tipo, ANIOS * 12);
  const de = (z: string) => (z === zonas[0] ? '' : ` Media de ${nivelDe(z) === 'pais' ? 'España' : nombreClaro(z, a.buscador)}.`);
  const simular = () => {
    const region = provincia && COMUNIDADES[comunidadDe(provincia)]?.region;
    cambiar({ precio, obraNueva: compra === 'nueva', ...(region && { comunidad: region }), hipoteca: { ...caso.hipoteca, capital: Math.round(precio * 0.8) } });
    location.hash = '#/simulador';
  };
  return (
    <section className="mt-12">
      <h2>¿Comprar o alquilar aquí?</h2>
      <div className="panel mt-4 p-4 sm:p-6">
        <div className="max-w-xl"><Campo etiqueta="Tamaño de la vivienda" valor={metros} min={15} max={1000} unidad="m²" entero deslizador={{ min: 30, max: 200, paso: 5 }} onCambio={setMetros} /></div>
        <div className="mt-6 grid gap-6 sm:grid-cols-3">
          <Cifra etiqueta="Comprarla costaría" valor={euros(precio)} nota={`Sin impuestos ni gastos.${de(venta.zona)}`} />
          <Cifra etiqueta="Con hipoteca pagarías" valor={`${euros(cuota)} al mes`} nota={`El 80 % a ${ANIOS} años, al ${pct(tipo)} fijo, la media de España.`} />
          <Cifra etiqueta="Alquilarla costaría" valor={`${euros(mes)} al mes`} nota={`Alquileres de ${Math.floor(enAnios(renta.dato.fecha))}, ya firmados.${porMetroCalle ? ' Media de la calle.' : de(renta.zona)}`} />
        </div>
        <p className="mt-6 max-w-[68ch]">El precio equivale a <strong>{duracion(Math.round(precio / mes))}</strong> de alquiler. Quien la compre para alquilarla sacaría un <strong>{pct((mes * 12 / precio) * 100)}</strong> al año de <Termino id="rentabilidad-bruta">rentabilidad bruta</Termino>, antes de gastos e impuestos.</p>
        <button type="button" className="boton boton-marca mt-5" onClick={simular}><Calculator aria-hidden className="size-5" />Simular esta hipoteca</button>
      </div>
    </section>
  );
}
