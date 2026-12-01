# Decisiones técnicas

Bitácora corta de decisiones no obvias desde el código y de por qué se tomaron, para no revertirlas
sin contexto. Cada entrada lleva su fecha; las más recientes van primero.

## Sin despliegue en la nube (noviembre de 2026)

**Decisión:** el sistema no se despliega en AWS. `docs/despliegue.md` describe cómo desplegarlo en
cualquier servidor con Node y PostgreSQL, pero no hay infraestructura en la nube.
**Por qué:** se descartó para el alcance de la residencia. El almacenamiento de portadas sigue
siendo local (ver más abajo) y la nube queda como mejora futura.

## Sin avisos por correo (noviembre de 2026)

**Decisión:** no se envían recibos ni cambios de estado por correo. El único correo que sale es el de
seguridad de la cuenta (recuperar contraseña y aviso de cuenta bloqueada), mediante `EMAIL_SERVICE`
(`EMAIL_DRIVER=console|smtp`). El estado de un pedido se consulta en «Mi cuenta» y el comprobante se
imprime desde el sitio o se comparte desde la app móvil.
**Por qué:** se priorizó cumplir los requisitos del Anexo III; los avisos por correo quedaron como
trabajo posterior. El aviso de privacidad refleja esto.

## Pagos en modo de prueba (vigente)

**Decisión:** todo cobro usa las llaves de prueba de Stripe, tanto el checkout en línea como el POS
(terminal simulada). No se mueve dinero real.
**Por qué:** el proyecto es una residencia; el flujo completo (cobro, reembolso, webhook) se prueba
sin riesgo. La terminal física va detrás de la interfaz `PagoPresencial`, de modo que otro proveedor
(por ejemplo Clip, issue #37) se agrega sin tocar el resto.

## SEO del lado del cliente, sin SSR (noviembre de 2026)

**Decisión:** las metaetiquetas y el JSON-LD de cada libro los pone `SeoService` en el navegador;
`sitemap.xml` y `robots.txt` los sirve el backend fuera de `/api`.
**Por qué:** renderizar en el servidor (SSR o prerender) exigía otra infraestructura para un
beneficio marginal en este alcance. Si se necesita, el sitemap ya enumera las URL a prerenderizar.

## Monorepo con Nx, sin ESLint ni librerías compartidas (vigente)

**Decisión:** Nx sobre pnpm para ejecutar compilación y pruebas; Prettier como único formateo. No hay
`libs/` compartidas entre frontend y backend, y los límites entre capas se mantienen por convención.
**Por qué:** simplicidad. Se reevaluará si aparecen tipos duplicados. Ver `AGENTS.md`.

## Almacenamiento de portadas: disco local ahora, S3 después (agosto de 2026)

**Decisión:** las portadas se guardan en `apps/backend/uploads/portadas/` y se sirven como estáticos
fuera de `/api`. Existe una interfaz `StorageService` con una sola implementación,
`LocalStorageService`; se elige con `STORAGE_DRIVER` (por defecto `local`).
**Por qué:** evita acoplar el proyecto a un proveedor. Para usar S3 bastaría una
`S3StorageService` que implemente la misma interfaz.
**Columna:** `libro.imagen_key` guarda la ruta relativa (`portadas/uuid.jpg`), nunca la URL
completa; `imagenUrl` se calcula al responder.

## `puntos_saldo` como caché, `transaccion_puntos` como libro contable (agosto de 2026)

**Decisión:** `PATCH /clientes/:id` no permite editar `puntos_saldo`. Todo cambio de saldo pasa por
una vía transaccional que también escribe en `transaccion_puntos` (ver
[`reglas-de-negocio.md`](reglas-de-negocio.md)).
**Por qué:** el primer DTO permitía editar el saldo sin dejar rastro contable, y las pruebas manuales
dejaron dos clientes con saldo desincronizado que hubo que reconciliar.

## `cliente.nombre` es nullable: clientes «solo teléfono» (agosto de 2026)

**Decisión:** `nombre` pasó de `NOT NULL` a nullable y se agregó `POST /clientes` para crear un
cliente con solo el teléfono.
**Por qué:** un cliente acumula puntos en el mostrador con su número, sin nombre; el nombre se agrega
si después se registra en línea.

## Documentación: `docs/` para lo técnico, Drive para lo académico (diciembre de 2026)

**Decisión:** la documentación técnica y de negocio vive en `docs/` y cambia con el código. En Drive
quedan solo los documentos oficiales y académicos (anexos, reportes y plantillas). El estado del
trabajo se lleva en los issues de GitHub; ya no hay un `TODO-general`.
**Por qué:** los documentos sueltos se desactualizaban entre sesiones y contradecían al código.
