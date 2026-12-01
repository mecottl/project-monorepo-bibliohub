import { categoriaSugerida, coincidirPorNombre, normalizarIsbn } from './isbn';

const categorias = [
  { id: '1', nombre: 'Narrativa' },
  { id: '2', nombre: 'Ciencia Ficción' },
  { id: '3', nombre: 'Misterio' },
  { id: '4', nombre: 'Terror' },
];

describe('normalizarIsbn', () => {
  it('limpia guiones y espacios y valida el largo', () => {
    expect(normalizarIsbn('978-607-316-851-8')).toBe('9786073168518');
    expect(normalizarIsbn('84-376-0494-x')).toBe('843760494X');
    expect(normalizarIsbn('Misery')).toBeNull();
    expect(normalizarIsbn('12345')).toBeNull();
  });
});

describe('coincidirPorNombre', () => {
  const editoriales = [
    { id: 'a', nombre: 'Penguin Random House' },
    { id: 'b', nombre: 'Editorial Planeta' },
  ];

  it('ignora mayúsculas y acentos', () => {
    expect(coincidirPorNombre('EDITORIAL PLANÉTA', editoriales)?.id).toBe('b');
    expect(coincidirPorNombre('penguin random house', editoriales)?.id).toBe('a');
  });

  it('acepta coincidencia parcial y devuelve null si no hay', () => {
    expect(coincidirPorNombre('Planeta', editoriales)?.id).toBe('b');
    expect(coincidirPorNombre('Debolsillo', editoriales)).toBeNull();
    expect(coincidirPorNombre(null, editoriales)).toBeNull();
  });
});

describe('categoriaSugerida', () => {
  it('traduce los temas de la fuente a una categoría de la tienda', () => {
    expect(categoriaSugerida(['Fiction / Science Fiction / General'], categorias)?.nombre).toBe(
      'Ciencia Ficción',
    );
    expect(categoriaSugerida(['Fiction'], categorias)?.nombre).toBe('Narrativa');
    expect(categoriaSugerida(['Horror tales'], categorias)?.nombre).toBe('Terror');
  });

  it('devuelve null si ningún tema corresponde o la categoría no existe en la tienda', () => {
    expect(categoriaSugerida(['Cooking'], categorias)).toBeNull();
    expect(categoriaSugerida(['Poetry'], categorias)).toBeNull();
  });
});
