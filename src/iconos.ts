import { useSyncExternalStore } from 'react';
import { llano } from './categorias';
import { OTROS, type Tipo } from './modelo';

/** Los que ha elegido el usuario, por nombre de categoría. Las demás llevan el sugerido. */
export type Iconos = Record<Tipo, Record<string, string>>;

const CLAVE = 'iconos';

export const CATALOGO: { grupo: string; iconos: string[] }[] = [
  { grupo: 'Casa', iconos: ['🏠', '🛠️', '💡', '💧', '🔥', '📶', '🛋️', '🛏️', '🧹', '🧺', '🌱', '🔑'] },
  { grupo: 'Comida', iconos: ['🛒', '🍽️', '🍔', '🍕', '🥐', '☕', '🍺', '🍷', '🍎', '🥩', '🍣', '🍦'] },
  { grupo: 'Transporte', iconos: ['🚗', '⛽', '🚌', '🚇', '🚕', '🚲', '🏍️', '🅿️', '🚆', '✈️', '⛵', '🔧'] },
  { grupo: 'Ocio y viajes', iconos: ['🎉', '🎬', '🎵', '🎮', '📚', '🎨', '🎟️', '🏖️', '🏔️', '🏨', '🧳', '📷'] },
  { grupo: 'Deporte y salud', iconos: ['⚽', '🎾', '🏋️', '🏃', '🏊', '⛳', '💊', '🏥', '🦷', '👓', '💇', '🧴'] },
  { grupo: 'Familia y compras', iconos: ['👶', '🎓', '🐶', '🐱', '❤️', '🎂', '🎁', '👕', '👟', '💍', '📱', '💻'] },
  { grupo: 'Dinero y trabajo', iconos: ['💼', '💶', '💳', '🏦', '📈', '🐷', '🏆', '🧾', '🛡️', '⚖️', '📺', '📦'] },
  { grupo: 'Más', iconos: ['⭐', '🏷️', '📌', '🔔', '☀️', '❄️', '🌍', '🙏', '🎄', '🚬', '🎲', '❓'] },
];

/** De lo más concreto a lo más general: vale la primera que coincida. */
const SUGERENCIAS: [RegExp, string][] = [
  [/extraordinari|reforma|obras?\b|reparaci|bricolaje/, '🛠️'],
  [/hotel|alojamiento/, '🏨'],
  [/\bluz|electric/, '💡'],
  [/\bagua\b/, '💧'],
  [/\bgas\b|calefacc/, '🔥'],
  [/internet|wifi|fibra/, '📶'],
  [/gasolin|combustible|diesel/, '⛽'],
  [/super\b|supermercad|compra|mercado|alimenta/, '🛒'],
  [/cafe|desayun/, '☕'],
  [/\bbar(es)?\b|cervez|copas/, '🍺'],
  [/restauran|comida|cena|comer/, '🍽️'],
  [/parking|aparcamiento/, '🅿️'],
  [/taxi|uber|cabify/, '🚕'],
  [/metro\b|tranvia/, '🚇'],
  [/\btren/, '🚆'],
  [/moto\b/, '🏍️'],
  [/bici/, '🚲'],
  [/taller/, '🔧'],
  [/coche|\bauto|vehiculo/, '🚗'],
  [/transporte|autobus|\bbus\b/, '🚌'],
  [/viaje|vuelo|avion/, '✈️'],
  [/vacacion|playa/, '🏖️'],
  [/cine|teatro/, '🎬'],
  [/music|concierto|spotify/, '🎵'],
  [/juego|videojueg/, '🎮'],
  [/libro|lectura/, '📚'],
  [/suscripci|netflix|\btv\b|television/, '📺'],
  [/gimnasio|\bgym/, '🏋️'],
  [/padel|tenis/, '🎾'],
  [/deporte|futbol/, '⚽'],
  [/dentista/, '🦷'],
  [/medico|hospital/, '🏥'],
  [/salud|farmacia|medicina/, '💊'],
  [/peluquer|belleza/, '💇'],
  [/hij[oa]s?\b|bebe|nin[oa]s?\b|guarderia/, '👶'],
  [/colegio|estudio|curso|formacion|universidad|educaci/, '🎓'],
  [/mascota|perr|veterinari/, '🐶'],
  [/gato/, '🐱'],
  [/cumple/, '🎂'],
  [/regal/, '🎁'],
  [/ropa|moda/, '👕'],
  [/zapat|calzado/, '👟'],
  [/movil|telefon/, '📱'],
  [/ordenador|informatic|tecnolog/, '💻'],
  [/seguro/, '🛡️'],
  [/impuesto|hacienda|multa/, '⚖️'],
  [/devoluci|factura|reembols/, '🧾'],
  [/inversi|bolsa|accion|fondo|dividend|cripto/, '📈'],
  [/ahorro/, '🐷'],
  [/banco|hipoteca|prestamo|interes/, '🏦'],
  [/nomina|sueldo|salario|trabajo/, '💼'],
  [/bonus|premio|paga extra|incentiv/, '🏆'],
  [/ocio|fiesta/, '🎉'],
  [/alquiler/, '🔑'],
  [/casa|hogar|comunidad|piso/, '🏠'],
];

export function sugerido(categoria: string): string {
  const nombre = llano(categoria);
  return SUGERENCIAS.find(([patron]) => patron.test(nombre))?.[1] ?? '🏷️';
}

const esMapa = (v: unknown): v is Record<string, string> =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  Object.values(v).every((i) => typeof i === 'string' && i !== '' && i.length <= 16);

export const sonIconos = (v: unknown): v is Iconos =>
  typeof v === 'object' && v !== null && esMapa((v as Iconos).gasto) && esMapa((v as Iconos).ingreso);

function leerGuardados(): Iconos {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
    if (sonIconos(v)) return { gasto: v.gasto, ingreso: v.ingreso };
  } catch {
    // Se queda con los sugeridos.
  }
  return { gasto: {}, ingreso: {} };
}

let actuales: Iconos | undefined;
const oyentes = new Set<() => void>();

export const iconos = (): Iconos => (actuales ??= leerGuardados());

export function guardarIconos(nuevos: Iconos) {
  localStorage.setItem(CLAVE, JSON.stringify(nuevos));
  actuales = nuevos;
  oyentes.forEach((avisar) => avisar());
}

/** hasOwn: una categoría puede llamarse «constructor». */
export const iconoDe = (todos: Iconos, tipo: Tipo, categoria: string): string =>
  categoria !== OTROS && Object.hasOwn(todos[tipo], categoria)
    ? todos[tipo][categoria]
    : sugerido(categoria);

/** El mapa de un tipo tras crear, cambiar o borrar (sin `nueva`) una categoría. */
export function conIcono(
  mapa: Record<string, string>,
  antigua: string | undefined,
  nueva?: string,
  icono?: string,
): Record<string, string> {
  const resto = Object.entries(mapa).filter(([c]) => c !== antigua && c !== nueva);
  return Object.fromEntries(nueva && icono ? [...resto, [nueva, icono]] : resto);
}

/** Los de una copia rellenan los que falten: no pisan los de este iPhone. */
export function recuperarIconos(deLaCopia?: Iconos) {
  if (!deLaCopia) return;
  const { gasto, ingreso } = iconos();
  guardarIconos({
    gasto: { ...deLaCopia.gasto, ...gasto },
    ingreso: { ...deLaCopia.ingreso, ...ingreso },
  });
}

export const useIconos = () =>
  useSyncExternalStore((avisar) => {
    oyentes.add(avisar);
    return () => oyentes.delete(avisar);
  }, iconos);
