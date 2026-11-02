/// Riverpod 3 reintenta solo los providers que fallan, y mientras tanto la pantalla
/// seguiría "cargando". Aquí un error se muestra enseguida y el usuario decide reintentar.
Duration? sinReintentos(int intento, Object error) => null;
