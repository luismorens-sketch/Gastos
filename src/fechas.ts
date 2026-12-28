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
  const [a, m, d] = dia.split('-').map(Number);
  return mayuscula(
    new Date(a, m - 1, d).toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      ...(a !== hoy.getFullYear() && { year: 'numeric' }),
    }),
  );
}

export const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
