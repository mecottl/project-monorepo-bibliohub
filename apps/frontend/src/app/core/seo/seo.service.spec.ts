import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Libro } from '@domain/catalogo/catalogo.model';
import { SeoService, resumir } from './seo.service';

const libro = {
  id: 'l1',
  isbn: '9789878317700',
  titulo: 'El Misterio de los ABC',
  sinopsis: null,
  precioVenta: '322.36' as unknown as number,
  stockActual: 14,
  categoria: { id: 'c1', nombre: 'Misterio' },
  editorial: { id: 'e1', nombre: 'Penguin Random House' },
  libroAutores: [{ autorId: 'a1', rol: 'autor', autor: { id: 'a1', nombre: 'Agatha Christie' } }],
  imagenUrl: 'http://localhost:2077/uploads/portadas/a.jpg',
} as unknown as Libro;

describe('SeoService', () => {
  let seo: SeoService;
  let doc: Document;

  const meta = (nombre: string) =>
    doc.head
      .querySelector(`meta[name="${nombre}"], meta[property="${nombre}"]`)
      ?.getAttribute('content');

  beforeEach(() => {
    TestBed.configureTestingModule({});
    seo = TestBed.inject(SeoService);
    doc = TestBed.inject(DOCUMENT);
    seo.restablecer();
  });

  it('pone título, descripción y Open Graph de la ficha', () => {
    seo.libro(libro);
    expect(doc.title).toBe('El Misterio de los ABC — Agatha Christie | BiblioHub');
    expect(meta('description')).toContain('Agatha Christie');
    expect(meta('og:title')).toBe(doc.title);
    expect(meta('og:type')).toBe('book');
    expect(meta('og:image')).toBe(libro.imagenUrl);
    expect(meta('og:url')).toBe(`${doc.location.origin}/libro/l1`);
    expect(meta('twitter:card')).toBe('summary_large_image');
    expect(doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href).toBe(
      `${doc.location.origin}/libro/l1`,
    );
  });

  it('usa la sinopsis como descripción cuando existe', () => {
    seo.libro({ ...libro, sinopsis: 'Una historia de crímenes.' });
    expect(meta('description')).toBe('Una historia de crímenes.');
  });

  it('publica datos estructurados Book con oferta y disponibilidad', () => {
    seo.libro(libro);
    const datos = JSON.parse(doc.getElementById('seo-json-ld')!.textContent!);
    expect(datos['@type']).toBe('Book');
    expect(datos.isbn).toBe('9789878317700');
    expect(datos.author).toEqual([{ '@type': 'Person', name: 'Agatha Christie' }]);
    expect(datos.publisher.name).toBe('Penguin Random House');
    expect(datos.offers).toMatchObject({
      price: '322.36',
      priceCurrency: 'MXN',
      availability: 'https://schema.org/InStock',
    });
    seo.libro({ ...libro, stockActual: 0 });
    const agotado = JSON.parse(doc.getElementById('seo-json-ld')!.textContent!);
    expect(agotado.offers.availability).toBe('https://schema.org/OutOfStock');
  });

  it('un título con </script> no puede cerrar la etiqueta de datos', () => {
    seo.libro({ ...libro, titulo: 'x</script><b>' });
    const texto = doc.getElementById('seo-json-ld')!.textContent!;
    expect(texto).not.toContain('</script>');
    expect(JSON.parse(texto).name).toBe('x</script><b>');
  });

  it('un libro sin portada ni autores no deja etiquetas de imagen', () => {
    seo.libro({ ...libro, imagenUrl: null, libroAutores: [] });
    expect(meta('og:image')).toBeUndefined();
    expect(meta('twitter:card')).toBe('summary');
    expect(doc.title).toBe('El Misterio de los ABC | BiblioHub');
  });

  it('restablecer vuelve a lo general y quita lo de la ficha', () => {
    seo.libro(libro);
    seo.restablecer();
    expect(doc.title).toBe('BiblioHub');
    expect(meta('og:title')).toBeUndefined();
    expect(meta('og:image')).toBeUndefined();
    expect(doc.getElementById('seo-json-ld')).toBeNull();
    expect(doc.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(meta('description')).toContain('Librería en línea');
  });

  it('resumir recorta sin cortar palabras', () => {
    expect(resumir('corto')).toBe('corto');
    const largo = 'palabra '.repeat(40);
    const r = resumir(largo);
    expect(r.length).toBeLessThanOrEqual(155);
    expect(r.endsWith('…')).toBe(true);
    expect(r).not.toMatch(/palab…$/);
  });
});
