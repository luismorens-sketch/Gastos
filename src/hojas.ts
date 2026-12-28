import type { WorkBook } from '@e965/xlsx';

/** Texto, número o día ("2026-12-28"); vacío es null. */
export type Celda = string | number | null;
export interface Hoja {
  nombre: string;
  filas: Celda[][];
}

const limpiar = (t: string) => t.replace(/\s+/g, ' ').trim() || null;

/** Lee .xlsx, .xls, .ods, CSV y los ".xls" de algunos bancos, que por dentro son una web. */
export async function leerHojas(datos: ArrayBuffer): Promise<Hoja[]> {
  const bytes = new Uint8Array(datos);
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const excelAntiguo = bytes[0] === 0xd0 && bytes[1] === 0xcf;
  const texto = zip || excelAntiguo ? undefined : leerTexto(bytes);
  if (texto !== undefined && !/<(table|\?xml|html)/i.test(texto.slice(0, 5000))) {
    return conFilas([{ nombre: 'CSV', filas: leerCsv(texto) }]);
  }
  // Pesa bastante: se carga solo al importar.
  const { read, utils, SSF } = await import('@e965/xlsx');
  // En el texto no se interpreta nada: la librería leería "1.234,56" a la inglesa.
  const libro: WorkBook =
    texto === undefined
      ? read(bytes, { type: 'array', cellNF: true, cellHTML: false, cellFormula: false })
      : read(texto, { type: 'string', raw: true });
  const date1904 = libro.Workbook?.WBProps?.date1904;

  return conFilas(
    libro.SheetNames.map((nombre) => {
      const hoja = libro.Sheets[nombre];
      const filas: Celda[][] = [];
      // Se recorren las celdas que hay, no el rango: algunos archivos declaran un millón de filas.
      for (const [sitio, celda] of Object.entries(hoja)) {
        if (sitio[0] === '!' || celda.v === undefined || celda.t === 'e') continue;
        let valor: Celda;
        if (celda.t !== 'n') valor = limpiar(String(celda.v));
        else if (celda.z && SSF.is_date(String(celda.z))) {
          const d = SSF.parse_date_code(celda.v, { date1904 });
          valor = d ? aDia(d.y, d.m, d.d) : null;
        } else valor = celda.v;
        const { r, c } = utils.decode_cell(sitio);
        const fila = (filas[r] ??= []);
        while (fila.length < c) fila.push(null);
        fila[c] = valor;
      }
      return { nombre, filas };
    }),
  );
}

const conFilas = (hojas: Hoja[]) =>
  hojas
    // `filter` se salta también las filas que no existen.
    .map((h) => ({ ...h, filas: h.filas.filter((f) => f.some((c) => c !== null)) }))
    .filter((h) => h.filas.length > 0);

function leerTexto(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Lo que guarda Excel en Windows al elegir CSV.
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export function leerCsv(texto: string): Celda[][] {
  const separador = elegirSeparador(texto);
  const filas: Celda[][] = [];
  let fila: Celda[] = [];
  let campo = '';
  let entreComillas = false;
  const cerrarCampo = () => {
    fila.push(limpiar(campo));
    campo = '';
  };
  const cerrarFila = () => {
    cerrarCampo();
    filas.push(fila);
    fila = [];
  };
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (entreComillas) {
      if (c !== '"') campo += c;
      else if (texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else entreComillas = false;
    } else if (c === '"' && campo.trim() === '') {
      campo = '';
      entreComillas = true;
    } else if (c === separador) cerrarCampo();
    else if (c === '\n') cerrarFila();
    else campo += c;
  }
  if (campo || fila.length) cerrarFila();
  return filas;
}

/** El que más se repite por igual en las primeras líneas. */
function elegirSeparador(texto: string): string {
  const lineas = texto
    .replace(/"[^"]*"/g, '')
    .split('\n')
    .filter((l) => l.trim())
    .slice(0, 30);
  let mejor = ';';
  let puntos = 0;
  for (const s of [';', '\t', ',', '|']) {
    const veces = lineas.map((l) => l.split(s).length - 1).filter((n) => n > 0);
    const moda = Math.max(0, ...veces.map((n) => veces.filter((m) => m === n).length));
    // Empatados gana el primero: con ";" las comas son decimales.
    if (moda > puntos) {
      mejor = s;
      puntos = moda;
    }
  }
  return mejor;
}

/** Día en ISO, o null si no existe en el calendario. */
export function aDia(a: number, m: number, d: number): string | null {
  const f = new Date(Date.UTC(a, m - 1, d));
  if (a < 1970 || a > 2100 || f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d) return null;
  return f.toISOString().slice(0, 10);
}
