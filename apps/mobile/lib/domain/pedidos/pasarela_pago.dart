import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_stripe/flutter_stripe.dart';

import '../../core/config/env.dart';
import '../../core/http/api_exception.dart';

/// Cómo terminó un intento de pago.
sealed class ResultadoPago {
  const ResultadoPago();
}

class PagoExitoso extends ResultadoPago {
  const PagoExitoso();
}

class PagoCancelado extends ResultadoPago {
  const PagoCancelado();
}

class PagoFallido extends ResultadoPago {
  const PagoFallido(this.mensaje);

  final String mensaje;
}

/// Pasarela que cobra un `clientSecret` ya creado por el servidor. Abstracta para
/// poder probar el checkout sin Stripe.
abstract class PasarelaPago {
  /// Hoja de pago con tarjeta nueva (PaymentSheet de Stripe).
  Future<ResultadoPago> pagarConTarjetaNueva(
    String clientSecret, {
    required String etiquetaBoton,
  });

  /// Guarda una tarjeta nueva en la cuenta (SetupIntent), sin cobrar nada.
  Future<ResultadoPago> guardarTarjeta(String setupClientSecret);

  /// Cobra con una tarjeta guardada (`pm_…`) del cliente.
  Future<ResultadoPago> pagarConTarjetaGuardada(
    String clientSecret,
    String metodoPagoId,
  );
}

class StripePasarela implements PasarelaPago {
  bool _lista = false;

  Future<void> _preparar() async {
    if (Env.stripePublishableKey.isEmpty) {
      throw const ApiException(
        'El pago con tarjeta no está configurado en esta versión de la app '
        '(falta STRIPE_PUBLISHABLE_KEY).',
      );
    }
    if (_lista) return;
    Stripe.publishableKey = Env.stripePublishableKey;
    await Stripe.instance.applySettings();
    _lista = true;
  }

  @override
  Future<ResultadoPago> pagarConTarjetaNueva(
    String clientSecret, {
    required String etiquetaBoton,
  }) => _ejecutar(() async {
    await Stripe.instance.initPaymentSheet(
      paymentSheetParameters: SetupPaymentSheetParameters(
        paymentIntentClientSecret: clientSecret,
        merchantDisplayName: 'BiblioHub',
        style: ThemeMode.system,
        primaryButtonLabel: etiquetaBoton,
        allowsDelayedPaymentMethods: false,
      ),
    );
    await Stripe.instance.presentPaymentSheet();
  });

  @override
  Future<ResultadoPago> guardarTarjeta(String setupClientSecret) =>
      _ejecutar(() async {
        await Stripe.instance.initPaymentSheet(
          paymentSheetParameters: SetupPaymentSheetParameters(
            setupIntentClientSecret: setupClientSecret,
            merchantDisplayName: 'BiblioHub',
            style: ThemeMode.system,
            primaryButtonLabel: 'Guardar tarjeta',
          ),
        );
        await Stripe.instance.presentPaymentSheet();
      });

  @override
  Future<ResultadoPago> pagarConTarjetaGuardada(
    String clientSecret,
    String metodoPagoId,
  ) => _ejecutar(() async {
    final intento = await Stripe.instance.confirmPayment(
      paymentIntentClientSecret: clientSecret,
      data: PaymentMethodParams.cardFromMethodId(
        paymentMethodData: PaymentMethodDataCardFromMethod(
          paymentMethodId: metodoPagoId,
        ),
      ),
    );
    if (intento.status != PaymentIntentsStatus.Succeeded) {
      throw const ApiException('El pago no se pudo completar.');
    }
  });

  Future<ResultadoPago> _ejecutar(Future<void> Function() accion) async {
    try {
      await _preparar();
      await accion();
      return const PagoExitoso();
    } on StripeException catch (e) {
      if (e.error.code == FailureCode.Canceled) return const PagoCancelado();
      return PagoFallido(
        e.error.localizedMessage ?? 'No se pudo completar el pago.',
      );
    } on ApiException catch (e) {
      return PagoFallido(e.message);
    }
  }
}

final pasarelaPagoProvider = Provider<PasarelaPago>((ref) => StripePasarela());
