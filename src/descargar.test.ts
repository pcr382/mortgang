import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escribirTabla } from './descargar.ts';

test('la tabla se abre bien en Excel', () => {
  assert.equal(escribirTabla([['Mes', 'Cuota (€)'], ['enero de 2027', 1234.5678], ['x', undefined, 0, -3.1]]), '\uFEFFMes;Cuota (€)\r\nenero de 2027;1234,568\r\nx;;0;-3,1\r\n');
  assert.equal(escribirTabla([['Banco «A»; B', 'dice "hola"', 'dos\nlíneas']]), '\uFEFF"Banco «A»; B";"dice ""hola""";"dos\nlíneas"\r\n');
  // Un nombre escrito por alguien no puede acabar siendo una fórmula
  assert.equal(escribirTabla([['=HYPERLINK("http://x")', '+34', '-', '@a', 'normal']]), '\uFEFF"\'=HYPERLINK(""http://x"")";\'+34;\'-;\'@a;normal\r\n');
});
