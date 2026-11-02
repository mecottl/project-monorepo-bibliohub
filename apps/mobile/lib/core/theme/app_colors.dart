import 'package:flutter/material.dart';

/// Tokens de color de la tienda web (`apps/frontend/src/styles/variables.css`),
/// para que la app se vea igual en claro y oscuro.
@immutable
class BiblioColors extends ThemeExtension<BiblioColors> {
  const BiblioColors({
    required this.crema,
    required this.beige,
    required this.cafeClaro,
    required this.cafeMedio,
    required this.cafeOscuro,
    required this.acentoTexto,
    required this.negroSuave,
    required this.grisOscuro,
    required this.grisClaro,
    required this.morado,
    required this.moradoTexto,
    required this.error,
    required this.errorTexto,
    required this.errorFondo,
    required this.exitoTexto,
    required this.exitoFondo,
    required this.avisoTexto,
    required this.avisoFondo,
    required this.superficie,
    required this.superficieSuave,
  });

  final Color crema;
  final Color beige;
  final Color cafeClaro;
  final Color cafeMedio;
  final Color cafeOscuro;
  final Color acentoTexto;
  final Color negroSuave;
  final Color grisOscuro;
  final Color grisClaro;
  final Color morado;
  final Color moradoTexto;
  final Color error;
  final Color errorTexto;
  final Color errorFondo;
  final Color exitoTexto;
  final Color exitoFondo;
  final Color avisoTexto;
  final Color avisoFondo;
  final Color superficie;
  final Color superficieSuave;

  static const claro = BiblioColors(
    crema: Color(0xFFF5F1E8),
    beige: Color(0xFFE8DFD1),
    cafeClaro: Color(0xFFC8A97E),
    cafeMedio: Color(0xFF8C6440),
    cafeOscuro: Color(0xFF6B4F3A),
    acentoTexto: Color(0xFF7A5636),
    negroSuave: Color(0xFF2B2B2B),
    grisOscuro: Color(0xFF555555),
    grisClaro: Color(0xFF6A6A6A),
    morado: Color(0xFF7C5CFF),
    moradoTexto: Color(0xFF5C3FCC),
    error: Color(0xFFE53935),
    errorTexto: Color(0xFFB3261E),
    errorFondo: Color(0xFFFBE7E5),
    exitoTexto: Color(0xFF1F7A3D),
    exitoFondo: Color(0xFFE9F5EE),
    avisoTexto: Color(0xFFA05A00),
    avisoFondo: Color(0xFFFDF1DF),
    superficie: Color(0xFFFFFFFF),
    superficieSuave: Color(0xFFFFFAF3),
  );

  static const oscuro = BiblioColors(
    crema: Color(0xFF16130F),
    beige: Color(0xFF3A3129),
    cafeClaro: Color(0xFFA5825B),
    cafeMedio: Color(0xFF8C6440),
    cafeOscuro: Color(0xFFECD3AD),
    acentoTexto: Color(0xFFE0C095),
    negroSuave: Color(0xFFF1EBE0),
    grisOscuro: Color(0xFFC9BFAE),
    grisClaro: Color(0xFFA09684),
    morado: Color(0xFF7657F0),
    moradoTexto: Color(0xFFB9A5FB),
    error: Color(0xFFEF6B66),
    errorTexto: Color(0xFFF5A29D),
    errorFondo: Color(0xFF3D201E),
    exitoTexto: Color(0xFF7FD89A),
    exitoFondo: Color(0xFF1C3326),
    avisoTexto: Color(0xFFF2BD6B),
    avisoFondo: Color(0xFF3B2F1A),
    superficie: Color(0xFF211C17),
    superficieSuave: Color(0xFF2A231C),
  );

  // Los dos temas son fijos (no se animan entre sí), así que no hay mezcla ni copia parcial.
  @override
  BiblioColors copyWith() => this;

  @override
  BiblioColors lerp(covariant BiblioColors? other, double t) =>
      t < 0.5 || other == null ? this : other;
}

extension BiblioColorsContext on BuildContext {
  BiblioColors get colores => Theme.of(this).extension<BiblioColors>()!;
}
