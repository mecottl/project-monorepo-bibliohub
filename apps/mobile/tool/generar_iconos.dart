// Genera las imágenes fuente del ícono y de la pantalla de arranque a partir del logo:
//   assets/icon/icono.png               logo sobre el crema de la marca (iOS y Android clásico)
//   assets/icon/primer_plano.png        logo ajustado a la zona segura del ícono adaptativo
//                                       (también sirve de ícono monocromático en Android 13+)
//   assets/splash/splash.png            logo centrado para la pantalla nativa de arranque
//   assets/splash/splash_oscuro.png     ídem con el logo blanco, para modo oscuro
//   assets/splash/splash_android12*.png ídem para el splash de Android 12+ (lienzo de 1152 px)
//
// Uso: dart run tool/generar_iconos.dart && dart run flutter_launcher_icons
//      dart run flutter_native_splash:create
import 'dart:io';

import 'package:image/image.dart' as img;

final crema = img.ColorRgba8(0xF5, 0xF1, 0xE8, 0xFF);

img.Image componer(
  img.Image logo,
  double escala, {
  int lado = 1024,
  img.Color? fondo,
}) {
  final lienzo = img.Image(width: lado, height: lado, numChannels: 4);
  if (fondo != null) img.fill(lienzo, color: fondo);
  final ancho = (lado * escala).round();
  final reducido = img.copyResize(
    logo,
    width: ancho,
    height: ancho,
    interpolation: img.Interpolation.cubic,
  );
  final margen = (lado - ancho) ~/ 2;
  return img.compositeImage(lienzo, reducido, dstX: margen, dstY: margen);
}

void guardar(String ruta, img.Image imagen) {
  File(ruta)
    ..createSync(recursive: true)
    ..writeAsBytesSync(img.encodePng(imagen));
}

void main() {
  final logo = img.decodePng(File('assets/images/logo.png').readAsBytesSync())!;
  final blanco = img.decodePng(
    File('assets/images/logo_blanco.png').readAsBytesSync(),
  )!;

  guardar('assets/icon/icono.png', componer(logo, 0.70, fondo: crema));
  // flutter_launcher_icons ya deja un margen del 16 % por lado al primer plano, así que
  // el logo ocupa el 86 % de esta imagen para quedar dentro de la zona segura del ícono
  // adaptativo (66 dp sobre 108 dp, ~61 %).
  guardar('assets/icon/primer_plano.png', componer(logo, 0.86));

  // Pantalla de arranque: el lienzo de 1024 px se muestra a 256 dp y el logo a 115 dp
  // (45 %), el mismo tamaño que tiene en SplashPage y en el splash de Android 12+, para que no haya salto visual.
  guardar('assets/splash/splash.png', componer(logo, 0.45));
  guardar('assets/splash/splash_oscuro.png', componer(blanco, 0.45));
  // Android 12+: el ícono se recorta en un círculo de 768 px sobre un lienzo de 1152 px.
  guardar(
    'assets/splash/splash_android12.png',
    componer(logo, 0.40, lado: 1152),
  );
  guardar(
    'assets/splash/splash_android12_oscuro.png',
    componer(blanco, 0.40, lado: 1152),
  );
  stdout.writeln('Imágenes generadas en assets/icon/ y assets/splash/');
}
