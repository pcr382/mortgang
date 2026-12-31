import { CircleCheck, CircleX } from 'lucide-react';
import { useMemo } from 'react';
import { Cabecera, EnlaceExterno } from '../components/ui.tsx';
import { euribor, euriborActual } from '../datos/index.ts';
import { hipotecaNueva } from '../lib/caso.ts';
import { eurosCent, mesLargo } from '../lib/formato.ts';
import { centimos, cuotaFrancesa, euriborConstante, simular, tae, type Hipoteca } from '../lib/motor.ts';

interface Prueba { que: string; esperado: string; sale: string; bien: boolean }

/** Se ejecutan en tu navegador cada vez que abres la página. */
function probar(): Prueba[] {
  const h: Hipoteca = { ...hipotecaNueva('fija'), tin: 3, tasacion: 0 };
  const E = euriborConstante;
  const cifra = (que: string, esperado: number, sale: number, f = eurosCent): Prueba => ({ que, esperado: f(esperado), sale: f(sale), bien: Math.abs(esperado - sale) < 0.005 });
  const variable: Hipoteca = { ...h, tipo: 'variable', mesesIniciales: 0, diferencial: 0.8 };
  const extra = (modo: 'plazo' | 'cuota') => simular({ ...h, amortizaciones: [{ id: 'x', importe: 50_000, mes: 12, cadaMeses: 0, modo }] }, E(0));
  const normal = simular(h, E(0));

  // Cálculo independiente: la deuda tras k cuotas con la fórmula directa, no mes a mes
  const i = 0.03 / 12;
  const k = 120;
  const deuda = 200_000 * (1 + i) ** k - cuotaFrancesa(200_000, 3, 360) * (((1 + i) ** k - 1) / i);
  const meses = (n: number) => `${n} meses`;

  return [
    cifra('Cuota de 200.000 € a 30 años al 3 %', 843.21, simular(h, E(0)).cuotaInicial),
    cifra('Primer mes de intereses: 200.000 × 3 % ÷ 12', 500, normal.filas[0].interes),
    { que: 'Deuda tras 10 años, comparada con la fórmula directa', esperado: eurosCent(deuda), sale: eurosCent(normal.filas[k - 1].saldo), bien: Math.abs(deuda - normal.filas[k - 1].saldo) < 1 },
    cifra('Lo devuelto suma justo lo que pediste', 200_000, centimos(normal.filas.reduce((s, f) => s + f.principal, 0))),
    cifra('Variable con Euríbor al 2,5 % + 0,80', 875.91, simular(variable, E(2.5)).cuotaInicial),
    cifra('La misma si el Euríbor sube al 6 %', 1303.85, simular(variable, E(6)).cuotaInicial),
    cifra('Cuota que publica un banco: 150.000 € a 25 años al 2,75 %', 691.97, simular({ ...h, capital: 150_000, meses: 300, tin: 2.75 }, E(0)).cuotaInicial),
    cifra('La de una variable tras un año al 2,32 %: Euríbor al 3,314 % + 0,49', 771.29, simular({ ...variable, capital: 150_000, meses: 300, mesesIniciales: 12, tin: 2.32, diferencial: 0.49 }, E(3.314)).primerCambio?.cuota ?? 0),
    { que: 'Reducir cuota no cambia la fecha final', esperado: meses(360), sale: meses(extra('cuota').meses), bien: extra('cuota').meses === 360 },
    { que: 'Reducir plazo acaba antes y ahorra más que reducir cuota', esperado: 'sí', sale: extra('plazo').meses < 360 && extra('plazo').intereses < extra('cuota').intereses ? 'sí' : 'no', bien: extra('plazo').meses < 360 && extra('plazo').intereses < extra('cuota').intereses },
    cifra('TAE si además pagas 2.000 € de una vez al firmar', 3.12, tae({ ...h, vinculaciones: [{ id: 'x', nombre: 'x', bonificacion: 0, costeAnual: 0, pagoUnico: 2000, activa: true }] }, E(0)) ?? 0, (x) => `${x.toFixed(2).replace('.', ',')} %`),
    cifra('TAE sin gastos: (1 + 3 % ÷ 12)¹² − 1', ((1 + 0.0025) ** 12 - 1) * 100, tae(h, E(0)) ?? 0, (x) => `${x.toFixed(2).replace('.', ',')} %`),
  ];
}

export function Comprobacion() {
  const pruebas = useMemo(probar, []);
  const mal = pruebas.filter((p) => !p.bien).length;
  return (
    <>
      <Cabecera titulo="Cómo se calcula">Para que no tengas que fiarte: las fórmulas, lo que se da por supuesto y unas pruebas que se hacen ahora mismo en tu navegador.</Cabecera>

      <section className="panel p-4 sm:p-6">
        <h2>{mal ? `${mal} de ${pruebas.length} pruebas no cuadran` : `Las ${pruebas.length} pruebas cuadran`}</h2>
        <div className="relative mt-4 overflow-x-auto">
          <table className="tabla">
            <thead><tr><th>Prueba</th><th>Debe salir</th><th>Sale</th><th><span className="sr-only">Resultado</span></th></tr></thead>
            <tbody>{pruebas.map((p) => (
              <tr key={p.que}><td>{p.que}</td><td>{p.esperado}</td><td>{p.sale}</td><td>{p.bien ? <CircleCheck aria-label="Correcto" className="ml-auto size-5 text-bien" /> : <CircleX aria-label="No cuadra" className="ml-auto size-5 text-mal" />}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <div className="prosa mt-12 space-y-12">
        <section>
          <h2>Las cuentas</h2>
          <ul>
            <li><strong>Cuota:</strong> sistema francés, C × i ÷ (1 − (1 + i)<sup>−n</sup>), redondeada al céntimo. La última cuota ajusta los céntimos que falten.</li>
            <li><strong>Intereses del mes:</strong> deuda × interés anual ÷ 12.</li>
            <li><strong>Revisiones:</strong> al cambiar el Euríbor se recalcula la cuota con la deuda y los meses que quedan. Si habías reducido plazo, se respeta el plazo nuevo.</li>
            <li><strong>Amortizaciones:</strong> se hacen justo después de pagar la cuota de ese mes.</li>
            <li><strong>TAE:</strong> la tasa que iguala lo que recibes (préstamo menos comisión de apertura, tasación y pagos únicos) con todo lo que pagas, seguros incluidos. Puede no coincidir con la de tu banco, que decide qué productos cuenta.</li>
            <li><strong>Coste total:</strong> intereses, comisiones, productos (cada año y al firmar), apertura y tasación. No incluye los impuestos de la compra, que son los mismos con cualquier hipoteca.</li>
            <li><strong>Alquiler de una calle:</strong> media de las zonas por las que pasa, según los metros que tiene en cada una.</li>
            <li><strong>Rentabilidad bruta:</strong> alquiler de un año ÷ precio de la casa.</li>
          </ul>
        </section>
        <section>
          <h2>Cómo se ha revisado</h2>
          <p>Las cuentas se han repetido con otro programa, escrito aparte y con otro método: 3.000 hipotecas inventadas al azar, con amortizaciones, comisiones, carencias y Euríbor cambiante. Coinciden al céntimo, mes a mes. También salen las mismas cuotas que publican el comparador Rankia y los folletos de algunos bancos.</p>
        </section>
        <section>
          <h2>Lo que se da por supuesto</h2>
          <ul>
            <li>El Euríbor de cada revisión es el de ese mes. Muchos contratos usan el de uno o dos meses antes.</li>
            <li>Al repetir la historia se usa la media mensual real desde {mesLargo(euribor[0].mes)} hasta {mesLargo(euriborActual.mes)}. Después se queda en el último valor.</li>
            <li>El interés nunca baja de cero, aunque el Euríbor sea muy negativo.</li>
            <li>Los seguros cuestan lo mismo todos los años. En la realidad suelen subir con la edad.</li>
            <li>No se descuenta la inflación: un euro de dentro de 20 años valdrá menos que uno de hoy.</li>
            <li>La comisión por amortizar se cobra siempre que la pongas. En la práctica el banco solo puede cobrarla si pierde dinero. A interés fijo baja sola al 1,5 % desde el año 11, como dice la ley.</li>
            <li>En carencia solo se pagan intereses. Al acabar, la deuda se reparte entre los meses que quedan.</li>
            <li>El ahorro se cuenta como un depósito que cada año paga intereses, descuenta el impuesto y se vuelve a guardar.</li>
          </ul>
        </section>
        <section>
          <h2>De dónde salen los datos</h2>
          <ul>
            <li><strong>Euríbor, tipo oficial, depósitos:</strong> <EnlaceExterno href="https://data.ecb.europa.eu/">Banco Central Europeo</EnlaceExterno>.</li>
            <li><strong>Hipotecas y precios por comunidad:</strong> elaboración propia con datos del <EnlaceExterno href="https://www.ine.es/">Instituto Nacional de Estadística</EnlaceExterno>.</li>
            <li><strong>Precios de compra y alquiler:</strong> Ministerio de Vivienda, Ministerio de Transportes, INE y, para los alquileres nuevos, seis comunidades autónomas. Donde no se publican, los estimamos y lo decimos. En <a className="enlace" href="#/mercado">Mercado</a> se explica cada uno.</li>
            <li><strong>Hipotecas por entidad:</strong> <EnlaceExterno href="https://clientebancario.bde.es/">Banco de España</EnlaceExterno>.</li>
            <li><strong>Leyes:</strong> <EnlaceExterno href="https://www.boe.es/buscar/act.php?id=BOE-A-2019-3814">Ley 5/2019, de contratos de crédito inmobiliario</EnlaceExterno>.</li>
            <li><strong>Ofertas e impuestos:</strong> revisados a mano. En la página de datos está la fecha.</li>
          </ul>
        </section>
      </div>
    </>
  );
}
