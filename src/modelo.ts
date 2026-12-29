export type Tipo = 'gasto' | 'ingreso';

export interface Apunte {
  id: string;
  tipo: Tipo;
  /** Importe en céntimos de euro, siempre positivo. */
  centimos: number;
  /** Día del gasto o ingreso, en ISO 8601. La hora solo sirve para ordenar dentro del día. */
  fecha: string;
  categoria: string;
  /** Texto libre de la categoría Otros. */
  detalle?: string;
  /** Cuándo se metió en la app. Falta en los importados y en los de las primeras versiones. */
  creado?: string;
  /** Ya no se usa; se conserva en los apuntes antiguos que lo tienen. */
  pago?: string;
  nota?: string;
}

export const OTROS = 'Otros';

/** Las de partida. Las que valen son las de categorias.ts, que se pueden cambiar. */
export const CATEGORIAS: Record<Tipo, string[]> = {
  gasto: ['Gastos Casa (Ordinarios)', 'Gastos Casa (Extraordinarios)', 'Inversiones', 'Ocio', OTROS],
  ingreso: ['Nómina', 'Inversiones', 'Regalos', 'Bonus', 'Devoluciones', OTROS],
};

export const nombre = (a: Apunte) => (a.detalle ? `${a.categoria}: ${a.detalle}` : a.categoria);

/** "Gastos Casa (Ordinarios)": lo del paréntesis final va aparte, debajo y más pequeño. */
export const partes = (categoria: string): { principal: string; parentesis?: string } => {
  const [, principal, parentesis] = /^(.+?)(?: (\(.+\)))?$/.exec(categoria) ?? ['', categoria];
  return { principal, parentesis };
};

export const cuantos = (n: number) => `${n} ${n === 1 ? 'apunte' : 'apuntes'}`;

export const conSigno = (a: Apunte) => (a.tipo === 'gasto' ? -a.centimos : a.centimos);

/** Sin texto nuevo, los que ya eran de Otros conservan el suyo. */
export const conCategoria = (a: Apunte, categoria: string, detalle = ''): Apunte => ({
  ...a,
  categoria,
  detalle: categoria === OTROS ? detalle.trim() || a.detalle : undefined,
});

/** El último metido en la app, que no siempre es el de fecha más reciente. */
export const ultimoMetido = (apuntes: Apunte[]): Apunte | undefined => {
  const momento = (a: Apunte) => a.creado ?? a.fecha;
  return apuntes.reduce<Apunte | undefined>(
    (u, a) => (u && momento(u) >= momento(a) ? u : a),
    undefined,
  );
};
