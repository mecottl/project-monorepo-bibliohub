// Utilidades del alta rápida por ISBN y del lector de código de barras (teclado tipo HID:
// el lector "teclea" los dígitos y termina con Enter).

/** ISBN-10 o ISBN-13 sin guiones ni espacios; `null` si el texto no parece un ISBN. */
export function normalizarIsbn(texto: string): string | null {
  const limpio = texto.replace(/[\s-]/g, '').toUpperCase();
  return /^(\d{13}|\d{9}[\dX])$/.test(limpio) ? limpio : null;
}

const sinAcentos = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export interface ConNombre {
  id: string;
  nombre: string;
}

/** Busca por nombre (sin mayúsculas ni acentos) en una lista; coincidencia exacta o por inclusión. */
export function coincidirPorNombre<T extends ConNombre>(
  nombre: string | null,
  lista: T[],
): T | null {
  if (!nombre) return null;
  const buscado = sinAcentos(nombre);
  if (!buscado) return null;
  return (
    lista.find((e) => sinAcentos(e.nombre) === buscado) ??
    lista.find((e) => {
      const n = sinAcentos(e.nombre);
      return n.length >= 4 && (buscado.includes(n) || n.includes(buscado));
    }) ??
    null
  );
}

// Las fuentes externas clasifican en inglés y con temas muy variados; se traducen a las
// categorías de la tienda por palabra clave (la primera que coincida).
const TEMAS: [RegExp, string][] = [
  [/science fiction|sci-?fi|ciencia ficci/, 'Ciencia Ficción'],
  [/fantas/, 'Fantasía'],
  [/horror|terror/, 'Terror'],
  [/mystery|detective|crime|thriller|misterio|suspense/, 'Misterio'],
  [/poetry|poem|poes/, 'Poesía'],
  [/romance|love stor|romántic|romantic/, 'Romance'],
  [/juvenile|children|infantil|young adult/, 'Infantil'],
  [/essay|philosoph|social science|political|ensayo|history|biograph/, 'Ensayo'],
  [/fiction|novel|literary|narrativ|stories/, 'Narrativa'],
];

/** Categoría de la tienda que mejor corresponde a las categorías/temas de la fuente externa. */
export function categoriaSugerida<T extends ConNombre>(temas: string[], categorias: T[]): T | null {
  for (const tema of temas.map(sinAcentos)) {
    const hallado = TEMAS.find(([patron]) => patron.test(tema));
    if (hallado) {
      const categoria = coincidirPorNombre(hallado[1], categorias);
      if (categoria) return categoria;
    }
  }
  return null;
}
