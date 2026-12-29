import { describe, expect, it } from 'vitest';
import { problemaDe, renombrados, sonCategorias } from './categorias';
import { categoriaIgual } from './importar';
import type { Apunte } from './modelo';

const a = (id: string, tipo: Apunte['tipo'], categoria: string): Apunte => ({
  id,
  tipo,
  centimos: 1,
  fecha: '2026-12-01T10:00:00.000Z',
  categoria,
});

describe('categorías', () => {
  it('no deja repetir nombres, ni con otras tildes o mayúsculas', () => {
    const lista = ['Ocio', 'Nómina', '🍔', 'Otros'];
    expect(problemaDe('nomina', lista)).toBe('Ya tienes «Nómina».');
    expect(problemaDe('OTROS', lista)).toBeDefined();
    expect(problemaDe('', lista)).toBeDefined();
    expect(problemaDe('🚗', lista)).toBeUndefined();
    expect(problemaDe('OCIO', lista, 'Ocio')).toBeUndefined();
  });

  it('renombra solo los apuntes de ese tipo', () => {
    const apuntes = [a('1', 'gasto', 'Inversiones'), a('2', 'ingreso', 'Inversiones')];
    expect(renombrados(apuntes, 'gasto', 'Inversiones', 'Bolsa')).toEqual([
      { ...a('1', 'gasto', 'Bolsa'), detalle: undefined },
    ]);
  });

  it('al pasar a Otros conserva el nombre como texto', () => {
    expect(renombrados([a('1', 'gasto', 'Viajes')], 'gasto', 'Viajes', 'Otros')[0].detalle).toBe('Viajes');
  });

  it('descarta listas dañadas', () => {
    expect(sonCategorias({ gasto: ['Ocio'], ingreso: [] })).toBe(true);
    expect(sonCategorias({ gasto: ['Ocio', 'ocio'], ingreso: [] })).toBe(false);
    expect(sonCategorias({ gasto: ['Otros'], ingreso: [] })).toBe(false);
    expect(sonCategorias({ gasto: 'Ocio' })).toBe(false);
    expect(sonCategorias(null)).toBe(false);
  });

  it('al importar, una categoría vacía no coincide con un emoji', () => {
    expect(categoriaIgual(['🍔', 'Ocio'], '')).toBeUndefined();
    expect(categoriaIgual(['🍔', 'Ocio'], '🍔')).toBe('🍔');
    expect(categoriaIgual(['🍔', 'Ocio'], ' ocio')).toBe('Ocio');
  });
});
