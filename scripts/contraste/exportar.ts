// Genera casos al azar y lo que calcula la web para cada uno
import fs from 'node:fs';
import path from 'node:path';
const R = path.resolve(import.meta.dirname, '../..').replaceAll('\\', '/');
const imp = (p: string) => import(`file:///${R}/src/lib/${p}`);
const m = await imp('motor.ts'); const e = await imp('estrategias.ts'); const i = await imp('impuestos.ts'); const c = await imp('capacidad.ts');
let s = 20261225;
const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
const ent = (a: number, b: number) => Math.floor(a + rnd() * (b - a + 1));
const dec = (a: number, b: number) => Math.round((a + rnd() * (b - a)) * 100) / 100;
const de = <T,>(xs: T[]): T => xs[ent(0, xs.length - 1)];
const hip = (): any => {
  const tipo = de(['fija', 'mixta', 'variable']); const meses = ent(5, 40) * 12;
  return { tipo, capital: de([ent(20, 900) * 1000, dec(20000, 900000)]), meses, tin: dec(0, 6), mesesIniciales: tipo === 'fija' ? 0 : tipo === 'mixta' ? ent(12, 180) : de([0, 6, 12, 36]),
    ...(rnd() < 0.25 && { mesesCarencia: ent(1, 36) }), diferencial: dec(0.2, 2), revisionMeses: de([6, 12]), comisionApertura: de([0, 0, 0.5, 1]), comisionAmortFijo: de([0, 0.5, 2]), comisionAmortVariable: de([0, 0.15, 0.25]), mesesComisionVariable: de([36, 60]), tasacion: ent(0, 500),
    vinculaciones: rnd() < 0.5 ? [] : [{ id: 'a', nombre: 'a', bonificacion: dec(0, 0.6), costeAnual: ent(0, 900), ...(rnd() < 0.4 && { pagoUnico: ent(100, 6000) }), activa: rnd() < 0.8 }, { id: 'b', nombre: 'b', bonificacion: dec(0, 0.5), costeAnual: ent(0, 500), activa: rnd() < 0.8 }], amortizaciones: [] };
};
const amort = (n: number) => Array.from({ length: n }, (_, k) => { const cada = de([0, 1, 12]); const mes = ent(1, 96); return { id: 'x' + k, importe: cada === 1 ? ent(50, 900) : ent(500, 30000), mes, cadaMeses: cada, modo: de(['plazo', 'cuota']), ...(cada && rnd() < 0.3 && { hastaMes: mes + ent(1, 8) * 12 - 1 }) }; });
const eur = Array.from({ length: 600 }, () => 0); { let v = 2.5; for (let k = 0; k < 600; k++) { v = Math.max(-0.5, Math.min(6, v + (rnd() - 0.5) * 0.4)); eur[k] = Math.round(v * 1000) / 1000; } }
const E = (mes: number) => eur[Math.min(mes, 600) - 1];
const casos: any[] = [];
for (let n = 0; n < 3000; n++) {
  const h = hip(); h.amortizaciones = n % 3 ? amort(ent(1, 3)) : [];
  if (n % 7 === 0) h.amortizaciones = [{ id: 't', importe: Math.round(h.capital / h.meses * (1.2 + rnd() * 3)) + 200, mes: ent(1, 24), cadaMeses: 1, modo: de(['plazo', 'cuota']), total: true }];
  const r = m.simular(h, E);
  casos.push({ h, r: { ...r, filas: undefined }, filas: n < 400 ? r.filas : undefined, tae: m.tae(h, E) });
}
const planes: any[] = []; for (let n = 0; n < 120; n++) { const h = hip(); delete h.mesesCarencia; const meta = ent(2, 15) * 12; const p = e.presupuestoParaTerminar(h, E, meta); if (p) planes.push({ h, meta, mensual: p.mensual, coste: p.resultado.coste }); }
const ahorro: any[] = []; for (let n = 0; n < 200; n++) { const h = hip(); delete h.mesesCarencia; h.vinculaciones = []; const x = { extra: ent(50, 1500), rentabilidad: dec(0, 6), impuesto: de([0, 19, 21]), anios: Math.min(h.meses / 12, ent(1, 20)), deduccion: de([0, 0, 1, 2]) }; const r = e.amortizarOAhorrar({ hipoteca: h, euribor: E, ...x }); const u = (o: any) => o && { neto: o.neto.at(-1), ahorro: o.ahorro, deuda: o.deuda, devuelto: o.devuelto }; ahorro.push({ h, ...x, amortizar: u(r.amortizar), guardar: u(r.guardar), esperar: u(r.esperar), equilibrio: r.equilibrio }); }
const cambios: any[] = []; for (let n = 0; n < 200; n++) { const actual = hip(); const nueva = hip(); const x = { comision: de([0, 0.05, 0.15, 2]), gastos: ent(0, 2500) }; const r = e.valorarCambio({ actual, nueva, euribor: E, ...x }); cambios.push({ actual, nueva, ...x, ahorro: r.ahorro, gastosT: r.gastos, recuperas: r.recuperas }); }
const productos: any[] = []; for (let n = 0; n < 200; n++) { const h = hip(); h.amortizaciones = n % 3 ? [] : amort(1); h.vinculaciones = [{ id: 'a', nombre: 'a', bonificacion: dec(0, 0.8), costeAnual: de([0, ent(50, 600)]), pagoUnico: de([0, ent(300, 6000)]), activa: true }, { id: 'b', nombre: 'b', bonificacion: dec(0, 0.4), costeAnual: ent(0, 400), activa: rnd() < 0.5 }]; productos.push({ h, sale: m.valorarVinculacion(h, 'a', E) }); }
const itp = i.COMUNIDADES.flatMap((k: any) => [60000, 150000, 250000, 300000, 300001, 400000, 480000, 620000, 1000000, 1400000, 2500000].flatMap((p) => [false, true].map((o) => ({ id: k.id, precio: p, obra: o, sale: i.impuestoCompra(k, p, o) }))));
const cap: any[] = []; for (let n = 0; n < 300; n++) { const k = de(i.COMUNIDADES) as any; const x = { ingresos: ent(900, 9000), deudas: de([0, 0, ent(50, 800)]), ahorro: ent(5, 400) * 1000, meses: ent(10, 40) * 12, tin: dec(0.5, 6), esfuerzo: de([30, 35, 40]), ltv: de([70, 80, 90]), obraNueva: rnd() < 0.5, tasacion: 350 }; cap.push({ ...x, comunidad: k.id, sale: c.capacidad({ ...x, comunidad: k }) }); }
fs.writeFileSync(path.join(import.meta.dirname, 'casos.json'), JSON.stringify({ eur, casos, planes, ahorro, cambios, productos, itp, cap }));
console.log(casos.length, planes.length, ahorro.length, cambios.length, productos.length, itp.length, cap.length);
