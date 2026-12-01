# Resultados de las pruebas de aceptación automatizadas

Ejecutadas con `node apps/backend/scripts/aceptacion.mjs` contra http://localhost:2077/api el 1/12/2026, 4:23:24 p.m..

**20 de 20 casos aprobados.**

| Caso      | Descripción                                                                    | Resultado | Evidencia                                                                                                              |
| --------- | ------------------------------------------------------------------------------ | --------- | ---------------------------------------------------------------------------------------------------------------------- |
| CA-INV-01 | Crear libro con stock inicial                                                  | Aprobado  | Libro 5bf53987 con stock 10                                                                                            |
| CA-INV-02 | Búsqueda por título, autor y género                                            | Aprobado  | título, género y autor («J. K. Rowling») devuelven el libro esperado                                                   |
| CA-INV-03 | Movimiento de inventario: entrada, salida y rechazo de stock negativo          | Aprobado  | 10 → 15 → 12; salida de 999 rechazada (400)                                                                            |
| CA-INV-04 | Alerta de stock bajo                                                           | Aprobado  | Libro con stock = mínimo aparece en la alerta                                                                          |
| CA-CAJ-01 | El POS exige turno abierto; se abre con fondo inicial                          | Aprobado  | Sin turno: 400 · turno abierto con fondo $500 · segundo turno: 409                                                     |
| CA-VEN-01 | Venta en efectivo: descuenta stock, crea cliente por teléfono y acumula puntos | Aprobado  | Total 400.00, 40 puntos, stock 12 → 10, cliente solo-teléfono creado                                                   |
| CA-VEN-02 | Venta con stock insuficiente se rechaza                                        | Aprobado  | Rechazada con 400                                                                                                      |
| CA-VEN-03 | Canje de puntos como descuento en una venta                                    | Aprobado  | Canjeó 10 puntos: descuento $10.00                                                                                     |
| CA-CLI-01 | Registro en línea con un teléfono ya conocido conserva sus puntos              | Aprobado  | Cuenta activada; resumen de puntos: {"saldo":49,"pesosPorPunto":10,"pesosPorPuntoCanjeado":1,"movimientos":[{"id":"0   |
| CA-CLI-02 | El cliente ve su compra en tienda en el historial                              | Aprobado  | Historial de tienda incluye la venta del mostrador                                                                     |
| CA-ONL-01 | Compra en línea con tarjeta (Stripe test): pedido pagado y stock descontado    | Aprobado  | Pedido 8A5865EC recibido/pagado, stock 9 → 8                                                                           |
| CA-ONL-02 | Seguimiento del pedido hasta entregarlo                                        | Aprobado  | recibido → en preparación → listo → entregado visible para el cliente; retroceso rechazado                             |
| CA-ONL-03 | Cancelar un pedido pagado reembolsa en Stripe, repone stock y revierte puntos  | Aprobado  | Cancelado/reembolsado, stock repuesto y puntos 69 (sin cambio), reembolso re_3UhzSGEKWkL7PNTV0qzWk9yB (20000 centavos) |
| CA-VEN-04 | Cancelar una venta en tienda repone stock y revierte puntos                    | Aprobado  | Stock 8 → 10; puntos 69 → 29; venta cancelada                                                                          |
| CA-CAJ-02 | Corte de caja: esperado = fondo + efectivo − devoluciones, con diferencia      | Aprobado  | Esperado $690, contado $691, diferencia +$1; segundo cierre: 400; aparece en el historial                              |
| CA-PRO-01 | Registrar proveedor y pedido de reposición                                     | Aprobado  | Pedido de compra 630e9d67 en estado pendiente                                                                          |
| CA-PRO-02 | Recepción parcial y total suma stock y actualiza el estado                     | Aprobado  | recibido_parcial → recibido; stock 10 → 20                                                                             |
| CA-PRO-03 | Historial de precios por proveedor y por libro                                 | Aprobado  | Precio 111.50 visible por proveedor y por libro; sin filtro → 400                                                      |
| CA-REP-01 | Reportes de ventas, más vendidos, rendimiento e historial                      | Aprobado  | ventas: 2 · libros-mas-vendidos: 8 · rendimiento-empleados: 6 · historial-ventas: 15                                   |
| CA-SEG-01 | Control de acceso por rol                                                      | Aprobado  | Anónimo 401 · cliente 403 en admin · cajero ve ventas (200) y no ajusta inventario (403)                               |
