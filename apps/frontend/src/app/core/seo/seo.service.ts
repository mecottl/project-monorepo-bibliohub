import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Libro } from '@domain/catalogo/catalogo.model';

const TITULO = 'BiblioHub';
const DESCRIPCION =
  'Librería en línea: encuentra tu próxima lectura y recógela o recíbela en casa.';
const ID_JSON_LD = 'seo-json-ld';
const ETIQUETAS_DINAMICAS = [
  'description',
  'og:title',
  'og:description',
  'og:image',
  'og:url',
  'og:type',
  'twitter:card',
  'twitter:title',
  'twitter:description',
  'twitter:image',
];

/** Recorta a ~155 caracteres (el límite que muestran los buscadores) sin cortar una palabra. */
export function resumir(texto: string, max = 155): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  return `${corte.slice(0, corte.lastIndexOf(' ') > 40 ? corte.lastIndexOf(' ') : corte.length)}…`;
}

/**
 * Título, descripción, Open Graph y datos estructurados por página. Como el sitio es una SPA, esto
 * lo ejecutan los buscadores que corren JavaScript (Google, Bing); las vistas previas de redes
 * sociales requerirían prerender/SSR (ver docs/despliegue.md).
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly titulo = inject(Title);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);

  /** Etiquetas de la ficha de un libro: título, descripción, portada, URL canónica y `Book`. */
  libro(libro: Libro): void {
    const autores = (libro.libroAutores ?? [])
      .map((r) => r.autor?.nombre)
      .filter((n): n is string => !!n);
    const titulo = `${libro.titulo}${autores.length ? ` — ${autores.join(', ')}` : ''} | ${TITULO}`;
    const descripcion = resumir(
      libro.sinopsis ||
        `${libro.titulo}${autores.length ? `, de ${autores.join(', ')}` : ''}.` +
          `${libro.categoria?.nombre ? ` ${libro.categoria.nombre}.` : ''} Cómpralo en ${TITULO}.`,
    );
    const url = `${this.origen()}/libro/${libro.id}`;

    this.titulo.setTitle(titulo);
    this.fijar('description', descripcion);
    this.fijar('og:type', 'book');
    this.fijar('og:title', titulo);
    this.fijar('og:description', descripcion);
    this.fijar('og:url', url);
    this.fijar('twitter:card', libro.imagenUrl ? 'summary_large_image' : 'summary');
    this.fijar('twitter:title', titulo);
    this.fijar('twitter:description', descripcion);
    if (libro.imagenUrl) {
      this.fijar('og:image', libro.imagenUrl);
      this.fijar('twitter:image', libro.imagenUrl);
    }
    this.canonica(url);
    this.jsonLd({
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: libro.titulo,
      isbn: libro.isbn,
      description: descripcion,
      ...(autores.length && { author: autores.map((name) => ({ '@type': 'Person', name })) }),
      ...(libro.editorial?.nombre && {
        publisher: { '@type': 'Organization', name: libro.editorial.nombre },
      }),
      ...(libro.imagenUrl && { image: libro.imagenUrl }),
      offers: {
        '@type': 'Offer',
        url,
        price: Number(libro.precioVenta).toFixed(2),
        priceCurrency: 'MXN',
        availability:
          libro.stockActual > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      },
    });
  }

  /** Vuelve a las etiquetas generales del sitio (al salir de una ficha o si no existe). */
  restablecer(): void {
    this.titulo.setTitle(TITULO);
    for (const nombre of ETIQUETAS_DINAMICAS) this.quitar(nombre);
    this.fijar('description', DESCRIPCION);
    this.doc.getElementById(ID_JSON_LD)?.remove();
    this.doc.head.querySelector('link[rel="canonical"]')?.remove();
  }

  private origen(): string {
    return this.doc.location?.origin ?? '';
  }

  private fijar(nombre: string, contenido: string): void {
    const atributo = nombre.startsWith('og:') ? 'property' : 'name';
    this.meta.updateTag({ [atributo]: nombre, content: contenido });
  }

  private quitar(nombre: string): void {
    const atributo = nombre.startsWith('og:') ? 'property' : 'name';
    this.meta.removeTag(`${atributo}="${nombre}"`);
  }

  private canonica(url: string): void {
    let enlace = this.doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!enlace) {
      enlace = this.doc.createElement('link');
      enlace.rel = 'canonical';
      this.doc.head.appendChild(enlace);
    }
    enlace.href = url;
  }

  private jsonLd(datos: object): void {
    let script = this.doc.getElementById(ID_JSON_LD) as HTMLScriptElement | null;
    if (!script) {
      script = this.doc.createElement('script');
      script.id = ID_JSON_LD;
      script.type = 'application/ld+json';
      this.doc.head.appendChild(script);
    }
    // "<" escapado: un título con "</script>" no puede cerrar la etiqueta.
    script.textContent = JSON.stringify(datos).replace(/</g, '\\u003c');
  }
}
