import { useState } from 'react';
import { Cabecera } from '../components/ui.tsx';
import { AUTOR } from '../config.ts';

export function Legal() {
  const [borrado, setBorrado] = useState(false);
  return (
    <>
      <Cabecera titulo="Aviso legal y privacidad" />
      <div className="prosa space-y-10">
        <section>
          <h2>Es una web para aprender</h2>
          <p>Los resultados son simulaciones con los datos que escribes. No son una oferta, ni asesoramiento financiero, legal o fiscal, ni sustituyen los documentos de tu banco (la FEIN y el contrato son los que valen).</p>
          <p>Ponemos cuidado en que todo sea correcto, pero puede haber errores o datos que hayan cambiado. Antes de tomar una decisión, confírmala con tu banco, con el notario o con un profesional independiente. No nos hacemos responsables de las decisiones que tomes basándote en esta web.</p>
        </section>
        <section>
          <h2>Sin intereses detrás</h2>
          <p>Es un proyecto personal de {AUTOR}, sin ánimo de lucro. En <a className="enlace" href="#/soporte">Soporte</a> está cómo contactar.</p>
          <p>No hay publicidad, ni enlaces de pago, ni comisiones. No tenemos relación con ningún banco, comparador u organismo de los que aparecen; sus nombres se usan solo para identificar los datos.</p>
        </section>
        <section>
          <h2>Los datos de tu hipoteca no salen de tu dispositivo</h2>
          <p>No hay registro, cookies ni herramientas de seguimiento. Todo se calcula en tu navegador, y ahí se guardan tu simulación, las que decides comparar y el tema de color. Si copias un enlace para compartir, lleva dentro los datos de esa simulación: quien lo tenga puede verlos.</p>
          <p>Como en cualquier web, la empresa que la aloja (Cloudflare) recibe tu dirección IP para poder enviarte la página.</p>
          <p>Solo «Mercado» pide cosas a otra web: el fondo del mapa y el buscador de calles son del Instituto Geográfico Nacional, un organismo público. Para responder, recibe tu dirección IP, la zona del mapa que miras o tocas y la calle que escribes. «Mi ubicación» solo funciona si das permiso: envía ese punto al mismo buscador para saber la calle, y no lo guardamos. Nada de esto lleva los datos de tu hipoteca.</p>
          <p>Si nos escribes un correo, lo usamos solo para contestarte.</p>
          <button type="button" className="boton mt-4" onClick={() => {
            try { for (const k of Object.keys(localStorage)) if (k.startsWith('hipotecas:')) localStorage.removeItem(k); } catch { /* nada que borrar */ }
            setBorrado(true);
            setTimeout(() => location.assign(location.pathname), 900);
          }}>Borrar lo guardado en este navegador</button>
          <p role="status" className="min-h-6">{borrado && 'Borrado. Recargando…'}</p>
        </section>
        <section>
          <h2>Datos oficiales</h2>
          <p>Los datos del Banco Central Europeo, el INE, el Banco de España, el Ministerio de Vivienda y Agenda Urbana, el Ministerio de Transportes y Movilidad Sostenible y el Instituto Geográfico Nacional se reproducen citando la fuente y sin alterar las cifras. Los cálculos hechos a partir de ellos (importes medios, comparaciones, la media de una calle) son nuestros y esos organismos no los avalan.</p>
          <p>Mapas y callejero: CartoCiudad, CC BY 4.0, Instituto Geográfico Nacional (scne.es). Indicadores Urbanos y límites de municipios, barrios y secciones: INE, CC BY 4.0.</p>
        </section>
      </div>
    </>
  );
}
