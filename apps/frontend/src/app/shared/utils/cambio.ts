/** Cambio a devolver en centavos exactos; `null` si lo recibido no cubre el total o no es un número válido. */
export function calcularCambio(recibido: string | number, total: number): number | null {
  const monto = typeof recibido === 'number' ? recibido : Number(recibido.trim().replace(',', '.'));
  if (!recibido || !Number.isFinite(monto) || monto < 0) return null;
  const centavos = Math.round(monto * 100) - Math.round(total * 100);
  return centavos < 0 ? null : centavos / 100;
}
