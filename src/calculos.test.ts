import { describe, expect, it } from 'vitest';
import { acumulado, evolucion, marcas, porCategoria, totales } from './estadisticas';
import { claveDia, diaCorto, enDia, sumarDias, sumarMeses } from './fechas';
import { filtrar, resumen, SIN_FILTROS, type Filtros } from './filtros';
import { conCategoria, ultimoMetido, type Apunte, type Tipo } from './modelo';

const apunte = (
  id: string,
  tipo: Tipo,
  euros: number,
  fecha: Date,
  categoria: string,
  resto: Partial<Apunte> = {},
): Apunte => ({
  id,
  tipo,
  centimos: Math.round(euros * 100),
  fecha: fecha.toISOString(),
  categoria,
  ...resto,
});

const hoy = new Date(2026, 11, 28, 18);
const datos = [
  apunte('a', 'gasto', 28.5, new Date(2026, 11, 28, 14), 'Ocio', { nota: 'Cena con Ana' }),
  apunte('b', 'gasto', 12, new Date(2026, 11, 1, 0, 5), 'Otros', { detalle: 'Peluquería' }),
  apunte('c', 'ingreso', 1850, new Date(2026, 11, 1, 9), 'Nómina'),
  apunte('d', 'gasto', 100, new Date(2026, 10, 30, 23, 59), 'Ocio'),
  apunte('e', 'gasto', 40, new Date(2026, 10, 5), 'Inversiones'),
  apunte('f', 'gasto', 9, new Date(2025, 11, 31, 23, 59), 'Ocio'),
];

const ids = (f: Partial<Filtros>) =>
  filtrar(datos, { ...SIN_FILTROS, ...f }, hoy)
    .map((a) => a.id)
    .join('');

describe('filtros', () => {
  it.each<[string, Partial<Filtros>, string]>([
    ['por defecto, lo más reciente primero', {}, 'acbdef'],
    ['más antiguos', { orden: 'antiguos' }, 'fedbca'],
    ['mayor importe', { orden: 'mayor' }, 'cdeabf'],
    ['menor importe', { orden: 'menor' }, 'fbaedc'],
    ['tipo', { tipo: 'ingreso' }, 'c'],
    ['este mes', { periodo: 'este-mes' }, 'acb'],
    ['mes pasado', { periodo: 'mes-pasado' }, 'de'],
    ['este año', { periodo: 'este-ano' }, 'acbde'],
    ['un mes concreto', { periodo: '2025-12' }, 'f'],
    ['entre fechas, incluidas', { periodo: 'fechas', desde: '2026-11-30', hasta: '2026-12-01' }, 'cbd'],
    ['solo desde', { periodo: 'fechas', desde: '2026-12-02' }, 'a'],
    ['categoría', { categoria: 'Otros' }, 'b'],
    ['buscar sin tildes', { texto: 'PELUQUERIA' }, 'b'],
    ['buscar en la nota', { texto: 'ana cena' }, 'a'],
    ['buscar por importe', { texto: '28,50' }, 'a'],
    ['sin resultados', { texto: 'nada' }, ''],
  ])('%s', (_, f, esperado) => expect(ids(f)).toBe(esperado));
});

describe('estadísticas', () => {
  it('separa los meses en hora local', () => {
    expect(totales(datos, '2026-12')).toEqual({ gasto: 4050, ingreso: 185000 });
    expect(totales(datos, '2026-11')).toEqual({ gasto: 14000, ingreso: 0 });
  });
  it('compara solo hasta el mismo día', () =>
    expect(totales(datos, '2026-11', 28).gasto).toBe(4000));
  it('reparte por categoría de mayor a menor', () =>
    expect(porCategoria(datos, '2026-11', 'gasto')).toEqual([
      { categoria: 'Ocio', centimos: 10000 },
      { categoria: 'Inversiones', centimos: 4000 },
    ]));
  it('da 12 meses y deja fuera el resto', () => {
    const e = evolucion(datos, '2026-12');
    expect([e.length, e[0].mes, e[11].mes]).toEqual([12, '2026-01', '2026-12']);
    expect(e.reduce((s, m) => s + m.gasto, 0)).toBe(18050);
  });
  it('acumula por días', () => {
    const d = acumulado(datos, '2026-12', 28);
    expect([d.length, d[0], d[26], d[27]]).toEqual([28, 1200, 1200, 4050]);
    expect(acumulado(datos, '2026-11').length).toBe(30);
  });
  it('cambia de año al sumar meses', () => {
    expect(sumarMeses('2026-01', -1)).toBe('2025-12');
    expect(sumarMeses('2026-12', 1)).toBe('2027-01');
  });
  it.each([0, 1, 4050, 185000, 99999999])('el eje llega a %i', (m) => {
    const e = marcas(m);
    expect(e.at(-1)).toBeGreaterThanOrEqual(m);
    expect(e.length).toBeLessThanOrEqual(5);
  });
});

describe('fecha del apunte', () => {
  it.each([
    ['2026-12-28', 'Hoy'],
    ['2026-12-27', 'Ayer'],
    ['2026-12-26', 'Sáb 26'],
    ['2026-12-21', '21 dic'],
    ['2026-12-31', '31 dic'],
  ])('%s se lee %s', (dia, texto) => expect(diaCorto(dia, '2026-12-28')).toBe(texto));

  it('cruza meses, años y cambios de hora', () => {
    expect(sumarDias('2027-01-01', -1)).toBe('2026-12-31');
    expect(sumarDias('2026-10-25', 1)).toBe('2026-10-26');
    expect(sumarDias('2026-03-30', -1)).toBe('2026-03-29');
  });

  it('guarda el día elegido aunque sea casi medianoche', () => {
    for (const h of [0, 23])
      expect(claveDia(new Date(enDia('2026-11-05', new Date(2026, 11, 28, h, 59))))).toBe('2026-11-05');
  });

  it('el último metido puede tener una fecha antigua', () => {
    const atrasado = { ...datos[4], id: 'z', creado: new Date(2026, 11, 28, 15).toISOString() };
    expect(ultimoMetido([...datos, atrasado])?.id).toBe('z');
    expect(ultimoMetido(datos)?.id).toBe('a');
    expect(ultimoMetido([])).toBeUndefined();
  });
});

describe('cambiar la categoría', () => {
  const base: Apunte = {
    id: 'x',
    tipo: 'gasto',
    centimos: 1250,
    fecha: '2026-12-28T10:00:00.000Z',
    categoria: 'Otros',
    detalle: 'Taxi',
    nota: 'vuelta',
  };

  it('quita el texto de Otros al salir de Otros y conserva lo demás', () => {
    expect(conCategoria(base, 'Ocio', 'nada')).toEqual({
      ...base,
      categoria: 'Ocio',
      detalle: undefined,
    });
  });

  it('en Otros usa el texto nuevo o, si no hay, el que tuviera', () => {
    expect(conCategoria(base, 'Otros', ' Viaje ').detalle).toBe('Viaje');
    expect(conCategoria(base, 'Otros', ' ').detalle).toBe('Taxi');
  });
});

describe('resumen de los filtros', () => {
  it('vacío si no hay nada puesto, aunque se esté buscando', () => {
    expect(resumen(SIN_FILTROS)).toBe('');
    expect(resumen({ ...SIN_FILTROS, texto: 'cena' })).toBe('');
  });

  it('cuenta lo que está puesto', () => {
    const f = { ...SIN_FILTROS, categoria: 'Ocio', orden: 'mayor' as const };
    expect(resumen({ ...f, periodo: 'este-mes' })).toBe('Ocio · Este mes · Mayor importe');
    expect(resumen({ ...f, periodo: '2026-11' })).toMatch(/^Ocio · noviembre de 2026/i);
    expect(resumen({ ...f, periodo: 'fechas', desde: '2026-12-01' }, '2026-12-29')).toMatch(/^Ocio · desde /);
  });
});
