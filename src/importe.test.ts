import { describe, expect, it } from 'vitest';
import { aCentimos, aTexto, formatear, mostrarTecleado, pulsar, type Tecla } from './importe';

const teclear = (teclas: string) =>
  [...teclas].reduce((t, k) => pulsar(t, (k === '<' ? 'borrar' : k) as Tecla), '');

describe('teclado', () => {
  it.each([
    ['28,50', '28,50'],
    ['28,509', '28,50'],
    [',5', '0,5'],
    ['1,,5', '1,5'],
    ['007', '7'],
    ['0', '0'],
    ['12345678', '1234567'],
    ['28,5<<<', '2'],
    ['<', ''],
  ])('%s → %s', (teclas, esperado) => expect(teclear(teclas)).toBe(esperado));
});

describe('importes', () => {
  it.each([
    ['', 0],
    ['28', 2800],
    ['28,', 2800],
    ['28,5', 2850],
    ['0,05', 5],
    ['1234567,89', 123456789],
  ])('%s son %i céntimos', (texto, centimos) => expect(aCentimos(texto)).toBe(centimos));

  it.each([5, 2800, 2850, 123456789])('%i céntimos se recuperan al deshacer', (c) =>
    expect(aCentimos(aTexto(c))).toBe(c),
  );

  it('usa el formato español', () => {
    expect(formatear(123456789)).toBe('1.234.567,89 €');
    expect(formatear(5)).toBe('0,05 €');
    expect(mostrarTecleado('1234,')).toBe('1.234,');
    expect(mostrarTecleado('')).toBe('0');
  });
});
