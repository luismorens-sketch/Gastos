import { propias, sonCategorias, type Categorias } from './categorias';
import { sonColores, type Colores } from './colores';
import { claveDia } from './fechas';
import { sonIconos, type Iconos } from './iconos';
import type { Apunte } from './modelo';

const VERSION = 1;

export const crearCopia = (
  apuntes: Apunte[],
  categorias: Categorias,
  iconos: Iconos,
  colores: Colores,
  ahora = new Date(),
): File =>
  new File(
    [
      JSON.stringify({
        app: 'gastos',
        version: VERSION,
        creada: ahora.toISOString(),
        categorias: propias(categorias),
        iconos,
        colores,
        apuntes,
      }),
    ],
    `gastos-copia-${claveDia(ahora)}.json`,
    { type: 'application/json' },
  );

const esFecha = (v: unknown): v is string =>
  typeof v === 'string' && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v;

const esTextoOpcional = (v: unknown) => v === undefined || typeof v === 'string';

function esApunte(v: unknown): v is Apunte {
  if (typeof v !== 'object' || v === null) return false;
  const a = v as Record<string, unknown>;
  return (
    typeof a.id === 'string' &&
    a.id !== '' &&
    (a.tipo === 'gasto' || a.tipo === 'ingreso') &&
    Number.isSafeInteger(a.centimos) &&
    (a.centimos as number) > 0 &&
    esFecha(a.fecha) &&
    typeof a.categoria === 'string' &&
    a.categoria !== '' &&
    (a.creado === undefined || esFecha(a.creado)) &&
    [a.detalle, a.nota, a.pago].every(esTextoOpcional)
  );
}

/** Las copias son lo único que se importa en JSON. */
export const esJson = (principio: string) => /^\s*[{[]/.test(principio);

export interface Copia {
  creada: string;
  apuntes: Apunte[];
  /** Las primeras copias no las llevan. */
  categorias?: Categorias;
  iconos?: Iconos;
  colores?: Colores;
}

/** Falla si el archivo no es una copia entera y válida: nunca se recupera a medias. */
export function leerCopia(texto: string): Copia {
  const copia = JSON.parse(texto);
  if (
    copia?.app !== 'gastos' ||
    copia.version !== VERSION ||
    !esFecha(copia.creada) ||
    !Array.isArray(copia.apuntes) ||
    !copia.apuntes.every(esApunte)
  ) {
    throw new Error('No es una copia de seguridad válida');
  }
  return {
    creada: copia.creada,
    apuntes: copia.apuntes,
    // Unas categorías dañadas no impiden recuperar los apuntes.
    categorias: sonCategorias(copia.categorias) ? copia.categorias : undefined,
    iconos: sonIconos(copia.iconos) ? copia.iconos : undefined,
    colores: sonColores(copia.colores) ? copia.colores : undefined,
  };
}

/** Los de la copia que no están ya. Los que están se dejan como están, aunque hayan cambiado. */
export function faltan(copia: Apunte[], actuales: Apunte[]): Apunte[] {
  const ids = new Set(actuales.map((a) => a.id));
  return copia.filter((a) => !ids.has(a.id));
}
