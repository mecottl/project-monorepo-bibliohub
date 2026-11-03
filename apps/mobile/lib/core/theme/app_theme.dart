import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

import 'app_colors.dart';

/// Tema claro/oscuro con la paleta y tipografía de la tienda web
/// (Playfair Display para títulos, Inter para la interfaz).
class AppTheme {
  static ThemeData get claro =>
      _construir(Brightness.light, BiblioColors.claro);
  static ThemeData get oscuro =>
      _construir(Brightness.dark, BiblioColors.oscuro);

  static ThemeData _construir(Brightness brillo, BiblioColors c) {
    final esquema = ColorScheme(
      brightness: brillo,
      primary: c.cafeMedio,
      onPrimary: Colors.white,
      secondary: c.cafeClaro,
      onSecondary: Colors.black,
      error: c.errorTexto,
      onError: Colors.white,
      surface: c.superficie,
      onSurface: c.negroSuave,
      surfaceContainerHighest: c.beige,
      outline: c.beige,
    );

    final base = GoogleFonts.interTextTheme(
      ThemeData(brightness: brillo).textTheme,
    ).apply(bodyColor: c.negroSuave, displayColor: c.negroSuave);
    final titulo = GoogleFonts.playfairDisplay(
      color: c.negroSuave,
      fontWeight: FontWeight.w600,
    );
    final textos = base.copyWith(
      displaySmall: titulo.copyWith(fontSize: 34),
      headlineMedium: titulo.copyWith(fontSize: 28),
      headlineSmall: titulo.copyWith(fontSize: 24),
      titleLarge: titulo.copyWith(fontSize: 20),
    );

    final forma = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(10),
    );

    return ThemeData(
      useMaterial3: true,
      brightness: brillo,
      colorScheme: esquema,
      scaffoldBackgroundColor: c.crema,
      textTheme: textos,
      extensions: [c],
      appBarTheme: AppBarTheme(
        backgroundColor: c.superficie,
        foregroundColor: c.negroSuave,
        elevation: 0,
        scrolledUnderElevation: 1,
        centerTitle: false,
      ),
      cardTheme: CardThemeData(
        color: c.superficie,
        elevation: 1,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
          shape: forma,
          textStyle: base.labelLarge?.copyWith(fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
          foregroundColor: c.acentoTexto,
          side: BorderSide(color: c.cafeClaro),
          shape: forma,
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: c.superficie,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(color: c.beige),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(color: c.beige),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(color: c.cafeMedio, width: 2),
        ),
        hintStyle: TextStyle(color: c.grisClaro),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: c.superficie,
        side: BorderSide(color: c.beige),
        labelStyle: base.labelLarge?.copyWith(color: c.negroSuave),
        shape: const StadiumBorder(),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: c.superficie,
        indicatorColor: c.beige,
        labelTextStyle: WidgetStatePropertyAll(
          base.labelMedium?.copyWith(color: c.negroSuave),
        ),
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.selected) ? c.superficie : c.cafeMedio,
        ),
        trackColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.selected) ? c.cafeMedio : c.superficie,
        ),
        trackOutlineColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.selected) ? c.cafeMedio : c.grisClaro,
        ),
      ),
      dividerTheme: DividerThemeData(color: c.beige, space: 1),
    );
  }
}
