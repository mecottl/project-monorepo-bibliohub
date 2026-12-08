# Pruebas de aceptación — BiblioHub

Evidencia para el objetivo específico 7 del Informe Técnico: *validar el funcionamiento del sistema
a través de pruebas unitarias, de integración y de aceptación con usuarios.*

## 1. Pruebas automáticas (estado al 1 de diciembre de 2026)

| Capa | Herramienta | Resultado | Qué cubre |
|---|---|---|---|
| Backend, unitarias | Jest | 23 suites, **117 pruebas** | Servicios de pagos y checkout (webhook, pago fallido, idempotencia), cuenta y tarjetas, SEO, recomendaciones, historial de precios, reportes, consulta de ISBN, almacenamiento de portadas, importación de libros, corte de caja, devoluciones parciales y seguridad de sesión |
| Backend, integración (e2e) | Jest + PostgreSQL | 2 suites, **26 pruebas** | Mapa de rutas con sus roles (acceso público, admin, cajero, cliente) y paridad con las funciones SQL (`confirmar_venta_pos`, `confirmar_pedido_linea`, `cancelar_venta`) |
| Web | Vitest (Angular) | 13 archivos, **52 pruebas** | Aceptación de términos, páginas legales, etiquetas con código de barras, comprobantes, reportes en PDF, cambio en caja, ISBN, precios de proveedores, carrito y SEO |
| Móvil | `flutter test` | **134 pruebas** | Modelos, autenticación, catálogo, carrito, checkout, pedidos, cuenta y lista de deseos |

Se ejecutan en cada pull request (`.github/workflows/ci.yml`): formato, compilación, pruebas
unitarias, carga del esquema en un PostgreSQL y pruebas e2e.

## 2. Casos de aceptación automatizados (punta a punta por API)

`node apps/backend/scripts/aceptacion.mjs` ejecuta 22 casos contra el backend en marcha, incluido un
cobro real en Stripe en modo test y su reembolso. El último resultado queda en
[`aceptacion-resultados.md`](aceptacion-resultados.md).

| Módulo del Anexo III | Casos |
|---|---|
| Inventario de libros | CA-INV-01 a 04: alta de libro, búsqueda por título, autor y género, entradas y salidas de stock, alerta de stock bajo |
| Ventas en tienda física | CA-VEN-01 a 04: venta en efectivo con puntos, rechazo por stock insuficiente, canje de puntos, cancelación con reposición de stock y reverso de puntos |
| Devoluciones | CA-DEV-01: devolución parcial con reposición de stock y reembolso proporcional en efectivo; no se puede devolver de más ni cancelar la venta completa después |
| Caja | CA-CAJ-01 y 02: el POS exige turno abierto, apertura con fondo, corte con efectivo esperado, contado y diferencia, historial de cortes |
| Niveles y caducidad de puntos | CA-PUN-01: nivel del cliente, siguiente nivel y puntos por vencer |
| Clientes y programa de lealtad | CA-CLI-01 y 02: un cliente «solo teléfono» conserva sus puntos al registrarse en línea y ve su historial |
| Compras en línea | CA-ONL-01 a 03: compra con tarjeta, seguimiento hasta la entrega, cancelación con reembolso en Stripe |
| Proveedores y compras | CA-PRO-01 a 03: pedido de reposición, recepción parcial y total, historial de precios |
| Reportes | CA-REP-01 |
| Seguridad | CA-SEG-01: acceso por rol (anónimo, cliente, cajero, admin) |

## 3. Casos de aceptación con interfaz (para ejecutar con un usuario)

Se ejecutan con el sistema en marcha, anotando el resultado y guardando una captura como evidencia
(anexo del reporte final). La columna «Desarrollo» indica lo que ya se comprobó mientras se construía;
«Ejecución» se llena al recorrer el caso con un usuario.

### Web

| ID | Caso | Pasos | Resultado esperado | Desarrollo | Ejecución |
|---|---|---|---|---|---|
| WEB-01 | Registro con aceptación de términos | Abrir «Crear cuenta», llenar teléfono y contraseña | «Crear cuenta» sigue deshabilitado hasta marcar la casilla de términos | ✔ | ☐ |
| WEB-02 | Búsqueda en la tienda | Buscar por título, autor y género; abrir una ficha | Resultados correctos; la ficha muestra «Quienes compraron esto también compraron» | ✔ | ☐ |
| WEB-03 | Compra como invitado | Agregar al carrito, pagar con la tarjeta de prueba 4242 4242 4242 4242, imprimir comprobante | Pedido creado; el comprobante muestra folio, libros y totales | ☐ | ☐ |
| WEB-04 | Compra como cliente con puntos | Iniciar sesión, canjear puntos en el pago, pagar | Total con descuento; puntos ganados en Mi cuenta | ☐ | ☐ |
| WEB-05 | Seguimiento del pedido | Mi cuenta → Mis compras → detalle | La línea de tiempo coincide con el estado que fija el admin | ☐ | ☐ |
| WEB-06 | Punto de venta | Como cajero, buscar libros, cobrar en efectivo con teléfono de cliente, imprimir ticket | Ticket con folio, libros, total y puntos; stock descontado | ☐ | ☐ |
| WEB-07 | Inventario | Registrar entrada y salida; seleccionar libros e imprimir etiquetas | Stock actualizado; hoja de etiquetas con código de barras | ☐ | ☐ |
| WEB-08 | Proveedores | Crear pedido de compra, recibir parcialmente, abrir «Precios» | Stock sumado; historial y comparación de precios | ☐ | ☐ |
| WEB-09 | Reportes y panel | Abrir dashboard y reportes | Datos consistentes con las ventas registradas | ☐ | ☐ |
| WEB-10 | Responsive y modo oscuro | Revisar tienda y panel a 375 px y en modo oscuro | Sin desbordes; contraste legible | ☐ | ☐ |

### Móvil (Android)

| ID | Caso | Pasos | Resultado esperado | Desarrollo | Ejecución |
|---|---|---|---|---|---|
| MOV-01 | Registro e inicio de sesión | Crear cuenta y volver a entrar | Sesión persistente | ✔ | ☐ |
| MOV-02 | Catálogo | Buscar por título y filtrar por género | Resultados paginados y portadas | ✔ | ☐ |
| MOV-03 | Compra con tarjeta | Carrito → entrega → pago con PaymentSheet (tarjeta de prueba) | Pedido confirmado con número de orden | ✔ | ☐ |
| MOV-04 | Tarjeta guardada | Guardar una tarjeta en el pago y usarla en otra compra | Aparece como opción de pago | ✔ | ☐ |
| MOV-05 | Mis pedidos | Abrir un pedido en línea y una compra en tienda | Línea de tiempo y totales; botón de compartir comprobante | ✔ (compartir: pendiente) | ☐ |
| MOV-06 | Cuenta | Revisar puntos, direcciones y contraseña | Datos coherentes con la web | ✔ | ☐ |
| MOV-07 | Lista de deseos | Marcar con corazón y mover al carrito | Se refleja en la lista | ✔ | ☐ |
