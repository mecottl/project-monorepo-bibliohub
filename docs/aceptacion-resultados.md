# Resultados de las pruebas de aceptación automatizadas

Ejecutadas con `node apps/backend/scripts/aceptacion.mjs` contra http://localhost:2077/api el 1/12/2026, 4:58:54 p.m..

**22 de 22 casos aprobados.**

| Caso | Descripción | Resultado | Evidencia |
|---|---|---|---|
| CA-INV-01 | Crear libro con stock inicial | Aprobado | Libro 8938d5c6 con stock 10 |
| CA-INV-02 | Búsqueda por título, autor y género | Aprobado | título, género y autor («J. K. Rowling») devuelven el libro esperado |
| CA-INV-03 | Movimiento de inventario: entrada, salida y rechazo de stock negativo | Aprobado | 10 → 15 → 12; salida de 999 rechazada (400) |
| CA-INV-04 | Alerta de stock bajo | Aprobado | Libro con stock = mínimo aparece en la alerta |
| CA-CAJ-01 | El POS exige turno abierto; se abre con fondo inicial | Aprobado | Sin turno: 400 · turno abierto con fondo $500 · segundo turno: 409 |
| CA-VEN-01 | Venta en efectivo: descuenta stock, crea cliente por teléfono y acumula puntos | Aprobado | Total 400.00, 40 puntos, stock 12 → 10, cliente solo-teléfono creado |
| CA-VEN-02 | Venta con stock insuficiente se rechaza | Aprobado | Rechazada con 400 |
| CA-VEN-03 | Canje de puntos como descuento en una venta | Aprobado | Canjeó 10 puntos: descuento $10.00 |
| CA-DEV-01 | Devolución parcial: repone stock, reembolsa lo pagado en efectivo y bloquea repetir o cancelar | Aprobado | Reembolso $190 (proporcional a lo pagado), stock 9 → 10; devolver de más y cancelar: 400 |
| CA-PUN-01 | Nivel del cliente y puntos por vencer | Aprobado | Nivel Bronce (×1), compras del año $400, caducidad desactivada |
| CA-CLI-01 | Registro en línea con un teléfono ya conocido conserva sus puntos | Aprobado | Cuenta activada; resumen de puntos: {"saldo":30,"nivel":{"nivel":"Bronce","multiplicador":1,"comprasAnio":400,"sigui |
| CA-CLI-02 | El cliente ve su compra en tienda en el historial | Aprobado | Historial de tienda incluye la venta del mostrador |
| CA-ONL-01 | Compra en línea con tarjeta (Stripe test): pedido pagado y stock descontado | Aprobado | Pedido E769AB4B recibido/pagado, stock 10 → 9 |
| CA-ONL-02 | Seguimiento del pedido hasta entregarlo | Aprobado | recibido → en preparación → listo → entregado visible para el cliente; retroceso rechazado |
| CA-ONL-03 | Cancelar un pedido pagado reembolsa en Stripe, repone stock y revierte puntos | Aprobado | Cancelado/reembolsado, stock repuesto y puntos 50 (sin cambio), reembolso re_3Ui00cEKWkL7PNTV15LW89mU (20000 centavos) |
| CA-VEN-04 | Cancelar una venta en tienda repone stock y revierte puntos | Aprobado | Stock 9 → 11; puntos 50 → 10; venta cancelada |
| CA-CAJ-02 | Corte de caja: esperado = fondo + efectivo − devoluciones, con diferencia | Aprobado | Esperado $500, contado $501, diferencia +$1; segundo cierre: 400; aparece en el historial |
| CA-PRO-01 | Registrar proveedor y pedido de reposición | Aprobado | Pedido de compra 57ab2052 en estado pendiente |
| CA-PRO-02 | Recepción parcial y total suma stock y actualiza el estado | Aprobado | recibido_parcial → recibido; stock 11 → 21 |
| CA-PRO-03 | Historial de precios por proveedor y por libro | Aprobado | Precio 111.50 visible por proveedor y por libro; sin filtro → 400 |
| CA-REP-01 | Reportes de ventas, más vendidos, rendimiento e historial | Aprobado | ventas: 2 · libros-mas-vendidos: 9 · rendimiento-empleados: 8 · historial-ventas: 15 |
| CA-SEG-01 | Control de acceso por rol | Aprobado | Anónimo 401 · cliente 403 en admin · cajero ve ventas (200) y no ajusta inventario (403) |
