import { useMemo } from 'react';
import { Reparto } from '../components/graficos.tsx';
import { Cabecera, Campo, Cifra, Nota, Opciones, Selector, Termino } from '../components/ui.tsx';
import { condicionesTipicas } from '../datos/index.ts';
import { useEstado, useRecordado } from '../estado.tsx';
import { hipotecaNueva } from '../lib/caso.ts';
import { capacidad } from '../lib/capacidad.ts';
import { euros, eurosCent, pct } from '../lib/formato.ts';
import { COMUNIDADES, comunidad } from '../lib/impuestos.ts';
import { cuotaFrancesa } from '../lib/motor.ts';

export function Capacidad() {
  const { caso, cambiar } = useEstado();
  const [ingresos, setIngresos] = useRecordado('capacidad-ingresos', 2500);
  const [deudas, setDeudas] = useRecordado('capacidad-deudas', 0);
  const [ahorro, setAhorro] = useRecordado('capacidad-ahorro', 60_000);
  const [anios, setAnios] = useRecordado('capacidad-anios', 30);
  const [tin, setTin] = useRecordado('capacidad-tin', () => condicionesTipicas('fija').tin);
  const [esfuerzo, setEsfuerzo] = useRecordado('capacidad-esfuerzo', 35);
  const [ltv, setLtv] = useRecordado('capacidad-ltv', 80);
  const c = comunidad(caso.comunidad);

  const r = useMemo(() => capacidad({ ingresos, deudas, ahorro, meses: anios * 12, tin, esfuerzo, ltv, comunidad: c, obraNueva: caso.obraNueva, tasacion: 350 }),
    [ingresos, deudas, ahorro, anios, tin, esfuerzo, ltv, c, caso.obraNueva]);
  const cuotaPeor = r.capital * cuotaFrancesa(1, tin + 2, anios * 12);

  return (
    <>
      <Cabecera titulo="¿Hasta qué casa puedo llegar?">Los bancos miran dos cosas: que la cuota no se coma tu sueldo y que tengas ahorros para la entrada y los gastos.</Cabecera>
      <div className="grid items-start gap-6 lg:grid-cols-[5fr_7fr]">
        <section className="panel space-y-5 p-5 sm:p-6" aria-label="Tus datos">
          <Campo etiqueta="Ingresos netos al mes, entre todos" valor={ingresos} min={0} max={100_000} unidad="€" deslizador={{ min: 800, max: 10_000, paso: 50 }} onCambio={setIngresos} ayuda="Lo que entra en el banco. Si tienes 14 pagas, suma las 14 y divide entre 12." />
          <Campo etiqueta="Lo que ya pagas por otras deudas al mes" valor={deudas} min={0} max={50_000} unidad="€" onCambio={setDeudas} ayuda="Coche, móvil a plazos, tarjetas, otros préstamos." />
          <Campo etiqueta="Ahorros para la compra" valor={ahorro} min={0} max={20_000_000} unidad="€" deslizador={{ min: 0, max: 300_000, paso: 1000 }} onCambio={setAhorro} ayuda="No cuentes todo: guarda un colchón de 3 a 6 meses de gastos." />
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Años" valor={anios} min={5} max={40} entero onCambio={setAnios} />
            <Campo etiqueta="Interés" valor={tin} min={0} max={15} unidad="%" onCambio={setTin} />
          </div>
          <Selector etiqueta="¿Dónde está la casa?" valor={caso.comunidad} opciones={COMUNIDADES.map((x) => ({ valor: x.id, texto: x.nombre }))} onCambio={(id) => cambiar({ comunidad: id })} />
          <Opciones etiqueta="Vivienda" valor={caso.obraNueva ? 'nueva' : 'usada'} opciones={[{ valor: 'usada', texto: 'Usada' }, { valor: 'nueva', texto: 'Nueva' }]} onCambio={(v) => cambiar({ obraNueva: v === 'nueva' })} />
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta={<>Máximo para <Termino id="esfuerzo">deudas</Termino></>} valor={esfuerzo} min={10} max={60} unidad="%" onCambio={setEsfuerzo} />
            <Campo etiqueta={<>El banco presta (<Termino id="ltv">LTV</Termino>)</>} valor={ltv} min={10} max={100} unidad="%" onCambio={setLtv} />
          </div>
        </section>

        <div className="space-y-6">
          <section className="panel p-5 sm:p-7" aria-label="Resultado">
            <Cifra grande etiqueta="Precio máximo de la casa" valor={euros(r.precio)} nota={<>Con una hipoteca de <strong>{euros(r.capital)}</strong> y una cuota de <strong>{eurosCent(r.cuota)}</strong> al mes.</>} />
            <div className="mt-6 border-t border-linea pt-5">
              <Reparto descripcion="De dónde sale el dinero" formato={euros} partes={[
                { nombre: 'Hipoteca', valor: r.capital, color: 'var(--capital)' },
                { nombre: 'Entrada, de tus ahorros', valor: r.entrada, color: 'var(--extra)' },
                { nombre: 'Impuestos y gastos, de tus ahorros', valor: r.gastos, color: 'var(--linea-fuerte)' },
              ]} />
            </div>
            <button type="button" className="boton boton-marca mt-6" onClick={() => {
              cambiar({ precio: r.precio, hipoteca: { ...hipotecaNueva('fija', Math.max(1000, Math.round(r.capital)), anios * 12), tin } });
              location.hash = '#/simulador';
            }} disabled={r.capital < 1000}>Simular esta hipoteca</button>
            <p className="mt-4">¿Qué se puede comprar con eso? Mira en <a className="enlace" href="#/mercado">Mercado</a> a cuánto está el metro en tu zona.</p>
          </section>
          <Nota>
            {r.limite === 'ahorro'
              ? <><strong>Te frena el ahorro.</strong> Por tus ingresos podrías pagar más cuota, pero hace falta más dinero para la entrada y los gastos. Mira en <a className="enlace" href="#/ayudas">Ayudas</a> si puedes pagar menos impuestos o pedir un aval, y cómo puede <a className="enlace" href="#/aprender/ayuda-familia">ayudarte la familia</a>.</>
              : <><strong>Te frenan los ingresos.</strong> Tienes ahorro de sobra para este precio. Alargar el plazo o quitarte otras deudas subiría el límite.</>}
          </Nota>
          <section className="panel p-5 sm:p-6">
            <h2>¿Aguantarías una subida?</h2>
            <p className="mt-2">Si tu hipoteca fuera variable y el interés subiera 2 puntos (del {pct(tin)} al {pct(tin + 2)}), la cuota pasaría a <strong>{eurosCent(cuotaPeor)}</strong>{ingresos > 0 && <>, el {Math.round(((cuotaPeor + deudas) / ingresos) * 100)} % de tus ingresos contando otras deudas</>}. Entre 2022 y 2023 el Euríbor subió más de 4 puntos.</p>
          </section>
          <p className="text-[0.98rem] text-tinta-2">En {c.nombre}: {c.rebajas} Los cálculos usan el impuesto general, sin rebajas. <a className="enlace" href="#/ayudas">Ver todas las ayudas</a></p>
        </div>
      </div>
    </>
  );
}
