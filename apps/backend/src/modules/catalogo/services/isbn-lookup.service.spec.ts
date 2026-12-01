import { IsbnLookupService, normalizarIsbn } from './isbn-lookup.service';

const respuesta = (cuerpo: unknown, ok = true) =>
  Promise.resolve({ ok, status: ok ? 200 : 503, json: () => Promise.resolve(cuerpo) } as Response);

describe('normalizarIsbn', () => {
  it('acepta ISBN-13 y ISBN-10 con guiones o espacios', () => {
    expect(normalizarIsbn('978-607-316-851-8')).toBe('9786073168518');
    expect(normalizarIsbn(' 84 376 0494 X ')).toBe('843760494X');
  });

  it('rechaza lo que no parece un ISBN', () => {
    expect(normalizarIsbn('Misery')).toBeNull();
    expect(normalizarIsbn('12345')).toBeNull();
    expect(normalizarIsbn('978607316851')).toBeNull();
  });
});

describe('IsbnLookupService', () => {
  const servicio = new IsbnLookupService();
  const fetchOriginal = global.fetch;
  afterEach(() => {
    global.fetch = fetchOriginal;
  });

  it('usa Google Books y fuerza https en la portada', async () => {
    global.fetch = jest.fn().mockReturnValueOnce(
      respuesta({
        items: [
          {
            volumeInfo: {
              title: 'Misery',
              authors: ['Stephen King'],
              publisher: 'Debolsillo',
              categories: ['Fiction'],
              description: 'Una novela.',
              imageLinks: { thumbnail: 'http://books.google.com/portada.jpg' },
            },
          },
        ],
      }),
    );
    const r = await servicio.buscar('9789754050134');
    expect(r).toMatchObject({
      titulo: 'Misery',
      autores: ['Stephen King'],
      editorial: 'Debolsillo',
      portadaUrl: 'https://books.google.com/portada.jpg',
      fuente: 'google_books',
    });
  });

  it('cae a Open Library cuando Google Books no encuentra el libro', async () => {
    global.fetch = jest
      .fn()
      .mockReturnValueOnce(respuesta({ totalItems: 0 }))
      .mockReturnValueOnce(
        respuesta({
          'ISBN:9780140328721': {
            title: 'Fantastic Mr Fox',
            authors: [{ name: 'Roald Dahl' }],
            publishers: [{ name: 'Puffin' }],
            cover: { medium: 'https://covers.openlibrary.org/b/id/1-M.jpg' },
          },
        }),
      );
    const r = await servicio.buscar('9780140328721');
    expect(r).toMatchObject({
      titulo: 'Fantastic Mr Fox',
      editorial: 'Puffin',
      fuente: 'open_library',
    });
  });

  it('devuelve null (sin lanzar) si ambos servicios fallan', async () => {
    global.fetch = jest
      .fn()
      .mockReturnValueOnce(respuesta({}, false))
      .mockRejectedValueOnce(new Error('sin red'));
    await expect(servicio.buscar('9780140328721')).resolves.toBeNull();
  });
});
