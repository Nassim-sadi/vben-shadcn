import { describe, expect, it } from 'vitest';

import {
  adaptAccentForDarkMode,
  generateBrandAccentCssVars,
  getContrastRatio,
  getReadableForeground,
  parseHsl,
} from '../css-generator';

describe('css-generator color contrast and dark adaptation', () => {
  it('picks dark ink for light pastel accents and light ink for dark accents', () => {
    // Light yellow-green (forest preset) needs dark text
    expect(getReadableForeground('hsl(64 67% 70%)')).toBe('222.2 84% 4.9%');
    // Deep forest green needs light text
    expect(getReadableForeground('hsl(146 66% 36%)')).toBe('0 0% 98%');
    // Pure white & black edge cases
    expect(getReadableForeground('#ffffff')).toBe('222.2 84% 4.9%');
    expect(getReadableForeground('#111827')).toBe('0 0% 98%');
  });

  it('chooses the ink candidate with strictly higher WCAG contrast ratio', () => {
    const candidates = [
      'hsl(64 67% 70%)',
      'hsl(42 84% 61%)',
      'hsl(212 100% 45%)',
      'hsl(146 66% 36%)',
      'hsl(347 77% 60%)',
    ];
    const lightInk = parseHsl('0 0% 98%')!;
    const darkInk = parseHsl('222.2 84% 4.9%')!;

    for (const color of candidates) {
      const bg = parseHsl(color)!;
      const chosen = getReadableForeground(color);
      const darkRatio = getContrastRatio(bg, darkInk);
      const lightRatio = getContrastRatio(bg, lightInk);
      const chosenRatio = chosen === '222.2 84% 4.9%' ? darkRatio : lightRatio;
      expect(chosenRatio).toBe(Math.max(darkRatio, lightRatio));
      expect(chosenRatio).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('adapts bright light-mode accents for dark mode while preserving already-dark accents', () => {
    const adapted = parseHsl(adaptAccentForDarkMode('hsl(64 67% 70%)'))!;
    expect(adapted.h).toBe(64);
    expect(adapted.l).toBeGreaterThanOrEqual(36);
    expect(adapted.l).toBeLessThanOrEqual(48);

    // Already balanced/dark accents remain unchanged
    expect(adaptAccentForDarkMode('hsl(146 66% 36%)')).toBe('hsl(146 66% 36%)');
  });

  it('generates --brand-accent* vars for light and dark themes and honors darkAccentColor', () => {
    const lightVars = generateBrandAccentCssVars(
      { accentColor: 'hsl(64 67% 70%)' },
      false,
    );
    expect(lightVars['--brand-accent']).toBe('64 67% 70%');
    expect(lightVars['--brand-accent-foreground']).toBe('222.2 84% 4.9%');

    const autoDarkVars = generateBrandAccentCssVars(
      { accentColor: 'hsl(64 67% 70%)' },
      true,
    );
    expect(autoDarkVars['--brand-accent']).not.toBe('64 67% 70%');
    expect(autoDarkVars['--brand-accent-foreground']).toBeDefined();

    const explicitDarkVars = generateBrandAccentCssVars(
      {
        accentColor: 'hsl(64 67% 70%)',
        darkAccentColor: 'hsl(64 55% 28%)',
      },
      true,
    );
    expect(explicitDarkVars['--brand-accent']).toBe('64 55% 28%');
    expect(explicitDarkVars['--brand-accent-foreground']).toBe('0 0% 98%');
  });
});
