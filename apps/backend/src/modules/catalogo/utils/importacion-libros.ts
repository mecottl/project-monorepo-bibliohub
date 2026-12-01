import { normalizarIsbn } from '../services/isbn-lookup.service';

// Validación pura de las filas de una importación masiva de libros (CSV/Excel). La lectura del archivo
// se hace en el navegador; aquí solo se valida y normaliza, para que la vista previa y la importación
// compartan exactamente las mismas reglas.

export const MAX_FILAS_IMPORTACION = 500;

export interface FilaNormalizada {
  isbn: string;
  titulo: string;
  autores: string[];
  editorial: string;
  categoria: string;
  precioVenta: number;
  precioCosto: number;
  stockActual: number;
  stockMinimo: number;
  sinopsis: string | null;
}

export type EstadoFila = 'valida' | 'error' | 'duplicada';

export interface ResultadoFila {
  /** Número de fila en la hoja (la 1 es el encabezado). */
  fila: number;
  /** ISBN y título tal como vienen en el archivo, para mostrar también las filas con problemas. */
  isbn: string;
  titulo: string;
  estado: EstadoFila;
  errores: string[];
  advertencias: string[];
  datos: FilaNormalizada | null;
}

export interface ContextoImportacion {
  isbnExistentes: Set<string>;
  /** clave normalizada → nombre registrado */
  categorias: Map<string, string>;
  editoriales: Map<string, string>;
  autores: Map<string, string>;
}

export const sinAcentos = (t: string): string =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const clave = (t: string) => sinAcentos(t).replace(/\s+/g, ' ');

// Encabezados aceptados (sin acentos, mayúsculas ni separadores) → campo canónico.
const ALIAS: Record<string, keyof FilaNormalizada> = {
  isbn: 'isbn',
  titulo: 'titulo',
  autor: 'autores',
  autores: 'autores',
  editorial: 'editorial',
  categoria: 'categoria',
  genero: 'categoria',
  precio: 'precioVenta',
  precioventa: 'precioVenta',
  preciodeventa: 'precioVenta',
  costo: 'precioCosto',
  preciocosto: 'precioCosto',
  preciodecosto: 'precioCosto',
  stock: 'stockActual',
  existencias: 'stockActual',
  stockinicial: 'stockActual',
  stockminimo: 'stockMinimo',
  minimo: 'stockMinimo',
  sinopsis: 'sinopsis',
};

function aCanonico(fila: Record<string, unknown>): Partial<Record<keyof FilaNormalizada, unknown>> {
  const salida: Partial<Record<keyof FilaNormalizada, unknown>> = {};
  for (const [encabezado, valor] of Object.entries(fila)) {
    const campo = ALIAS[sinAcentos(encabezado).replace(/[\s_-]+/g, '')];
    if (campo && salida[campo] === undefined) salida[campo] = valor;
  }
  return salida;
}

const texto = (v: unknown): string => (v === null || v === undefined ? '' : String(v).trim());

function numero(v: unknown): number | null {
  const t = texto(v).replace(/^\$/, '').replace(/,/g, '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

export function validarFilas(
  filas: Record<string, unknown>[],
  ctx: ContextoImportacion,
): ResultadoFila[] {
  const vistos = new Set<string>();

  return filas.map((cruda, i) => {
    const errores: string[] = [];
    const advertencias: string[] = [];
    const f = aCanonico(cruda);

    const isbn = normalizarIsbn(texto(f.isbn));
    if (!isbn) errores.push('ISBN inválido (10 o 13 dígitos).');

    const titulo = texto(f.titulo);
    if (!titulo) errores.push('Falta el título.');
    else if (titulo.length > 255) errores.push('El título supera 255 caracteres.');

    const editorialTexto = texto(f.editorial);
    if (!editorialTexto) errores.push('Falta la editorial.');
    else if (editorialTexto.length > 150) errores.push('La editorial supera 150 caracteres.');
    else if (!ctx.editoriales.has(clave(editorialTexto)))
      advertencias.push(`Se creará la editorial «${editorialTexto}».`);

    const categoriaTexto = texto(f.categoria);
    const categoria = ctx.categorias.get(clave(categoriaTexto));
    if (!categoriaTexto) errores.push('Falta la categoría.');
    else if (!categoria)
      errores.push(
        `La categoría «${categoriaTexto}» no existe (disponibles: ${[...ctx.categorias.values()].join(', ')}).`,
      );

    const precioVenta = numero(f.precioVenta);
    if (precioVenta === null || Number.isNaN(precioVenta) || precioVenta < 0)
      errores.push('Precio de venta inválido.');
    const precioCosto = numero(f.precioCosto);
    if (precioCosto === null || Number.isNaN(precioCosto) || precioCosto < 0)
      errores.push('Precio de costo inválido.');

    const stock = numero(f.stockActual) ?? 0;
    if (!Number.isInteger(stock) || stock < 0) errores.push('El stock debe ser un entero ≥ 0.');
    const minimo = numero(f.stockMinimo) ?? 5;
    if (!Number.isInteger(minimo) || minimo < 0)
      errores.push('El stock mínimo debe ser un entero ≥ 0.');

    const autores = [
      ...new Set(
        texto(f.autores)
          .split(/[;|]/)
          .map((a) => a.trim())
          .filter(Boolean),
      ),
    ];
    if (autores.some((a) => a.length > 150)) errores.push('Un autor supera 150 caracteres.');
    for (const a of autores)
      if (!ctx.autores.has(clave(a))) advertencias.push(`Se creará el autor «${a}».`);

    const sinopsis = texto(f.sinopsis);
    if (sinopsis.length > 2000) errores.push('La sinopsis supera 2000 caracteres.');

    let estado: EstadoFila = errores.length ? 'error' : 'valida';
    if (isbn) {
      if (ctx.isbnExistentes.has(isbn)) {
        estado = 'duplicada';
        errores.push('Ya existe un libro con este ISBN.');
      } else if (vistos.has(isbn)) {
        estado = 'duplicada';
        errores.push('ISBN repetido en el archivo.');
      }
      vistos.add(isbn);
    }

    const datos: FilaNormalizada | null =
      estado === 'valida'
        ? {
            isbn: isbn!,
            titulo,
            autores,
            editorial: ctx.editoriales.get(clave(editorialTexto)) ?? editorialTexto,
            categoria: categoria!,
            precioVenta: precioVenta!,
            precioCosto: precioCosto!,
            stockActual: stock,
            stockMinimo: minimo,
            sinopsis: sinopsis || null,
          }
        : null;

    return {
      fila: i + 2,
      isbn: texto(f.isbn),
      titulo,
      estado,
      errores,
      advertencias: estado === 'valida' ? advertencias : [],
      datos,
    };
  });
}

export { clave };
