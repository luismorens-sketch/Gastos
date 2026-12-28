export type Tipo = 'gasto' | 'ingreso';

export interface Apunte {
  id: string;
  tipo: Tipo;
  /** Importe en céntimos de euro, siempre positivo. */
  centimos: number;
  /** Momento del apunte, en ISO 8601. */
  fecha: string;
  categoria: string;
  /** Texto libre de la categoría Otros. */
  detalle?: string;
  pago: string;
  nota?: string;
}

export const OTROS = 'Otros';

export const CATEGORIAS: Record<Tipo, string[]> = {
  gasto: ['Gastos Casa (Ordinarios)', 'Gastos Casa (Extraordinarios)', 'Inversiones', 'Ocio', OTROS],
  ingreso: ['Nómina', 'Inversiones', 'Regalos', 'Bonus', 'Devoluciones', OTROS],
};

export const PAGOS: Record<Tipo, string[]> = {
  gasto: ['Tarjeta', 'Efectivo', 'Bizum'],
  ingreso: ['Banco', 'Efectivo', 'Bizum'],
};

export const nombre = (a: Apunte) => (a.detalle ? `${a.categoria}: ${a.detalle}` : a.categoria);

export const conSigno = (a: Apunte) => (a.tipo === 'gasto' ? -a.centimos : a.centimos);
