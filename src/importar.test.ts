import { utils, write } from '@e965/xlsx';
import { describe, expect, it } from 'vitest';
import { crearExcel } from './excel';
import { leerHojas, type Celda } from './hojas';
import { aApunte, convertir, decimalDe, detectar, leerCentimos, leerDia, repetidos } from './importar';
import type { Apunte } from './modelo';

const bytes = (t: string) => new TextEncoder().encode(t).buffer as ArrayBuffer;
const leer = async (datos: ArrayBuffer) => {
  const [hoja] = await leerHojas(datos);
  const mapeo = detectar(hoja.filas);
  return { mapeo, ...convertir(hoja.filas, mapeo) };
};

describe('celdas', () => {
  it.each<[Celda, string | null]>([
    ['28/12/2026', '2026-12-28'],
    ['1-2-26', '2026-02-01'],
    ['2026-12-28', '2026-12-28'],
    ['28/12/2026 14:35', '2026-12-28'],
    ['28 dic 2026', '2026-12-28'],
    ['5 de septiembre de 2026', '2026-09-05'],
    [46384, '2026-12-28'],
    ['31/02/2026', null],
    ['Saldo', null],
    [12, null],
  ])('fecha %s', (celda, dia) => expect(leerDia(celda)).toBe(dia));

  it.each<[Celda, ',' | '.', number | null]>([
    ['1.234,56', ',', 123456],
    ['-12,5 €', ',', -1250],
    ['12,50-', ',', -1250],
    ['(3,00)', ',', -300],
    ['−7,10 EUR', ',', -710],
    ['1.234', ',', 123400],
    ['1,234.56', '.', 123456],
    [-28.5, ',', -2850],
    [1.005, ',', 101],
    ['MERCADONA', ',', null],
    ['', ',', null],
  ])('importe %s', (celda, decimal, c) => expect(leerCentimos(celda, decimal)).toBe(c));

  it('deduce el separador decimal de toda la columna', () => {
    expect(decimalDe(['1.234', '12,50'])).toBe(',');
    expect(decimalDe(['1,234', '12.50'])).toBe('.');
    expect(decimalDe(['1.234'])).toBe(',');
    expect(decimalDe(['1.234.567'])).toBe(',');
  });
});

describe('archivos', () => {
  it('extracto de banco en CSV de Windows, con líneas de adorno y saldo', async () => {
    const csv =
      'Cuenta;ES00 1234\r\nTitular;X\r\n\r\nF. Valor;F. Operación;Concepto;Importe;Saldo\r\n' +
      '27/12/2026;28/12/2026;"CAFÉ; ""EL SOL""";-1.234,50;5.000,00\r\n' +
      '01/12/2026;01/12/2026;NÓMINA;1.850,00;6.234,50\r\n;;Total;615,50;\r\n';
    const latin1 = Uint8Array.from(csv, (c) => c.charCodeAt(0));
    const r = await leer(latin1.buffer);
    expect(r.mapeo.signo).toBe('menos');
    expect(r.omitidas).toBe(1);
    expect(r.movimientos).toMatchObject([
      { tipo: 'gasto', centimos: 123450, dia: '2026-12-28', nota: 'CAFÉ; "EL SOL"' },
      { tipo: 'ingreso', centimos: 185000, dia: '2026-12-01', nota: 'NÓMINA' },
    ]);
  });

  const libro = (filas: unknown[][], bookType: 'xlsx' | 'biff8' | 'ods') => {
    const l = utils.book_new();
    utils.book_append_sheet(l, utils.aoa_to_sheet(filas), 'Hoja1');
    return write(l, { type: 'array', bookType }) as ArrayBuffer;
  };

  it.each(['xlsx', 'biff8', 'ods'] as const)('cargo y abono por separado en %s', async (tipo) => {
    const r = await leer(
      libro(
        [
          ['Fecha', 'Descripción', 'Cargo', 'Abono'],
          ['28/12/2026', 'Cena', 28.5, null],
          ['27/12/2026', 'Bizum', null, 14.25],
        ],
        tipo,
      ),
    );
    expect(r.movimientos).toMatchObject([
      { tipo: 'gasto', centimos: 2850, nota: 'Cena' },
      { tipo: 'ingreso', centimos: 1425, nota: 'Bizum' },
    ]);
  });

  it('un .xls que por dentro es una web no se lee a la inglesa', async () => {
    const html =
      '<html><table><tr><th>Fecha</th><th>Concepto</th><th>Importe</th></tr>' +
      '<tr><td>03/02/2026</td><td>Luz</td><td>-1.234,56</td></tr></table></html>';
    expect((await leer(bytes(html))).movimientos).toMatchObject([
      { tipo: 'gasto', centimos: 123456, dia: '2026-02-03' },
    ]);
  });

  it('sin títulos y con todo en positivo, son gastos', async () => {
    const r = await leer(bytes('28/12/2026,Cena,28.50\n27/12/2026,Taxi,9.00\n'));
    expect(r.mapeo).toMatchObject({ cabecera: -1, fecha: 0, concepto: 1, importe: 2, signo: 'mas' });
    expect(r.movimientos.map((m) => [m.tipo, m.centimos])).toEqual([
      ['gasto', 2850],
      ['gasto', 900],
    ]);
  });

  it('fechas a la americana si no cabe otra lectura', async () => {
    const r = await leer(bytes('Date,Description,Amount\n12/28/2026,A,-1.00\n02/03/2026,B,-2.00\n'));
    expect(r.movimientos.map((m) => m.dia)).toEqual(['2026-12-28', '2026-02-03']);
  });

  it('el Excel que exporta la app vuelve igual, y se reconoce como repetido', async () => {
    const base = { fecha: new Date(2026, 11, 28, 0, 15).toISOString() };
    const apuntes: Apunte[] = [
      { ...base, id: 'a', tipo: 'gasto', centimos: 2850, categoria: 'Otros', detalle: 'Taxi', nota: 'n' },
      { ...base, id: 'b', tipo: 'ingreso', centimos: 185000, categoria: 'Nómina' },
      { ...base, id: 'c', tipo: 'gasto', centimos: 1, categoria: 'Gastos Casa (Ordinarios)' },
    ];
    const { movimientos, omitidas } = await leer(await (await crearExcel(apuntes)).arrayBuffer());
    expect(omitidas).toBe(0);
    const vuelta = movimientos.map((m, i) => aApunte(m, m.categoria, i));
    const sinId = ({ id, fecha, ...a }: Apunte) => ({ ...a, dia: new Date(fecha).toDateString() });
    expect(vuelta.map(sinId)).toEqual(apuntes.map(sinId));
    expect(repetidos(movimientos, apuntes).size).toBe(3);
    // Un apunte solo explica un movimiento.
    expect(repetidos([...movimientos, movimientos[0]], apuntes).size).toBe(3);
  });
});
