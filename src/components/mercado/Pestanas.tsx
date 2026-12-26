// Las dos partes de «Mercado»: precios por zona y la ficha de un piso concreto
const PARTES = [{ ruta: 'mercado', texto: 'Precios por zona' }, { ruta: 'piso', texto: 'Este piso' }] as const;

export function Pestanas({ actual }: { actual: (typeof PARTES)[number]['ruta'] }) {
  return (
    <nav aria-label="Partes de Mercado" className="no-imprimir -mt-2 mb-6 flex max-w-md rounded-[10px] bg-hundido p-1">
      {PARTES.map((p) => (
        <a key={p.ruta} href={`#/${p.ruta}`} aria-current={p.ruta === actual ? 'page' : undefined}
          className="flex min-h-10 flex-1 items-center justify-center rounded-[7px] px-2 text-center font-semibold leading-tight text-tinta-2 hover:text-tinta aria-[current]:bg-elegido aria-[current]:text-tinta aria-[current]:shadow-sm">{p.texto}</a>
      ))}
    </nav>
  );
}
