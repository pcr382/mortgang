// Cuentas y tablas del capítulo de donaciones y préstamos entre familiares
import { useMemo } from 'react';
import { useEstado, useRecordado } from '../estado.tsx';
import { impuestoDonacion, DONACIONES } from '../lib/donaciones.ts';
import { duracion, euros, eurosCent } from '../lib/formato.ts';
import { COMUNIDADES, comunidad } from '../lib/impuestos.ts';
import { Campo, Casilla, Cifra, Opciones, Selector } from './ui.tsx';

export function CalculadoraFamilia() {
  const { caso, cambiar } = useEstado();
  const [importe, setImporte] = useRecordado('familia-importe', 40_000);
  const [edad, setEdad] = useRecordado('ayudas-edad', 32);
  const [casa, setCasa] = useRecordado('ayudas-primera', true);
  const [donantes, setDonantes] = useRecordado<'1' | '2'>('familia-donantes', '1', (x) => x === '1' || x === '2');
  const [anios, setAnios] = useRecordado('familia-anios', 15);
  const c = comunidad(caso.comunidad);
  const regalo = { comunidad: c.id, importe, casa, edad, donantes: donantes === '2' ? 2 as const : 1 as const };
  const { bien, mal } = impuestoDonacion(regalo);
  // Si la casilla no influye, se dice: si no, parece que no funciona
  const daIgualLaCasa = Math.round(impuestoDonacion({ ...regalo, casa: !casa }).bien) === Math.round(bien);
  const cuota = importe / (anios * 12);
  return (
    <div className="panel mt-6 p-5 sm:p-6">
      <h3 className="!mt-0">Haz las cuentas con tu caso</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Selector etiqueta="¿Dónde vive quien recibe el dinero?" valor={c.id} opciones={COMUNIDADES.map((x) => ({ valor: x.id, texto: x.nombre }))} onCambio={(id) => cambiar({ comunidad: id })} />
        <Campo etiqueta="Dinero que le dan" valor={importe} min={1000} max={250_000} unidad="€" onCambio={setImporte} />
        <Campo etiqueta="Edad de quien lo recibe" valor={edad} min={18} max={99} entero onCambio={setEdad} />
        <Campo etiqueta="Si es un préstamo, años para devolverlo" valor={anios} min={1} max={40} entero onCambio={setAnios} />
        <Opciones etiqueta="¿Quién lo da?" valor={donantes} opciones={[{ valor: '1', texto: 'Una persona' }, { valor: '2', texto: 'Los dos padres' }]} onCambio={setDonantes} />
        <div className="self-end"><Casilla etiqueta="Es para su primera casa" activa={casa} onCambio={setCasa} /></div>
      </div>
      <div className="mt-6 grid gap-x-6 gap-y-5 border-t border-linea pt-5 sm:grid-cols-3" role="status">
        <Cifra etiqueta="Donación bien hecha" valor={euros(bien)} nota="De impuestos, con los papeles en regla" />
        <Cifra etiqueta="Donación mal hecha" valor={euros(mal)} nota="Sin cumplir los requisitos. Más intereses y multa si lo descubre Hacienda" />
        <Cifra etiqueta="Préstamo al 0 %" valor={euros(0)} nota={<>De impuestos. Devuelves {eurosCent(cuota)} al mes durante {duracion(anios * 12)}</>} />
      </div>
      <p className="!mt-5 !max-w-none border-t border-linea pt-4"><strong>En {c.nombre}:</strong> {DONACIONES[c.id].como}{daIgualLaCasa && ` Con estos datos ${casa ? 'saldría lo mismo si no fuera' : 'saldría lo mismo si fuera'} para la primera casa.`}</p>
      <p className="!mt-3 !max-w-none text-[0.95rem] text-tinta-2">Es una aproximación para dinero de padres o abuelos a hijos o nietos, sin otras donaciones en los tres años anteriores y con un patrimonio de menos de 400.000 €. No incluye la notaría.</p>
    </div>
  );
}

/** Lo mismo en toda España, para comparar. */
export function TablaDonaciones() {
  const { caso } = useEstado();
  const filas = useMemo(() => COMUNIDADES.map((c) => {
    const x = (edad: number) => impuestoDonacion({ comunidad: c.id, importe: 50_000, casa: true, edad, donantes: 1 });
    return { c, joven: x(30).bien, mayor: x(45).bien, mal: x(45).mal };
  }).sort((a, b) => a.mayor - b.mayor || a.c.nombre.localeCompare(b.c.nombre, 'es')), []);
  return (
    <div className="mt-4 max-w-[68ch] overflow-x-auto">
      <table className="tabla">
        <thead><tr><th>Por 50.000 € para la primera casa</th><th>Con 30 años</th><th>Con 45 años</th><th>Sin cumplir</th></tr></thead>
        <tbody>{filas.map((f) => <tr key={f.c.id} className={f.c.id === caso.comunidad ? '[&_td]:bg-marca-suave' : ''}><td>{f.c.nombre}</td><td>{euros(f.joven)}</td><td>{euros(f.mayor)}</td><td>{euros(f.mal)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
