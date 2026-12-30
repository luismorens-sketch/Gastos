import { describe, expect, it } from 'vitest';
import {
  conColor,
  contraste,
  elegido,
  MUESTRAS,
  ORIGINALES,
  seParecen,
  sonColores,
  tonosDe,
  tonos,
  VARIABLES,
  type Colores,
  type Tonos,
} from './colores';
import css from './estilos.css?raw';

const nada: Colores = { gasto: {}, ingreso: {} };

describe('colores', () => {
  it('los originales son los de estilos.css', () => {
    const [claro, oscuro] = css.split('@media (prefers-color-scheme: dark)');
    for (const [modo, hoja] of [['claro', claro], ['oscuro', oscuro]] as const)
      for (const tipo of ['gasto', 'ingreso'] as const)
        for (const [cual, color] of Object.entries(ORIGINALES[modo][tipo]))
          expect(hoja).toContain(` ${VARIABLES[cual as keyof Tonos](tipo)}: ${color};`);
  });

  it.each([...MUESTRAS.map(([, c]) => c), '#ffffff', '#000000', '#ffff00', '#00ff00', '#0000ff', '#ff00ff'])(
    'con %s se lee todo, en claro y en oscuro',
    (color) => {
      for (const [modo, fondo, tarjeta, tinta] of [
        ['claro', '#f5f3ef', '#ffffff', '#221d19'],
        ['oscuro', '#171412', '#27221e', '#f3eee8'],
      ] as const) {
        const t = tonosDe(color, modo);
        for (const c of Object.values(t)) expect(c).toMatch(/^#[0-9a-f]{6}$/);
        expect(contraste(t.base, '#ffffff')).toBeGreaterThan(4.5);
        expect(contraste(t.tinte, tinta)).toBeGreaterThan(7);
        expect(contraste(t.texto, t.tinte)).toBeGreaterThan(4.5);
        expect(contraste(t.texto, fondo)).toBeGreaterThan(4.5);
        expect(contraste(t.grafica, tarjeta)).toBeGreaterThan(3);
      }
    },
  );

  it('los de la paleta se quedan como son', () => {
    for (const [, c] of MUESTRAS) expect(tonosDe(c, 'claro').base).toBe(c);
  });

  it('el oscuro sigue al claro hasta que se elige otro', () => {
    const azul = conColor(nada, 'gasto', 'claro', '#1f55a5');
    expect(elegido(azul, 'gasto', 'oscuro')).toBe('#1f55a5');
    expect(tonos(azul, 'ingreso', 'claro')).toBe(ORIGINALES.claro.ingreso);
    const dos = conColor(azul, 'gasto', 'oscuro', '#74398f');
    expect(elegido(dos, 'gasto', 'oscuro')).toBe('#74398f');
    expect(elegido(dos, 'gasto', 'claro')).toBe('#1f55a5');
    expect(conColor(dos, 'gasto', 'oscuro', '#1f55a5')).toEqual(azul);
    expect(conColor(azul, 'gasto', 'claro', '#8e1b22')).toEqual(nada);
  });

  it('avisa si gastos e ingresos se parecen', () => {
    expect(seParecen(nada, 'claro')).toBe(false);
    expect(seParecen(nada, 'oscuro')).toBe(false);
    const verde = conColor(nada, 'gasto', 'claro', '#1f6f50');
    expect(seParecen(verde, 'claro')).toBe(true);
    expect(seParecen(verde, 'oscuro')).toBe(true);
    expect(seParecen(conColor(nada, 'gasto', 'claro', '#1f55a5'), 'claro')).toBe(false);
  });

  it('descarta los dañados', () => {
    expect(sonColores({ gasto: { claro: '#1f55a5' }, ingreso: {} })).toBe(true);
    expect(sonColores({ gasto: { claro: 'red;}' }, ingreso: {} })).toBe(false);
    expect(sonColores({ gasto: {} })).toBe(false);
    expect(sonColores(null)).toBe(false);
  });
});
