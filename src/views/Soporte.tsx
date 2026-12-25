import { Check, Copy, Download, Mail } from 'lucide-react';
import { useState } from 'react';
import { ElegirTema } from '../components/Menu.tsx';
import { Cabecera, Desplegable, EnlaceExterno, Opciones } from '../components/ui.tsx';
import { AUTOR, CORREO, GITHUB, NOMBRE, PROFESION } from '../config.ts';
import { mercado } from '../datos/index.ts';
import { copiar, esApple, instalada } from '../descargar.ts';
import { instalar, useInstalable } from '../instalar.ts';
import { fechaLarga } from '../lib/formato.ts';

const escribir = (asunto: string, cuerpo = '') => `mailto:${CORREO}?subject=${encodeURIComponent(`${NOMBRE}: ${asunto}`)}${cuerpo && `&body=${encodeURIComponent(cuerpo)}`}`;
const MOTIVOS = [
  { texto: 'He encontrado un fallo', enlace: () => escribir('he encontrado un fallo', `Qué ha pasado:\r\n\r\n\r\nQué esperabas ver:\r\n\r\n\r\nMóvil u ordenador (nos ayuda a repetirlo):\r\n${navigator.userAgent}\r\n`) },
  { texto: 'Un dato no es correcto', enlace: () => escribir('un dato no es correcto', 'Qué dato y dónde aparece:\r\n\r\n\r\nQué debería poner, y de dónde sale:\r\n\r\n') },
  { texto: 'Tengo una idea', enlace: () => escribir('tengo una idea') },
];

type Aparato = 'iphone' | 'android' | 'ordenador';
const PASOS: Record<Aparato, string[]> = {
  iphone: ['Abre esta web en Safari.', 'Toca el botón de compartir, un cuadrado con una flecha hacia arriba. Si no lo ves, está dentro del botón «…».', 'Elige «Añadir a pantalla de inicio» y confirma.'],
  android: ['Abre esta web en Chrome.', 'Toca los tres puntos de arriba a la derecha.', 'Elige «Instalar aplicación» o «Añadir a pantalla de inicio» y confirma.'],
  ordenador: ['Abre esta web en Chrome o en Edge.', 'Pulsa el icono de instalar, al final de la barra de direcciones.', 'En un Mac con Safari: menú Archivo, «Añadir al Dock».'],
};

function Instalacion() {
  const instalable = useInstalable();
  const [aparato, setAparato] = useState<Aparato>(esApple ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : 'ordenador');
  return (
    <section id="instalar" className="mt-12 scroll-mt-6">
      <h2>Tenerla como una aplicación</h2>
      <p className="mt-2 max-w-[68ch] text-tinta-2">Gratis y sin pasar por ninguna tienda. Se abre a pantalla completa y funciona sin conexión. De «Mercado» guarda las zonas que ya hayas mirado, sin el dibujo de las calles.</p>
      <div className="panel mt-4 p-5 sm:p-6">
        {instalada() ? <p className="flex items-center gap-2 font-semibold"><Check aria-hidden className="size-5 text-bien" />Ya la estás usando instalada.</p> : (
          <>
            {instalable && <button type="button" className="boton boton-marca mb-6" onClick={() => void instalar()}><Download aria-hidden className="size-5" />Instalar {NOMBRE}</button>}
            <div className="max-w-md"><Opciones oculta etiqueta="Aparato" valor={aparato} opciones={[{ valor: 'iphone', texto: 'iPhone o iPad' }, { valor: 'android', texto: 'Android' }, { valor: 'ordenador', texto: 'Ordenador' }]} onCambio={setAparato} /></div>
            <ol className="mt-4 list-decimal space-y-2 pl-6">{PASOS[aparato].map((p) => <li key={p} className="max-w-[60ch] pl-1">{p}</li>)}</ol>
          </>
        )}
      </div>
    </section>
  );
}

export function Soporte() {
  const [copiado, setCopiado] = useState<boolean>();
  return (
    <>
      <Cabecera titulo="Soporte">Quién hace {NOMBRE} y cómo escribirle.</Cabecera>

      <section className="panel grid gap-x-12 gap-y-8 p-5 sm:p-8 lg:grid-cols-[2fr_3fr]">
        <div>
          <h2>{AUTOR}</h2>
          <p className="mt-1 text-tinta-2">{PROFESION}</p>
          <p className="mt-4 max-w-[48ch]">{NOMBRE} es un proyecto personal: gratis, sin publicidad y sin relación con ningún banco.</p>
          <p className="mt-4"><EnlaceExterno href={GITHUB}>Otros proyectos en GitHub</EnlaceExterno></p>
        </div>
        <div>
          <h3>Escríbeme</h3>
          <p className="mt-2">Se agradece cualquier fallo, duda o idea.</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <a className="enlace break-all text-[1.15rem]" href={escribir('')}>{CORREO}</a>
            <button type="button" className="boton boton-mini" onClick={() => void copiar(CORREO).then(setCopiado)}>{copiado ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}{copiado ? 'Copiado' : 'Copiar'}</button>
          </div>
          <p role="status" className="text-[0.95rem]">{copiado === false && 'El navegador no deja copiar: mantén pulsado el correo para copiarlo.'}</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {MOTIVOS.map((m) => <li key={m.texto}><a className="boton" href={m.enlace()}><Mail aria-hidden className="size-5" />{m.texto}</a></li>)}
          </ul>
        </div>
      </section>

      <Instalacion />

      <section className="mt-12">
        <h2>Claro u oscuro</h2>
        <p className="mt-2 max-w-[68ch] text-tinta-2">También se cambia arriba, con el sol y la luna. En automático se usa el que tenga puesto tu dispositivo.</p>
        <div className="panel mt-4 max-w-xl p-5"><ElegirTema /></div>
      </section>

      <section className="mt-12">
        <h2>Preguntas frecuentes</h2>
        <div className="panel mt-4 divide-y divide-linea px-5">
          <div className="py-4"><Desplegable titulo="El banco me da otra cuota u otra TAE">
            <div className="prosa">
              <p>Casi siempre falta un producto, una comisión o una rebaja. En <a className="enlace" href="#/simulador">Simular</a>, escribe la oferta tal como te la dan y usa «¿Tienes una oferta en firme?»: te dice si las cuentas cuadran. En <a className="enlace" href="#/comprobacion">Cómo se calcula</a> están las fórmulas.</p>
            </div>
          </Desplegable></div>
          <div className="py-4"><Desplegable titulo="¿Quién ve lo que escribo?">
            <div className="prosa">
              <p>Los datos de tu hipoteca, nadie: los cálculos se hacen en tu dispositivo y no hay registro. Si cambias de móvil o borras los datos del navegador, se pierde lo guardado: copia antes el enlace de tu simulación.</p>
              <p>En <a className="enlace" href="#/mercado">Mercado</a>, la calle que buscas se envía al Instituto Geográfico Nacional, que es quien la encuentra. Más en <a className="enlace" href="#/legal">Aviso legal y privacidad</a>.</p>
            </div>
          </Desplegable></div>
          <div className="py-4"><Desplegable titulo="¿Cada cuánto se actualizan los datos?">
            <div className="prosa">
              <p>La web busca datos nuevos cada mañana. El Euríbor sale cada mes; los precios de compra, cada tres meses; los de alquiler y los de los barrios, una vez al año. Las ofertas de los bancos y los impuestos se revisan a mano. Última actualización del Euríbor: {fechaLarga(mercado.actualizado)}.</p>
            </div>
          </Desplegable></div>
          <div className="py-4"><Desplegable titulo="¿Me puedes decir qué hipoteca elegir?">
            <div className="prosa">
              <p>No. La web enseña y calcula, pero no conoce tu situación ni da consejos financieros. Para decidir, habla con tu banco, con el notario (te asesora gratis antes de firmar) o con un profesional independiente.</p>
            </div>
          </Desplegable></div>
        </div>
      </section>
    </>
  );
}
