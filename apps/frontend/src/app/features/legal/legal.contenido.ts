// Texto base de los documentos legales, escrito a partir de lo que el sistema hace hoy. Antes de
// publicarlo en producción debe revisarlo alguien con conocimiento legal; al hacerlo, cambia
// REVISADO_LEGALMENTE a true para quitar el aviso de "versión preliminar".
export const REVISADO_LEGALMENTE = false;
export const ACTUALIZADO = '23 de noviembre de 2026';

export type Documento = 'terminos' | 'privacidad' | 'devoluciones';

export interface SeccionLegal {
  titulo: string;
  parrafos?: string[];
  lista?: string[];
}

export interface ContenidoLegal {
  titulo: string;
  descripcion: string;
  introduccion: string;
  secciones: SeccionLegal[];
}

export const CONTENIDO_LEGAL: Record<Documento, ContenidoLegal> = {
  terminos: {
    titulo: 'Términos y condiciones',
    descripcion: 'Reglas de uso de BiblioHub, de las compras en línea y del programa de puntos.',
    introduccion:
      'Al crear una cuenta o comprar en BiblioHub aceptas estos términos. Léelos con calma; si no estás de acuerdo con alguno, no uses el sitio.',
    secciones: [
      {
        titulo: '1. Quiénes somos y qué ofrecemos',
        parrafos: [
          'BiblioHub es una librería que vende libros en su tienda física y en este sitio. Puedes comprar como invitado o con una cuenta.',
        ],
      },
      {
        titulo: '2. Tu cuenta',
        lista: [
          'Tu usuario es tu número de teléfono de 10 dígitos y eliges una contraseña segura.',
          'Eres responsable de mantener tu contraseña en secreto y de lo que se haga con tu cuenta.',
          'Puedes cerrar tus sesiones en todos los dispositivos desde Mi cuenta.',
          'Los datos que nos des deben ser verdaderos y estar actualizados.',
        ],
      },
      {
        titulo: '3. Precios, disponibilidad y pedidos',
        lista: [
          'Los precios están en pesos mexicanos (MXN) e incluyen los impuestos aplicables, salvo que se indique otra cosa.',
          'Los libros están sujetos a existencias. El carrito no reserva el libro: la disponibilidad se confirma al pagar.',
          'Tu pedido queda registrado cuando el pago se confirma. Después puedes seguir su estado: recibido, en preparación, listo, enviado (solo envíos a domicilio) y entregado.',
          'Podemos cancelar un pedido por falta de existencias, errores evidentes de precio o problemas con el pago; en ese caso se te reembolsa lo pagado.',
        ],
      },
      {
        titulo: '4. Pagos',
        parrafos: [
          'Los pagos con tarjeta los procesa Stripe, un proveedor de pagos externo. BiblioHub no almacena el número completo de tu tarjeta. Si decides guardarla, queda en Stripe y solo vemos la marca, los últimos cuatro dígitos y el vencimiento.',
        ],
      },
      {
        titulo: '5. Entrega',
        lista: [
          'Recoger en tienda: sin costo de envío.',
          'Envío a domicilio: se cobra el costo de envío que ves en el resumen antes de pagar.',
        ],
      },
      {
        titulo: '6. Puntos de lealtad',
        lista: [
          'Ganas puntos con tus compras según la tasa vigente y los puedes canjear como descuento en pedidos posteriores.',
          'Los puntos no tienen valor en efectivo, no se pueden transferir y se ajustan si se cancela la compra que los generó.',
          'Podemos cambiar las tasas de acumulación y de canje; lo ya acumulado se conserva.',
        ],
      },
      {
        titulo: '7. Uso adecuado del sitio',
        parrafos: [
          'No debes intentar acceder a cuentas ajenas, alterar el funcionamiento del sitio ni usarlo para fines ilícitos. Podemos suspender cuentas que lo hagan.',
        ],
      },
      {
        titulo: '8. Propiedad intelectual',
        parrafos: [
          'El sitio, su diseño, el nombre y el logotipo de BiblioHub son nuestros. Las portadas y textos de los libros pertenecen a sus titulares y se muestran para fines de venta.',
        ],
      },
      {
        titulo: '9. Cambios a estos términos',
        parrafos: [
          'Podemos actualizar estos términos. Publicaremos la versión vigente en esta página con su fecha de actualización; seguir usando el sitio implica aceptarla.',
        ],
      },
      {
        titulo: '10. Ley aplicable',
        parrafos: [
          'Estos términos se rigen por las leyes de los Estados Unidos Mexicanos. Para cualquier controversia, las partes se someten a los tribunales competentes, sin perjuicio de los derechos que la Ley Federal de Protección al Consumidor te otorga.',
        ],
      },
    ],
  },
  privacidad: {
    titulo: 'Aviso de privacidad',
    descripcion:
      'Qué datos personales recabamos en BiblioHub, para qué y cómo ejercer tus derechos.',
    introduccion:
      'En cumplimiento de la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP), BiblioHub, como responsable del tratamiento, te informa cómo cuida tus datos personales.',
    secciones: [
      {
        titulo: '1. Datos que recabamos',
        lista: [
          'Identificación y contacto: nombre, teléfono y, si lo das, correo electrónico.',
          'Entrega: direcciones de envío y referencias.',
          'Compras: pedidos, libros, importes, puntos ganados y canjeados.',
          'Acceso: registros de inicio de sesión (fecha, dirección IP y navegador) por seguridad.',
          'Pago: no guardamos tu número de tarjeta; lo procesa Stripe. Conservamos la marca, los últimos cuatro dígitos y el vencimiento si guardas una tarjeta.',
        ],
      },
      {
        titulo: '2. Para qué usamos tus datos',
        parrafos: ['Finalidades necesarias para el servicio:'],
        lista: [
          'Crear y administrar tu cuenta y autenticarte.',
          'Procesar y entregar tus pedidos, y cobrar y reembolsar.',
          'Acumular y canjear tus puntos.',
          'Atender aclaraciones y cumplir obligaciones fiscales y legales.',
          'Proteger la seguridad de las cuentas y prevenir fraudes.',
        ],
      },
      {
        titulo: '3. Finalidades adicionales',
        parrafos: [
          'No usamos tus datos para publicidad ni para enviarte promociones. El estado de tus pedidos lo consultas en Mi cuenta.',
        ],
      },
      {
        titulo: '4. Con quién compartimos tus datos',
        lista: [
          'Stripe, para procesar los pagos con tarjeta.',
          'Servicios de correo electrónico, solo para avisos de seguridad de tu cuenta (recuperar tu contraseña o cuenta bloqueada) si registraste un correo.',
          'Paqueterías, cuando eliges envío a domicilio (nombre, teléfono y dirección).',
          'Autoridades, cuando la ley lo exija.',
        ],
        parrafos: ['No vendemos tus datos personales.'],
      },
      {
        titulo: '5. Tus derechos (ARCO)',
        parrafos: [
          'Puedes acceder a tus datos, rectificarlos, cancelarlos u oponerte a su tratamiento. Varias de estas acciones las haces tú mismo en Mi cuenta (datos, direcciones, tarjetas y contraseña). Para el resto, o para revocar tu consentimiento, escríbenos al contacto indicado al final de este aviso.',
          'Cancelar tus datos no aplica a la información que debemos conservar por obligaciones fiscales o contables, como el registro de ventas.',
        ],
      },
      {
        titulo: '6. Cuánto tiempo los conservamos',
        parrafos: [
          'Mientras tengas una cuenta activa y, después, el tiempo que exijan las obligaciones fiscales y legales aplicables.',
        ],
      },
      {
        titulo: '7. Seguridad',
        parrafos: [
          'Protegemos tus datos con medidas técnicas y administrativas, como contraseñas cifradas, límites de intentos de acceso y sesiones que puedes cerrar. Ningún sistema es infalible; si detectamos una vulneración que afecte tus datos, te lo informaremos.',
        ],
      },
      {
        titulo: '8. Almacenamiento en tu navegador',
        parrafos: [
          'Guardamos en tu navegador tu sesión, tu carrito de invitado y tus preferencias (como el tema claro u oscuro). No usamos estos datos para publicidad.',
        ],
      },
      {
        titulo: '9. Cambios a este aviso',
        parrafos: ['Publicaremos aquí cualquier cambio, con su fecha de actualización.'],
      },
    ],
  },
  devoluciones: {
    titulo: 'Política de devoluciones y cancelaciones',
    descripcion: 'Cómo cancelar un pedido, cuándo se reembolsa y qué pasa con tus puntos.',
    introduccion:
      'Queremos que tu compra salga bien. Esto es lo que puedes esperar si necesitas cancelar o tienes un problema.',
    secciones: [
      {
        titulo: '1. Cancelar un pedido en línea',
        lista: [
          'Contáctanos lo antes posible indicando tu número de orden; lo cancela la tienda mientras el pedido no se haya entregado.',
          'Si ya lo pagaste con tarjeta, se reembolsa el total cobrado al mismo medio de pago. El banco puede tardar algunos días hábiles en reflejarlo.',
          'Un pedido entregado o ya cancelado no puede cancelarse de nuevo.',
        ],
      },
      {
        titulo: '2. Qué pasa con tus puntos',
        parrafos: [
          'Al cancelar un pedido se te devuelven los puntos que canjeaste en él y se descuentan los que habías ganado con esa compra.',
        ],
      },
      {
        titulo: '3. Libros dañados o equivocados',
        parrafos: [
          'Si recibes un libro dañado o distinto al que pediste, avísanos con tu número de orden y, de ser posible, una foto. Lo repondremos o te reembolsaremos el importe de ese libro.',
        ],
      },
      {
        titulo: '4. Devolución de libros en buen estado',
        parrafos: [
          'Las devoluciones por otros motivos, como arrepentimiento de compra, se evalúan caso por caso. El libro debe estar sin uso y con su comprobante. La devolución parcial de varios libros de un mismo pedido está en proceso de implementarse en el sitio.',
        ],
      },
      {
        titulo: '5. Compras en tienda física',
        parrafos: [
          'Las compras hechas en la tienda se atienden en la tienda con su ticket. Si se cancela una venta, el stock se repone y los puntos se ajustan igual que en los pedidos en línea.',
        ],
      },
      {
        titulo: '6. Derechos del consumidor',
        parrafos: [
          'Esta política no limita los derechos que la Ley Federal de Protección al Consumidor te reconoce.',
        ],
      },
    ],
  },
};
