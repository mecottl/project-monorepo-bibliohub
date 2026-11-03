// Genera las imágenes fuente del ícono a partir del logo de la marca:
//   assets/icon/icono.png        logo sobre el crema de la marca (iOS y Android clásico)
//   assets/icon/primer_plano.png logo ajustado a la zona segura del ícono adaptativo
//                                (también sirve de ícono monocromático en Android 13+)
//
// Uso: dart run tool/generar_iconos.dart && dart run flutter_launcher_icons
import 'dart:io';

import 'package:image/image.dart' as img;

const lado = 1024;
final crema = img.ColorRgba8(0xF5, 0xF1, 0xE8, 0xFF);

img.Image componer(img.Image logo, double escala, {img.Color? fondo}) {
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

void main() {
  final logo = img.decodePng(File('assets/images/logo.png').readAsBytesSync())!;
  Directory('assets/icon').createSync(recursive: true);
  File(
    'assets/icon/icono.png',
  ).writeAsBytesSync(img.encodePng(componer(logo, 0.70, fondo: crema)));
  // flutter_launcher_icons ya deja un margen del 16 % por lado al primer plano, así que
  // el logo ocupa el 86 % de esta imagen para quedar dentro de la zona segura del ícono
  // adaptativo (66 dp sobre 108 dp, ~61 %).
  File(
    'assets/icon/primer_plano.png',
  ).writeAsBytesSync(img.encodePng(componer(logo, 0.86)));
  stdout.writeln('Íconos generados en assets/icon/');
}
