import { ContextoImportacion, validarFilas } from './importacion-libros';

const ctx = (): ContextoImportacion => ({
  isbnExistentes: new Set(['9780441172719']),
  categorias: new Map([
    ['narrativa', 'Narrativa'],
    ['ciencia ficcion', 'Ciencia Ficción'],
  ]),
  editoriales: new Map([['planeta', 'Planeta']]),
  autores: new Map([['isaac asimov', 'Isaac Asimov']]),
});

const fila = (extra: Record<string, unknown> = {}) => ({
  ISBN: '978-607-316-851-8',
  Título: 'Cien años de soledad',
  Autor: 'Gabriel García Márquez; Isaac Asimov',
  Editorial: 'PLANETA',
  Categoría: 'narrativa',
  Precio: '349.50',
  Costo: 210,
  Stock: 10,
  ...extra,
});

describe('validarFilas', () => {
  it('normaliza una fila válida (encabezados con acentos, ISBN con guiones, editorial y categoría sin distinguir mayúsculas)', () => {
    const [r] = validarFilas([fila()], ctx());
    expect(r.estado).toBe('valida');
    expect(r.fila).toBe(2);
    expect(r.datos).toMatchObject({
      isbn: '9786073168518',
      editorial: 'Planeta',
      categoria: 'Narrativa',
      precioVenta: 349.5,
      stockActual: 10,
      stockMinimo: 5,
      autores: ['Gabriel García Márquez', 'Isaac Asimov'],
    });
    expect(r.advertencias).toEqual(['Se creará el autor «Gabriel García Márquez».']);
  });

  it('avisa cuando se creará una editorial nueva', () => {
    const [r] = validarFilas([fila({ Editorial: 'Debolsillo' })], ctx());
    expect(r.estado).toBe('valida');
    expect(r.advertencias).toContain('Se creará la editorial «Debolsillo».');
  });

  it('marca errores por campo con el motivo', () => {
    const [r] = validarFilas(
      [
        fila({
          ISBN: '123',
          Título: '',
          Categoría: 'Cocina',
          Precio: 'abc',
          Costo: -1,
          Stock: 1.5,
        }),
      ],
      ctx(),
    );
    expect(r.estado).toBe('error');
    expect(r.datos).toBeNull();
    expect(r.errores).toEqual(
      expect.arrayContaining([
        'ISBN inválido (10 o 13 dígitos).',
        'Falta el título.',
        expect.stringContaining('La categoría «Cocina» no existe'),
        'Precio de venta inválido.',
        'Precio de costo inválido.',
        'El stock debe ser un entero ≥ 0.',
      ]),
    );
  });

  it('detecta duplicados contra la base y dentro del archivo', () => {
    const rs = validarFilas(
      [fila({ ISBN: '9780441172719' }), fila(), fila(), fila({ ISBN: '9780140328721' })],
      ctx(),
    );
    expect(rs.map((r) => r.estado)).toEqual(['duplicada', 'valida', 'duplicada', 'valida']);
    expect(rs[0].errores).toContain('Ya existe un libro con este ISBN.');
    expect(rs[2].errores).toContain('ISBN repetido en el archivo.');
  });

  it('acepta encabezados alternativos y stock vacío', () => {
    const [r] = validarFilas(
      [
        {
          isbn: '9786073168518',
          titulo: 'X',
          editorial: 'Planeta',
          genero: 'Narrativa',
          'Precio de venta': 10,
          'Precio de costo': 5,
        },
      ],
      ctx(),
    );
    expect(r.estado).toBe('valida');
    expect(r.datos?.stockActual).toBe(0);
  });
});
