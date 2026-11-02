class Categoria {
  const Categoria({required this.id, required this.nombre, this.descripcion});

  final String id;
  final String nombre;
  final String? descripcion;

  factory Categoria.fromJson(Map<String, dynamic> json) => Categoria(
    id: json['id'] as String,
    nombre: json['nombre'] as String,
    descripcion: json['descripcion'] as String?,
  );
}
