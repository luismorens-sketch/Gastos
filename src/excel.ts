import escribir, { type SheetData } from 'write-excel-file/universal-single-thread';
import { claveDia } from './fechas';
import { conSigno, type Apunte } from './modelo';

const EUROS = '#,##0.00 "€"';
const COLUMNAS = ['Fecha', 'Tipo', 'Categoría', 'Detalle', 'Importe', 'Nota'];

/** Los gastos van en negativo, para que la suma de la columna sea el saldo. */
export const filasExcel = (apuntes: Apunte[]): SheetData => [
  COLUMNAS.map((value) => ({ value, fontWeight: 'bold' as const })),
  ...apuntes.map((a) => [
    // Excel no tiene zonas horarias: se le da el día local como medianoche UTC.
    { value: new Date(`${claveDia(new Date(a.fecha))}T00:00:00Z`), format: 'dd/mm/yyyy' },
    a.tipo === 'gasto' ? 'Gasto' : 'Ingreso',
    a.categoria,
    a.detalle ?? null,
    { value: conSigno(a) / 100, format: EUROS },
    a.nota ?? null,
  ]),
];

export async function crearExcel(apuntes: Apunte[]): Promise<File> {
  const blob = await escribir(filasExcel(apuntes), {
    sheet: 'Apuntes',
    columns: [12, 10, 28, 24, 14, 32].map((width) => ({ width })),
    stickyRowsCount: 1,
    autoFilter: {
      from: { row: 1, column: 1 },
      to: { row: apuntes.length + 1, column: COLUMNAS.length },
    },
  }).toBlob();
  return new File([blob], `gastos-${claveDia(new Date())}.xlsx`, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
