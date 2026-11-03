import { elegirPredeterminada } from './cuenta.service';

describe('elegirPredeterminada', () => {
  const visa = { id: 'pm_visa', created: 100 };
  const master = { id: 'pm_master', created: 200 };

  it('respeta la tarjeta marcada en Stripe', () => {
    expect(elegirPredeterminada([master, visa], 'pm_master')).toBe('pm_master');
  });

  it('sin marcada usa la más antigua, aunque Stripe liste primero la más nueva', () => {
    expect(elegirPredeterminada([master, visa], null)).toBe('pm_visa');
  });

  it('agregar una tarjeta no cambia la predeterminada implícita', () => {
    expect(elegirPredeterminada([visa], null)).toBe('pm_visa');
    expect(elegirPredeterminada([master, visa], null)).toBe('pm_visa');
  });

  it('una marcada que ya no existe se ignora', () => {
    expect(elegirPredeterminada([master, visa], 'pm_borrada')).toBe('pm_visa');
  });

  it('sin tarjetas no hay predeterminada', () => {
    expect(elegirPredeterminada([], null)).toBeNull();
  });
});
