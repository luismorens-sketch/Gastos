/** Lo que se va tecleando, con coma decimal: "", "28", "28,", "28,5"… */
export type Tecla = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'borrar';

const MAX_ENTEROS = 7;

export function pulsar(texto: string, tecla: Tecla): string {
  if (tecla === 'borrar') return texto.slice(0, -1);

  const [enteros, decimales] = texto.split(',');
  if (tecla === ',') {
    if (decimales !== undefined) return texto;
    return `${enteros || '0'},`;
  }
  if (decimales !== undefined) return decimales.length < 2 ? texto + tecla : texto;
  if (enteros === '0') return tecla;
  return enteros.length < MAX_ENTEROS ? texto + tecla : texto;
}

/** Los importes se guardan en céntimos enteros para no arrastrar errores de redondeo. */
export function aCentimos(texto: string): number {
  const [enteros, decimales = ''] = texto.split(',');
  return Number(enteros || '0') * 100 + Number(decimales.padEnd(2, '0'));
}

export function aTexto(centimos: number): string {
  const enteros = String(Math.floor(centimos / 100));
  const resto = centimos % 100;
  return resto === 0 ? enteros : `${enteros},${String(resto).padStart(2, '0')}`;
}

function conMiles(enteros: string): string {
  return enteros.replace(/\B(?=(\d{3})+$)/g, '.');
}

/** Muestra lo tecleado tal cual, solo con los puntos de millar. */
export function mostrarTecleado(texto: string): string {
  const [enteros, decimales] = texto.split(',');
  const base = conMiles(enteros || '0');
  return decimales === undefined ? base : `${base},${decimales}`;
}

export function formatear(centimos: number): string {
  const valor = Math.abs(centimos);
  const enteros = conMiles(String(Math.floor(valor / 100)));
  return `${centimos < 0 ? '−' : ''}${enteros},${String(valor % 100).padStart(2, '0')} €`;
}

/** Sin céntimos, para los ejes y las gráficas. */
export function redondear(centimos: number): string {
  const euros = Math.round(centimos / 100);
  return `${euros < 0 ? '−' : ''}${conMiles(String(Math.abs(euros)))} €`;
}
