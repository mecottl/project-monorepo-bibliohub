import { calcularCambio } from './cambio';

describe('calcularCambio', () => {
  it('devuelve el cambio exacto', () => {
    expect(calcularCambio('500', 437.5)).toBe(62.5);
    expect(calcularCambio(100, 100)).toBe(0);
    expect(calcularCambio('0.3', 0.1)).toBe(0.2);
  });

  it('acepta coma decimal', () => {
    expect(calcularCambio('50,5', 40)).toBe(10.5);
  });

  it('devuelve null si no alcanza o el valor no es válido', () => {
    expect(calcularCambio('99.99', 100)).toBeNull();
    expect(calcularCambio('', 10)).toBeNull();
    expect(calcularCambio('abc', 10)).toBeNull();
    expect(calcularCambio('-5', 0)).toBeNull();
  });
});
