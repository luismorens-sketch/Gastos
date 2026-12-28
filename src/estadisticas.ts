import { claveMes, diasDelMes, sumarMeses } from './fechas';
import type { Apunte, Tipo } from './modelo';

export interface Totales {
  gasto: number;
  ingreso: number;
}

const delMes = (apuntes: Apunte[], mes: string) =>
  apuntes.filter((a) => claveMes(new Date(a.fecha)) === mes);

/** Totales del mes; con `hastaDia`, solo los de sus primeros días. */
export function totales(apuntes: Apunte[], mes: string, hastaDia = 31): Totales {
  const t: Totales = { gasto: 0, ingreso: 0 };
  for (const a of delMes(apuntes, mes))
    if (new Date(a.fecha).getDate() <= hastaDia) t[a.tipo] += a.centimos;
  return t;
}

export function porCategoria(apuntes: Apunte[], mes: string, tipo: Tipo) {
  const suma = new Map<string, number>();
  for (const a of delMes(apuntes, mes))
    if (a.tipo === tipo) suma.set(a.categoria, (suma.get(a.categoria) ?? 0) + a.centimos);
  return [...suma]
    .map(([categoria, centimos]) => ({ categoria, centimos }))
    .sort((a, b) => b.centimos - a.centimos);
}

/** Los 12 meses que terminan en `ultimo`. */
export function evolucion(apuntes: Apunte[], ultimo: string) {
  const meses = Array.from({ length: 12 }, (_, i) => ({
    mes: sumarMeses(ultimo, i - 11),
    gasto: 0,
    ingreso: 0,
  }));
  const indice = new Map(meses.map((m) => [m.mes, m]));
  for (const a of apuntes) {
    const m = indice.get(claveMes(new Date(a.fecha)));
    if (m) m[a.tipo] += a.centimos;
  }
  return meses;
}

/** Gasto acumulado al final de cada día, del 1 a `hastaDia`. */
export function acumulado(apuntes: Apunte[], mes: string, hastaDia = diasDelMes(mes)): number[] {
  const dias = Array<number>(hastaDia).fill(0);
  for (const a of delMes(apuntes, mes)) {
    const dia = new Date(a.fecha).getDate();
    if (a.tipo === 'gasto' && dia <= hastaDia) dias[dia - 1] += a.centimos;
  }
  let suma = 0;
  return dias.map((d) => (suma += d));
}

/** Marcas redondas para el eje, de 0 a por lo menos `maximo` (en céntimos). */
export function marcas(maximo: number): number[] {
  if (maximo <= 0) return [0, 10000];
  const bruto = maximo / 3;
  const base = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((k) => k * base).find((p) => p >= bruto)!;
  return Array.from({ length: Math.ceil(maximo / paso) + 1 }, (_, i) => i * paso);
}
