import { describe, expect, it } from 'vitest';
import { htmlHojaEtiquetas, isbnAEan13, modulosEan13 } from './etiquetas';

describe('etiquetas', () => {
  it('convierte ISBN-10 y limpia guiones; rechaza dígitos de control malos', () => {
    expect(isbnAEan13('978-0-306-40615-7')).toBe('9780306406157');
    expect(isbnAEan13('0-306-40615-2')).toBe('9780306406157');
    expect(isbnAEan13('9780306406158')).toBeNull();
    expect(isbnAEan13('abc')).toBeNull();
  });

  it('EAN-13 tiene 95 módulos con guardas 101 / 01010 / 101', () => {
    const m = modulosEan13('9780306406157');
    expect(m).toHaveLength(95);
    expect(m.slice(0, 3)).toBe('101');
    expect(m.slice(45, 50)).toBe('01010');
    expect(m.slice(92)).toBe('101');
  });

  it('la hoja escapa el título y cae a texto sin ISBN válido', () => {
    const html = htmlHojaEtiquetas([
      { titulo: '<b>X</b>', isbn: '9780306406157', precio: 199 },
      { titulo: 'Y', isbn: '123', precio: 50.5 },
    ]);
    expect(html).not.toContain('<b>X');
    expect(html).toContain('$199.00');
    expect(html).toContain('<svg');
    expect(html).toContain('ISBN 123');
  });
});
