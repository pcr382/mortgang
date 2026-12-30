import { Component, type ReactNode } from 'react';

/** Si algo falla al pintar, muestra una salida en lugar de una página en blanco. */
export class Fallo extends Component<{ children: ReactNode }, { roto: boolean }> {
  state = { roto: false };

  static getDerivedStateFromError() {
    return { roto: true };
  }

  render() {
    if (!this.state.roto) return this.props.children;
    return (
      <main className="mx-auto max-w-xl px-4 py-20">
        <h1>Algo ha fallado</h1>
        <p className="mt-4">Prueba a recargar la página. Si sigue igual, borra lo guardado y empieza de cero.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className="boton boton-marca" onClick={() => location.reload()}>Recargar</button>
          <button type="button" className="boton" onClick={() => {
            try { localStorage.removeItem('hipotecas:caso'); localStorage.removeItem('hipotecas:guardados'); sessionStorage.clear(); } catch { /* nada que borrar */ }
            location.assign(location.pathname);
          }}>Borrar y empezar de cero</button>
        </div>
      </main>
    );
  }
}
