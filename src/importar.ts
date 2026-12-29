import { claveDia } from './fechas';
import { aDia, type Celda } from './hojas';
import { OTROS, type Apunte, type Tipo } from './modelo';

/** Cómo distingue el archivo los gastos de los ingresos. */
export type Signo = 'menos' | 'mas' | 'ingresos' | 'columnas' | 'tipo';

/** Número de columna de cada dato; -1 si no está. */
export interface Mapeo {
  /** Fila de los títulos, o -1 si no hay. */
  cabecera: number;
  fecha: number;
  importe: number;
  /** Solo con `signo` "columnas": los ingresos van aparte. */
  ingresos: number;
  tipo: number;
  categoria: number;
  detalle: number;
  concepto: number;
  signo: Signo;
}

export interface Movimiento {
  tipo: Tipo;
  centimos: number;
  /** "2026-12-28" */
  dia: string;
  /** Como viene en el archivo; vacía si no trae. */
  categoria: string;
  detalle?: string;
  nota?: string;
}

export const normalizar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

type Orden = 'dma' | 'mda';

/** Entiende 28/12/2026, 28-12-26, 2026-12-28, "28 dic 2026" y fechas de Excel sin formato. */
export function leerDia(celda: Celda, orden: Orden = 'dma'): string | null {
  if (celda === null) return null;
  if (typeof celda === 'number') {
    // Días desde 1900, entre 1982 y 2064.
    if (celda < 30000 || celda > 60000) return null;
    return new Date((Math.floor(celda) - 25569) * 86400000).toISOString().slice(0, 10);
  }
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(celda);
  if (m) return aDia(+m[1], +m[2], +m[3]);
  const ano = (t: string) => (t.length === 2 ? 2000 + +t : +t);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/.exec(celda);
  if (m) {
    return orden === 'dma' ? aDia(ano(m[3]), +m[2], +m[1]) : aDia(ano(m[3]), +m[1], +m[2]);
  }
  m = /^(\d{1,2})(?: de |[ -])([a-z]{3,})\.?(?: de |[ -])(\d{4}|\d{2})(?!\d)/i.exec(celda);
  const mes = m ? MESES.indexOf(normalizar(m[2]).slice(0, 3)) : -1;
  return m && mes >= 0 ? aDia(ano(m[3]), mes + 1, +m[1]) : null;
}

/** Día y mes, salvo que alguna fecha solo tenga sentido al revés y ninguna lo desmienta. */
function ordenDe(celdas: Celda[]): Orden {
  let alReves = false;
  for (const c of celdas) {
    const m = typeof c === 'string' && /^(\d{1,2})[-/.](\d{1,2})[-/.]\d/.exec(c);
    if (!m) continue;
    if (+m[1] > 12) return 'dma';
    if (+m[2] > 12) alReves = true;
  }
  return alReves ? 'mda' : 'dma';
}

type Decimal = ',' | '.';

const partes = (celda: string) => {
  const t = celda.replace(/\s|€|eur(os?)?/gi, '').replace(/[−–]/g, '-');
  const m = /^([-+(]?)(\d[\d.,']*|[.,]\d+)([-+)]?)$/.exec(t);
  return m && { cifras: m[2].replace(/'/g, ''), negativo: /[-(]/.test(m[1] + m[3]) };
};

/** El separador decimal de una columna. Un "1.234" suelto no lo aclara; por defecto, la coma. */
export function decimalDe(celdas: Celda[]): Decimal {
  let puntos = 0;
  for (const c of celdas) {
    const cifras = typeof c === 'string' && partes(c)?.cifras;
    if (!cifras) continue;
    const ultimo = Math.max(cifras.lastIndexOf(','), cifras.lastIndexOf('.'));
    if (ultimo < 0) continue;
    const s = cifras[ultimo];
    const mezcla = cifras.includes(',') && cifras.includes('.');
    const repetido = cifras.indexOf(s) !== ultimo;
    if (repetido) puntos += s === '.' ? -1 : 1;
    else if (mezcla || cifras.length - ultimo - 1 !== 3) puntos += s === '.' ? 1 : -1;
  }
  return puntos > 0 ? '.' : ',';
}

/** En céntimos y con signo; null si no es un importe. */
export function leerCentimos(celda: Celda, decimal: Decimal = ','): number | null {
  if (celda === null) return null;
  let valor: number;
  if (typeof celda === 'number') valor = celda;
  else {
    const p = partes(celda);
    if (!p) return null;
    const miles = decimal === ',' ? /\./g : /,/g;
    valor = Number(p.cifras.replace(miles, '').replace(',', '.')) * (p.negativo ? -1 : 1);
  }
  // Con toFixed, 1,005 y otros restos binarios no bailan un céntimo.
  const centimos = Math.round(Number((valor * 100).toFixed(4)));
  return Number.isSafeInteger(centimos) ? centimos : null;
}

function leerTipo(celda: Celda): Tipo | undefined {
  const t = normalizar(String(celda ?? ''));
  if (/^(gasto|cargo|pago|adeudo|debe|debito|salida|compra|expense|debit)/.test(t)) return 'gasto';
  if (/^(ingreso|abono|haber|credito|entrada|cobro|income|credit)/.test(t)) return 'ingreso';
}

const MUESTRA = 200;

export function detectar(filas: Celda[][]): Mapeo {
  const ancho = Math.max(0, ...filas.map((f) => f.length));
  const columnas = Array.from({ length: ancho }, (_, i) => i);

  const parece = (t: string) =>
    /^(f |fecha|date|dia\b)|importe|cantidad|amount|concepto|descripcion|categoria|^(cargos?|abonos?|debe|haber|gastos?|ingresos?|saldo|tipo|nota|detalle)\b/.test(t);
  const titulosDe = (f: Celda[]) =>
    f.map((c) => (typeof c === 'string' ? normalizar(c) : ''));
  let cabecera = filas
    .slice(0, 40)
    .findIndex((f) => titulosDe(f).filter((t) => t.length < 40 && parece(t)).length >= 2);
  const titulos = cabecera >= 0 ? titulosDe(filas[cabecera]) : [];

  const usadas = new Set<number>();
  /** La primera columna libre que cumpla el primer patrón que alguna cumpla. */
  const buscar = (...patrones: RegExp[]) => {
    for (const p of patrones) {
      const i = titulos.findIndex((t, c) => !usadas.has(c) && p.test(t));
      if (i >= 0) {
        usadas.add(i);
        return i;
      }
    }
    return -1;
  };
  const muestra = filas.slice(cabecera + 1, cabecera + 1 + MUESTRA);
  const valores = (c: number) => muestra.map((f) => f[c] ?? null).filter((v) => v !== null);

  const titulosFecha = [/^(fecha|f) .*(operacion|contable|movimiento)/, /^(fecha|date|dia)$/];
  let fecha = buscar(...titulosFecha, /^(fecha|f|date|dia)\b(?!.*valor)/, /^(fecha|f) /);
  let importe = buscar(/^importe\b/, /importe|cantidad|amount|monto/, /^(euros|eur|total|precio)\b/);
  let ingresos = -1;
  let signo: Signo = 'menos';
  if (importe < 0) {
    const gasto = buscar(/^(cargos?|debe|gastos?|adeudos?|pagos?|salidas?|debito)\b/);
    const ingreso = buscar(/^(abonos?|haber|ingresos?|entradas?|credito)\b/);
    if (gasto >= 0 && ingreso >= 0) {
      [importe, ingresos, signo] = [gasto, ingreso, 'columnas'];
    } else importe = Math.max(gasto, ingreso);
  }
  let tipo = buscar(/^(tipo|clase)\b/);
  if (tipo >= 0) {
    const v = valores(tipo);
    if (v.length > 0 && v.filter(leerTipo).length / v.length > 0.9 && signo !== 'columnas') {
      signo = 'tipo';
    } else tipo = -1;
  }
  const categoria = buscar(/^(categoria|category|rubro)\b/);
  let concepto = buscar(
    /^(concepto|descripcion|description)\b/,
    /^(comercio|establecimiento|merchant)\b/,
    /^(notas?|observaciones|comentarios?)\b/,
    /concepto|descripcion|movimiento/,
  );
  let detalle = buscar(/^detalles?\b/);
  if (concepto < 0) [concepto, detalle] = [detalle, -1];

  // Sin títulos que ayuden, decide el contenido.
  const parte = (c: number, vale: (v: Celda) => boolean) => {
    const v = valores(c);
    return v.length < muestra.length * 0.3 ? 0 : v.filter(vale).length / v.length;
  };
  const libres = () =>
    columnas.filter((c) => ![fecha, importe, ingresos, tipo, categoria].includes(c));
  if (fecha < 0) {
    fecha = libres().find((c) => parte(c, (v) => typeof v === 'string' && !!leerDia(v)) > 0.6) ?? -1;
  }
  if (importe < 0) {
    const numericas = libres().filter((c) => parte(c, (v) => leerCentimos(v) !== null) > 0.6);
    importe =
      numericas.find((c) => valores(c).some((v) => leerCentimos(v)! < 0)) ?? numericas[0] ?? -1;
  }
  if (concepto < 0 && cabecera < 0) {
    const largo = (c: number) =>
      valores(c).reduce<number>((s, v) => s + (typeof v === 'string' && !leerDia(v) ? v.length : 0), 0);
    concepto = libres().sort((a, b) => largo(b) - largo(a))[0] ?? -1;
    if (concepto >= 0 && largo(concepto) === 0) concepto = -1;
  }
  if (signo === 'menos' && importe >= 0) {
    const decimal = decimalDe(valores(importe));
    if (!valores(importe).some((v) => (leerCentimos(v, decimal) ?? 0) < 0)) signo = 'mas';
  }
  return { cabecera, fecha, importe, ingresos, tipo, categoria, detalle, concepto, signo };
}

/** Las filas sin fecha o sin importe (títulos, totales, saldos) se quedan fuera y se cuentan. */
export function convertir(
  filas: Celda[][],
  m: Mapeo,
): { movimientos: Movimiento[]; omitidas: number } {
  const datos = filas.slice(m.cabecera + 1);
  const columna = (c: number) => datos.map((f) => f[c] ?? null);
  const orden = ordenDe(columna(m.fecha));
  const decimal = decimalDe([
    ...columna(m.importe),
    ...(m.signo === 'columnas' ? columna(m.ingresos) : []),
  ]);
  const texto = (f: Celda[], c: number) => String(f[c] ?? '').slice(0, 200);

  const movimientos: Movimiento[] = [];
  for (const f of datos) {
    const dia = leerDia(f[m.fecha] ?? null, orden);
    let valor = leerCentimos(f[m.importe] ?? null, decimal) ?? 0;
    let tipo: Tipo;
    if (m.signo === 'columnas') {
      tipo = valor !== 0 ? 'gasto' : 'ingreso';
      valor ||= leerCentimos(f[m.ingresos] ?? null, decimal) ?? 0;
    } else if (m.signo === 'ingresos') tipo = 'ingreso';
    else if (m.signo === 'mas') tipo = valor > 0 ? 'gasto' : 'ingreso';
    else {
      const porSigno = valor < 0 ? 'gasto' : 'ingreso';
      tipo = (m.signo === 'tipo' && leerTipo(f[m.tipo] ?? null)) || porSigno;
    }
    if (!dia || valor === 0) continue;
    movimientos.push({
      tipo,
      centimos: Math.abs(valor),
      dia,
      categoria: texto(f, m.categoria),
      detalle: texto(f, m.detalle) || undefined,
      nota: texto(f, m.concepto) || undefined,
    });
  }
  return { movimientos, omitidas: datos.length - movimientos.length };
}

/** La categoría de la app que se llama igual, sin mirar tildes ni mayúsculas. */
export const categoriaIgual = (lista: string[], nombre: string) =>
  nombre
    ? lista.find((c) => c === nombre || (normalizar(c) && normalizar(c) === normalizar(nombre)))
    : undefined;

/**
 * Los que coinciden en día, tipo e importe con uno ya apuntado. Cada apunte explica un solo
 * movimiento: dos cafés iguales el mismo día no se confunden con uno.
 */
export function repetidos(movimientos: Movimiento[], apuntes: Apunte[]): Set<number> {
  const clave = (dia: string, tipo: Tipo, centimos: number) => `${dia} ${tipo} ${centimos}`;
  const hay = new Map<string, number>();
  for (const a of apuntes) {
    const k = clave(claveDia(new Date(a.fecha)), a.tipo, a.centimos);
    hay.set(k, (hay.get(k) ?? 0) + 1);
  }
  const indices = new Set<number>();
  movimientos.forEach((m, i) => {
    const k = clave(m.dia, m.tipo, m.centimos);
    const quedan = hay.get(k) ?? 0;
    if (quedan === 0) return;
    hay.set(k, quedan - 1);
    indices.add(i);
  });
  return indices;
}

/** `orden` conserva dentro de cada día el orden del archivo. */
export function aApunte(m: Movimiento, destino: string, orden: number): Apunte {
  const [a, mes, d] = m.dia.split('-').map(Number);
  // Si la categoría original no existe en la app, se conserva su nombre en el texto de Otros.
  const original = categoriaIgual([OTROS], m.categoria) ? '' : m.categoria;
  return {
    id: crypto.randomUUID(),
    tipo: m.tipo,
    centimos: m.centimos,
    fecha: new Date(a, mes - 1, d, 12, 0, 0, -orden).toISOString(),
    categoria: destino,
    detalle: destino === OTROS ? m.detalle || original || undefined : undefined,
    nota: m.nota,
  };
}
