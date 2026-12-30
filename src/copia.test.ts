import { describe, expect, it } from 'vitest';
import { crearCopia, faltan, leerCopia } from './copia';
import { crearExcel, filasExcel } from './excel';
import { CATEGORIAS, type Apunte } from './modelo';

const gasto: Apunte = {
  id: 'a',
  tipo: 'gasto',
  centimos: 2850,
  fecha: new Date(2026, 11, 28, 0, 15).toISOString(),
  creado: new Date(2026, 11, 28, 0, 15).toISOString(),
  categoria: 'Otros',
  detalle: 'Taxi "ñ" <&>',
  nota: '=SUMA(1;2)',
};
const antiguo: Apunte = {
  id: 'b',
  tipo: 'ingreso',
  centimos: 185000,
  fecha: '2026-11-01T09:00:00.000Z',
  categoria: 'Nómina',
  pago: 'tarjeta',
};

const colores = { gasto: { claro: '#1f55a5' }, ingreso: {} };
const iconos = { gasto: { Ocio: '🎮' }, ingreso: {} };

describe('copia de seguridad', () => {
  it('se lee igual que se guardó', async () => {
    const copia = leerCopia(await crearCopia([gasto, antiguo], CATEGORIAS, iconos, colores).text());
    expect(copia.apuntes).toEqual([gasto, antiguo]);
    expect(copia.iconos).toEqual(iconos);
    expect(copia.colores).toEqual(colores);
    expect(copia.categorias?.gasto).toEqual(CATEGORIAS.gasto.slice(0, -1));
  });

  it('lee las primeras copias, sin categorías', () => {
    expect(leerCopia(con({}))).toMatchObject({ categorias: undefined, iconos: undefined, colores: undefined, apuntes: [antiguo, gasto] });
  });

  const con = (cambio: object) =>
    JSON.stringify({
      app: 'gastos',
      version: 1,
      creada: gasto.fecha,
      apuntes: [antiguo, { ...gasto, ...cambio }],
    });

  it.each([
    ['otro archivo', '{"hola":1}'],
    ['nada', 'null'],
    ['texto', 'Fecha;Importe'],
    ['importe con decimales', con({ centimos: 1.5 })],
    ['importe negativo', con({ centimos: -5 })],
    ['fecha rota', con({ fecha: 'ayer' })],
    ['tipo desconocido', con({ tipo: 'otro' })],
    ['sin id', con({ id: undefined })],
  ])('rechaza entera una copia no válida: %s', (_, texto) => {
    expect(() => leerCopia(texto)).toThrow();
  });

  it('solo recupera los que faltan', () => {
    expect(faltan([gasto, antiguo], [{ ...gasto, centimos: 1 }])).toEqual([antiguo]);
  });
});

describe('excel', () => {
  it('genera un archivo .xlsx', async () => {
    const archivo = await crearExcel([gasto, antiguo]);
    expect(archivo.name).toMatch(/^gastos-\d{4}-\d\d-\d\d\.xlsx$/);
    // Un .xlsx es un zip, y todo zip empieza por "PK".
    expect((await archivo.text()).slice(0, 2)).toBe('PK');
  });

  it('pone el día local y los gastos en negativo', () => {
    const [cabecera, fila, otra] = filasExcel([gasto, antiguo]);
    expect(cabecera).toHaveLength(6);
    expect(fila).toHaveLength(6);
    expect(fila[0]).toMatchObject({ value: new Date('2026-12-28T00:00:00Z') });
    expect(fila[4]).toMatchObject({ value: -28.5 });
    expect(otra[4]).toMatchObject({ value: 1850 });
  });
});
