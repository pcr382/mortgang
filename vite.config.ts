import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Escribe /sw.js con la lista de ficheros de esta versión, para que la web funcione sin conexión. */
function sinConexion(): Plugin {
  return {
    name: 'sin-conexion',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, ficheros) {
        // Las letras que no usa el español se descargan solo si hacen falta
        const lista = Object.keys(ficheros).filter((f) => f.startsWith('assets/') && !/-(latin-ext|vietnamese)-/.test(f)).map((f) => `/${f}`).sort();
        const codigo = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8');
        const version = createHash('sha256').update(codigo + lista.join()).digest('hex').slice(0, 12);
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const VERSION = '${version}';\nconst FICHEROS = ${JSON.stringify(lista)};\n${codigo}` });
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), sinConexion()],
});
