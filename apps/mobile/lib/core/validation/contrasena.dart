/// Misma política que el backend (`contrasena-segura.ts`) y la web
/// (`shared/utils/contrasena.ts`): 8–72 caracteres, sin repeticiones ni
/// secuencias triviales y fuera de una lista de contraseñas comunes.
const ayudaContrasena =
    'Mínimo 8 caracteres; evita contraseñas comunes o secuencias simples.';

const _comunes = {
  'password',
  'password1',
  'password123',
  'contrasena',
  'contrasena1',
  'contrasena123',
  'qwertyui',
  'qwerty123',
  'qwertyuiop',
  '12345678',
  '123456789',
  '1234567890',
  '87654321',
  '11111111',
  '00000000',
  'abcd1234',
  'abc12345',
  'iloveyou',
  'admin123',
  'administrador',
  'bienvenido',
  'bibliohub',
  'libreria',
  'libreria1',
  'letmein1',
  'welcome1',
  'monkey123',
  'dragon123',
  'football',
  'picapiedra',
  'mexico123',
};

const _secuencias = [
  '0123456789',
  '9876543210',
  'abcdefghijklmnopqrstuvwxyz',
  'qwertyuiopasdfghjklzxcvbnm',
];

/// `null` si la contraseña es aceptable; si no, el motivo para mostrar.
String? motivoContrasenaDebil(String valor) {
  if (valor.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (valor.length > 72) return 'La contraseña no puede superar 72 caracteres';
  final normal = valor.toLowerCase();
  if (_comunes.contains(normal)) return 'La contraseña es demasiado común';
  if (RegExp(r'^(.)\1+$').hasMatch(normal)) {
    return 'La contraseña no puede ser un mismo carácter repetido';
  }
  if (_secuencias.any((s) => s.contains(normal))) {
    return 'La contraseña no puede ser una secuencia simple';
  }
  return null;
}

/// Validador de `TextFormField` para contraseñas nuevas.
String? validarContrasenaNueva(String? valor) {
  if (valor == null || valor.isEmpty) return 'Escribe una contraseña';
  return motivoContrasenaDebil(valor);
}

/// Validador de `TextFormField` para un teléfono de 10 dígitos.
String? validarTelefono(String? valor) {
  if (valor == null || valor.isEmpty) return 'Escribe tu teléfono';
  return RegExp(r'^[0-9]{10}$').hasMatch(valor)
      ? null
      : 'El teléfono debe contener solo dígitos (10)';
}
