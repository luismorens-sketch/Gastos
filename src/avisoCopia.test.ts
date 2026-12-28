import { describe, expect, it } from 'vitest';
import { avisoDeCopia } from './avisoCopia';
import type { Apunte } from './modelo';

const dia = (n: number) => new Date(Date.UTC(2026, 11, n, 12)).toISOString();
const apunte = { id: 'a', tipo: 'gasto', centimos: 1, fecha: dia(1), categoria: 'Ocio' } as Apunte;
const el = (n: number) => Date.parse(dia(n));

describe('aviso de copia', () => {
  it('avisa a los siete días de la última copia', () => {
    expect(avisoDeCopia([apunte], el(16), dia(10), null)).toBeUndefined();
    expect(avisoDeCopia([apunte], el(17), dia(10), null)).toBe('Hace 7 días de tu última copia.');
  });
  it('si nunca se ha hecho, da una semana desde el primer apunte', () => {
    expect(avisoDeCopia([apunte], el(7), null, null)).toBeUndefined();
    expect(avisoDeCopia([apunte], el(8), null, null)).toContain('ninguna copia');
    expect(avisoDeCopia([], el(28), null, null)).toBeUndefined();
  });
  it('se calla un día al posponerlo', () => {
    expect(avisoDeCopia([apunte], el(18), dia(1), dia(18))).toBeUndefined();
    expect(avisoDeCopia([apunte], el(19), dia(1), dia(18))).toContain('18 días');
  });
});
