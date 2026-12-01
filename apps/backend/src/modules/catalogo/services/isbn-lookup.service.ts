import { Injectable, Logger } from '@nestjs/common';

export interface MetadatosIsbn {
  isbn: string;
  titulo: string;
  autores: string[];
  editorial: string | null;
  categorias: string[];
  sinopsis: string | null;
  portadaUrl: string | null;
  fuente: 'google_books' | 'open_library';
}

const TIMEOUT_MS = 5000;

/** Deja solo dígitos (y la X final de un ISBN-10); `null` si no parece un ISBN. */
export function normalizarIsbn(texto: string): string | null {
  const limpio = texto.replace(/[\s-]/g, '').toUpperCase();
  return /^(\d{13}|\d{9}[\dX])$/.test(limpio) ? limpio : null;
}

/** Quita el prefijo/anchura de la portada y fuerza https (Google Books devuelve http). */
function https(url: string | undefined | null): string | null {
  if (!url) return null;
  return url.replace(/^http:\/\//, 'https://');
}

// Consulta de metadatos por ISBN. Servicio externo: cualquier fallo (red, límite de uso, formato)
// devuelve `null` y nunca lanza, para no bloquear la captura manual.
@Injectable()
export class IsbnLookupService {
  private readonly logger = new Logger(IsbnLookupService.name);

  async buscar(isbn: string): Promise<MetadatosIsbn | null> {
    return (await this.googleBooks(isbn)) ?? (await this.openLibrary(isbn));
  }

  private async obtenerJson(url: string): Promise<unknown> {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  private async googleBooks(isbn: string): Promise<MetadatosIsbn | null> {
    try {
      const json = (await this.obtenerJson(
        `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&maxResults=1`,
      )) as {
        items?: {
          volumeInfo?: {
            title?: string;
            subtitle?: string;
            authors?: string[];
            publisher?: string;
            categories?: string[];
            description?: string;
            imageLinks?: { thumbnail?: string; smallThumbnail?: string };
          };
        }[];
      };
      const info = json.items?.[0]?.volumeInfo;
      if (!info?.title) return null;
      return {
        isbn,
        titulo: info.subtitle ? `${info.title}: ${info.subtitle}` : info.title,
        autores: info.authors ?? [],
        editorial: info.publisher ?? null,
        categorias: info.categories ?? [],
        sinopsis: info.description ?? null,
        portadaUrl: https(info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail),
        fuente: 'google_books',
      };
    } catch (error) {
      this.logger.warn(`Google Books no respondió para ${isbn}: ${(error as Error).message}`);
      return null;
    }
  }

  private async openLibrary(isbn: string): Promise<MetadatosIsbn | null> {
    try {
      const json = (await this.obtenerJson(
        `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`,
      )) as Record<
        string,
        {
          title?: string;
          subtitle?: string;
          authors?: { name: string }[];
          publishers?: { name: string }[];
          subjects?: { name: string }[];
          cover?: { medium?: string; large?: string };
          excerpts?: { text: string }[];
        }
      >;
      const info = json[`ISBN:${isbn}`];
      if (!info?.title) return null;
      return {
        isbn,
        titulo: info.subtitle ? `${info.title}: ${info.subtitle}` : info.title,
        autores: (info.authors ?? []).map((a) => a.name),
        editorial: info.publishers?.[0]?.name ?? null,
        categorias: (info.subjects ?? []).slice(0, 5).map((s) => s.name),
        sinopsis: info.excerpts?.[0]?.text ?? null,
        portadaUrl: https(info.cover?.large ?? info.cover?.medium),
        fuente: 'open_library',
      };
    } catch (error) {
      this.logger.warn(`Open Library no respondió para ${isbn}: ${(error as Error).message}`);
      return null;
    }
  }
}
