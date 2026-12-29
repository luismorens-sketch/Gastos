import { describe, expect, it } from 'vitest';
import { CATALOGO, conIcono, iconoDe, sonIconos, sugerido } from './iconos';
import { CATEGORIAS } from './modelo';

const catalogo = CATALOGO.flatMap((g) => g.iconos);

describe('iconos', () => {
  it('el catálogo no repite ninguno', () => {
    expect(new Set(catalogo).size).toBe(catalogo.length);
  });

  it('las categorías de partida tienen uno propio, y está en el catálogo', () => {
    for (const lista of Object.values(CATEGORIAS)) {
      const suyos = lista.map(sugerido);
      expect(new Set(suyos).size).toBe(lista.length);
      expect(catalogo).toEqual(expect.arrayContaining(suyos));
    }
  });

  it.each([
    ['Gastos Casa (Ordinarios)', '🏠'],
    ['Gastos Casa (Extraordinarios)', '🛠️'],
    ['Nómina', '💼'],
    ['Coche (Gasolina)', '⛽'],
    ['Suscripciones mensuales', '📺'],
    ['Barcos', '🏷️'],
  ])('sugiere por el nombre: %s', (nombre, icono) => {
    expect(sugerido(nombre)).toBe(icono);
  });

  it('manda el elegido, y Otros lleva siempre el suyo', () => {
    const todos = { gasto: { Ocio: '🎮', Otros: '🎮' }, ingreso: {} };
    expect(iconoDe(todos, 'gasto', 'Ocio')).toBe('🎮');
    expect(iconoDe(todos, 'ingreso', 'Ocio')).toBe('🎉');
    expect(iconoDe(todos, 'gasto', 'Otros')).toBe('🏷️');
    expect(iconoDe(todos, 'gasto', 'constructor')).toBe('🏷️');
  });

  it('acompaña a la categoría al renombrarla y se va al borrarla', () => {
    expect(conIcono({ Ocio: '🎮' }, 'Ocio', 'Bares', '🍺')).toEqual({ Bares: '🍺' });
    expect(conIcono({ Ocio: '🎮', Casa: '🏠' }, 'Ocio')).toEqual({ Casa: '🏠' });
  });

  it('descarta los dañados', () => {
    expect(sonIconos({ gasto: { Ocio: '🎮' }, ingreso: {} })).toBe(true);
    expect(sonIconos({ gasto: { Ocio: 3 }, ingreso: {} })).toBe(false);
    expect(sonIconos({ gasto: [], ingreso: {} })).toBe(false);
    expect(sonIconos(null)).toBe(false);
  });
});
