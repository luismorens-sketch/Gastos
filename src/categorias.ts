import { useSyncExternalStore } from 'react';
import { CATEGORIAS, conCategoria, OTROS, type Apunte, type Tipo } from './modelo';

/** Las que ha elegido el usuario, en su orden. Otros no se guarda: siempre va al final. */
export type Categorias = Record<Tipo, string[]>;

const CLAVE = 'categorias';
/** Con Otros son nueve: tres filas de tres, lo que cabe en Apuntar sin desplazar. */
export const MAXIMO = 8;
export const LARGO = 30;

/** Para comparar nombres sin mirar tildes ni mayúsculas. */
export const llano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

const esLista = (v: unknown): v is string[] =>
  Array.isArray(v) &&
  v.length <= MAXIMO &&
  v.every((c) => typeof c === 'string' && c.trim() !== '' && c.length <= LARGO) &&
  new Set([OTROS, ...v].map(llano)).size === v.length + 1;

export const sonCategorias = (v: unknown): v is Categorias =>
  typeof v === 'object' &&
  v !== null &&
  esLista((v as Categorias).gasto) &&
  esLista((v as Categorias).ingreso);

function leerGuardadas(): Categorias | undefined {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
    return sonCategorias(v) ? { gasto: v.gasto, ingreso: v.ingreso } : undefined;
  } catch {
    return undefined;
  }
}

const conOtros = ({ gasto, ingreso }: Categorias): Categorias => ({
  gasto: [...gasto, OTROS],
  ingreso: [...ingreso, OTROS],
});

let actuales: Categorias | undefined;
const oyentes = new Set<() => void>();

/** Las de la app, con Otros al final. */
export function categorias(): Categorias {
  const guardadas = actuales ? undefined : leerGuardadas();
  return (actuales ??= guardadas ? conOtros(guardadas) : CATEGORIAS);
}

export const useCategorias = () =>
  useSyncExternalStore((avisar) => {
    oyentes.add(avisar);
    return () => oyentes.delete(avisar);
  }, categorias);

/** Sin Otros, como se guardan y como van en la copia. */
export const propias = ({ gasto, ingreso }: Categorias): Categorias => ({
  gasto: gasto.filter((c) => c !== OTROS),
  ingreso: ingreso.filter((c) => c !== OTROS),
});

export function guardarCategorias(nuevas: Categorias) {
  const guardables = propias(nuevas);
  localStorage.setItem(CLAVE, JSON.stringify(guardables));
  actuales = conOtros(guardables);
  oyentes.forEach((avisar) => avisar());
}

/** Las de una copia solo se usan si aquí no se han cambiado: no pisan las de este iPhone. */
export function recuperarCategorias(deLaCopia?: Categorias) {
  if (deLaCopia && !leerGuardadas()) guardarCategorias(deLaCopia);
}

export const limpiarNombre = (nombre: string) => nombre.replace(/\s+/g, ' ').trim();

/** Qué le pasa a un nombre nuevo, o undefined si vale. `actual` es el que se está cambiando. */
export function problemaDe(nombre: string, lista: string[], actual?: string): string | undefined {
  if (!nombre) return 'Escribe un nombre.';
  if (nombre.length > LARGO) return `Como mucho, ${LARGO} letras.`;
  const otra = lista.find((c) => c !== actual && llano(c) === llano(nombre));
  return otra && `Ya tienes «${otra}».`;
}

/** Los apuntes que hay que cambiar para que los de una categoría pasen a llamarse de otra forma. */
export const renombrados = (apuntes: Apunte[], tipo: Tipo, de: string, a: string): Apunte[] =>
  apuntes
    .filter((x) => x.tipo === tipo && x.categoria === de)
    // En Otros se conserva el nombre antiguo como texto, para no perder de qué era.
    .map((x) => conCategoria(x, a, de));
