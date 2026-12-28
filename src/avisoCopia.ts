import type { Apunte } from './modelo';

const ULTIMA = 'ultima-copia';
const POSPUESTO = 'copia-pospuesta';
const DIA = 86_400_000;
const CADA = 7 * DIA;

export const ultimaCopia = () => localStorage.getItem(ULTIMA);

export function anotarCopia(cuando = new Date().toISOString()) {
  if (cuando > (ultimaCopia() ?? '')) localStorage.setItem(ULTIMA, cuando);
}

export const posponerAviso = () => localStorage.setItem(POSPUESTO, new Date().toISOString());

/** Texto del aviso si toca hacer copia. Quien nunca la ha hecho tiene una semana de margen. */
export function avisoDeCopia(
  apuntes: Apunte[],
  ahora = Date.now(),
  ultima = ultimaCopia(),
  pospuesto = localStorage.getItem(POSPUESTO),
): string | undefined {
  if (apuntes.length === 0) return;
  if (pospuesto && ahora - Date.parse(pospuesto) < DIA) return;
  if (ultima) {
    const dias = Math.floor((ahora - Date.parse(ultima)) / DIA);
    return dias * DIA >= CADA ? `Hace ${dias} días de tu última copia.` : undefined;
  }
  const primero = Math.min(...apuntes.map((a) => Date.parse(a.creado ?? a.fecha)));
  return ahora - primero >= CADA ? 'Aún no has hecho ninguna copia.' : undefined;
}
