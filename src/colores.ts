import { useSyncExternalStore } from 'react';
import type { Tipo } from './modelo';

export type Modo = 'claro' | 'oscuro';

/** Los elegidos. Sin el oscuro se usa el claro, adaptado; sin ninguno, los de estilos.css. */
export type Colores = Record<Tipo, Partial<Record<Modo, string>>>;

/** Lo que hace falta de un color para que se lea en todas partes. */
export interface Tonos {
  /** Fondo con texto blanco encima. */
  base: string;
  /** Fondo suave, con texto normal encima. */
  tinte: string;
  /** Texto de color, sobre el fondo o sobre el tinte. */
  texto: string;
  /** Barras y líneas de las gráficas. */
  grafica: string;
}

/** Los mismos que en estilos.css (lo comprueba colores.test.ts). */
export const ORIGINALES: Record<Modo, Record<Tipo, Tonos>> = {
  claro: {
    gasto: { base: '#8e1b22', tinte: '#f6e6e4', texto: '#8e1b22', grafica: '#8e1b22' },
    ingreso: { base: '#1f6f50', tinte: '#e0eee7', texto: '#1f6f50', grafica: '#2f9e75' },
  },
  oscuro: {
    gasto: { base: '#861f25', tinte: '#482625', texto: '#e69a94', grafica: '#c44a4a' },
    ingreso: { base: '#1b6146', tinte: '#1f3a2f', texto: '#5fae8d', grafica: '#4cb18e' },
  },
};

export const VARIABLES: Record<keyof Tonos, (t: Tipo) => string> = {
  base: (t) => `--${t}`,
  tinte: (t) => `--tinte-${t}`,
  texto: (t) => `--borde-${t}`,
  grafica: (t) => `--g-${t}`,
};

export const MUESTRAS: [nombre: string, color: string][] = [
  ['Granate', '#8e1b22'],
  ['Rojo', '#c22f2b'],
  ['Terracota', '#a8482c'],
  ['Naranja', '#b8560c'],
  ['Mostaza', '#8c6a08'],
  ['Marrón', '#6b4632'],
  ['Oliva', '#5f6b1f'],
  ['Verde', '#1f6f50'],
  ['Turquesa', '#0f7276'],
  ['Cielo', '#1a78ab'],
  ['Azul', '#1f55a5'],
  ['Marino', '#25386b'],
  ['Índigo', '#4a3f9e'],
  ['Violeta', '#74398f'],
  ['Frambuesa', '#a8265c'],
  ['Vino', '#5a1820'],
  ['Grafito', '#4a4744'],
];

type Lch = [l: number, c: number, h: number];

const lineal = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const canales = (hex: string) => [1, 3, 5].map((i) => lineal(parseInt(hex.slice(i, i + 2), 16) / 255));

function aLch(hex: string): Lch {
  const [r, g, b] = canales(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)];
}

/** Si la pantalla no llega a ese color, le quita viveza hasta que llegue. */
function aHex([L, C, h]: Lch): string {
  for (let c = C; ; c = Math.max(0, c - 0.004)) {
    const [A, B] = [c * Math.cos(h), c * Math.sin(h)];
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (c === 0 || rgb.every((v) => v > -0.0005 && v < 1.0005)) {
      const a255 = (v: number) => Math.round(255 * gamma(Math.min(1, Math.max(0, v))));
      return '#' + rgb.map((v) => a255(v).toString(16).padStart(2, '0')).join('');
    }
  }
}

const luminancia = (hex: string) => {
  const [r, g, b] = canales(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Aclara u oscurece poco a poco hasta que se distinga lo bastante del otro color. */
function ajustar(hex: string, contra: string, minimo: number, paso: number): string {
  let [l, c, h] = aLch(hex);
  let color = hex;
  while (contraste(color, contra) < minimo && l > 0 && l < 1) {
    l += paso;
    color = aHex([l, c, h]);
  }
  return color;
}

const TARJETA_OSCURA = '#27221e';

export function tonosDe(color: string, modo: Modo): Tonos {
  const base = ajustar(color, '#ffffff', 4.6, -0.01);
  const [l, c, h] = aLch(base);
  if (modo === 'claro') {
    const tinte = aHex([0.94, Math.min(c * 0.14, 0.024), h]);
    return { base, tinte, texto: ajustar(base, tinte, 4.6, -0.01), grafica: base };
  }
  const tinte = aHex([0.31, Math.min(c * 0.35, 0.05), h]);
  return {
    // Los muy oscuros no se distinguirían del fondo.
    base: aHex([Math.max(l, 0.36), c, h]),
    tinte,
    texto: ajustar(aHex([0.77, Math.min(c, 0.1), h]), tinte, 4.6, 0.01),
    grafica: ajustar(aHex([Math.max(aLch(color)[0], 0.6), c, h]), TARJETA_OSCURA, 3.1, 0.01),
  };
}

/** Los que se ven, elegidos u originales. */
export function tonos(colores: Colores, tipo: Tipo, modo: Modo): Tonos {
  const { claro, oscuro } = colores[tipo];
  const color = modo === 'claro' ? claro : (oscuro ?? claro);
  return color ? tonosDe(color, modo) : ORIGINALES[modo][tipo];
}

/** El color marcado en la ventana. */
export const elegido = (colores: Colores, tipo: Tipo, modo: Modo): string =>
  (modo === 'oscuro' && colores[tipo].oscuro) || colores[tipo].claro || ORIGINALES.claro[tipo].base;

/** Elegir el que ya tocaba equivale a no elegir ninguno. */
export function conColor(colores: Colores, tipo: Tipo, modo: Modo, color: string): Colores {
  const suyos = { ...colores[tipo] };
  const deSerie = modo === 'claro' ? ORIGINALES.claro[tipo].base : elegido(colores, tipo, 'claro');
  if (color === deSerie) delete suyos[modo];
  else suyos[modo] = color;
  return { ...colores, [tipo]: suyos };
}

/** Si gastos e ingresos costaría distinguirlos, en las gráficas o en los botones. */
export function seParecen(colores: Colores, modo: Modo): boolean {
  const [a, b] = (['gasto', 'ingreso'] as const).map((t) => tonos(colores, t, modo));
  return (['grafica', 'base'] as const).some((cual) => {
    const [[l1, c1, h1], [l2, c2, h2]] = [aLch(a[cual]), aLch(b[cual])];
    return (
      Math.hypot(
        l1 - l2,
        c1 * Math.cos(h1) - c2 * Math.cos(h2),
        c1 * Math.sin(h1) - c2 * Math.sin(h2),
      ) < 0.12
    );
  });
}

const esColor = (v: unknown) => v === undefined || (typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v));

export const sonColores = (v: unknown): v is Colores =>
  typeof v === 'object' &&
  v !== null &&
  (['gasto', 'ingreso'] as const).every((t) => {
    const suyos = (v as Colores)[t];
    return typeof suyos === 'object' && suyos !== null && esColor(suyos.claro) && esColor(suyos.oscuro);
  });

const CLAVE = 'colores';
const NINGUNO: Colores = { gasto: {}, ingreso: {} };

function leerGuardados(): Colores {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
    if (sonColores(v)) return v;
  } catch {
    // Se queda con los originales.
  }
  return NINGUNO;
}

let actuales: Colores | undefined;
const oyentes = new Set<() => void>();

export const colores = (): Colores => (actuales ??= leerGuardados());

export const hayElegidos = (c: Colores) =>
  [c.gasto, c.ingreso].some((x) => Boolean(x.claro || x.oscuro));

/** Pasa los elegidos a las variables de estilos.css. */
export function aplicarColores() {
  const reglas = (modo: Modo) =>
    (['gasto', 'ingreso'] as const)
      .filter((t) => colores()[t].claro || (modo === 'oscuro' && colores()[t].oscuro))
      .flatMap((t) =>
        Object.entries(tonos(colores(), t, modo)).map(
          ([cual, color]) => `${VARIABLES[cual as keyof Tonos](t)}:${color}`,
        ),
      )
      .join(';');
  let hoja = document.getElementById('colores');
  if (!hoja) {
    hoja = document.createElement('style');
    hoja.id = 'colores';
    document.head.append(hoja);
  }
  // Las dos con :root:root: ganan a estilos.css sin depender del orden.
  hoja.textContent = `:root:root{${reglas('claro')}}@media (prefers-color-scheme:dark){:root:root{${reglas('oscuro')}}}`;
}

export function guardarColores(nuevos: Colores = NINGUNO) {
  actuales = nuevos;
  aplicarColores();
  oyentes.forEach((avisar) => avisar());
  localStorage.setItem(CLAVE, JSON.stringify(nuevos));
}

/** Los de una copia solo se usan si aquí no se ha elegido ninguno. */
export function recuperarColores(deLaCopia?: Colores) {
  if (deLaCopia && !hayElegidos(colores())) guardarColores(deLaCopia);
}

export const useColores = () =>
  useSyncExternalStore((avisar) => {
    oyentes.add(avisar);
    return () => oyentes.delete(avisar);
  }, colores);
