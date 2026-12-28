/** Mes en hora local, como "2026-12". */
export const claveMes = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Día en hora local, como "2026-12-28". */
export const claveDia = (d: Date) => `${claveMes(d)}-${String(d.getDate()).padStart(2, '0')}`;

export function sumarMeses(mes: string, cuantos: number): string {
  const [a, m] = mes.split('-').map(Number);
  return claveMes(new Date(a, m - 1 + cuantos, 1));
}

export function diasDelMes(mes: string): number {
  const [a, m] = mes.split('-').map(Number);
  return new Date(a, m, 0).getDate();
}

const fechaDeMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number);
  return new Date(a, m - 1, 1);
};

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export const nombreMes = (mes: string) =>
  mayuscula(fechaDeMes(mes).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }));

export const mesCorto = (mes: string) =>
  fechaDeMes(mes).toLocaleDateString('es-ES', { month: 'short' }).replace('.', '');

export function nombreDia(dia: string, hoy = new Date()): string {
  if (dia === claveDia(hoy)) return 'Hoy';
  const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
  if (dia === claveDia(ayer)) return 'Ayer';
  const fecha = deDia(dia);
  return mayuscula(
    fecha.toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      ...(fecha.getFullYear() !== hoy.getFullYear() && { year: 'numeric' }),
    }),
  );
}

const deDia = (dia: string) => {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(a, m - 1, d);
};

export function sumarDias(dia: string, cuantos: number): string {
  const d = deDia(dia);
  d.setDate(d.getDate() + cuantos);
  return claveDia(d);
}

/** Para los botones: "Hoy", "Ayer", "Sáb 26" o, si queda lejos, "5 nov". */
export function diaCorto(dia: string, hoy: string): string {
  if (dia === hoy) return 'Hoy';
  if (dia === sumarDias(hoy, -1)) return 'Ayer';
  const d = deDia(dia);
  const cerca = dia < hoy && dia > sumarDias(hoy, -7);
  const texto = cerca
    ? `${d.toLocaleDateString('es-ES', { weekday: 'short' })} ${d.getDate()}`
    : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  return mayuscula(texto.replace('.', ''));
}

/** El día elegido con la hora de `ahora`, para que conserve el orden en que se apuntó. */
export function enDia(dia: string, ahora = new Date()): string {
  const d = deDia(dia);
  d.setHours(ahora.getHours(), ahora.getMinutes(), ahora.getSeconds(), ahora.getMilliseconds());
  return d.toISOString();
}
