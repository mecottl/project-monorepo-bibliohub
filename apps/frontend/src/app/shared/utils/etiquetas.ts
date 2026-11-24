// Etiquetas de precio con código de barras EAN-13 (el ISBN-13 de un libro ya es un EAN-13).
// Sin dependencias: el código se dibuja como SVG y la hoja se imprime desde el navegador
// ("Guardar como PDF" en el diálogo de impresión genera el PDF).

export interface DatosEtiqueta {
  titulo: string;
  isbn: string;
  precio: number;
}

const L = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];
const G = [
  '0100111',
  '0110011',
  '0011011',
  '0100001',
  '0011101',
  '0111001',
  '0000101',
  '0010001',
  '0001001',
  '0010111',
];
const R = [
  '1110010',
  '1100110',
  '1101100',
  '1000010',
  '1011100',
  '1001110',
  '1010000',
  '1000100',
  '1001000',
  '1110100',
];
const PARIDAD = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
];

function digitoControl(doce: string): number {
  const suma = [...doce].reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
  return (10 - (suma % 10)) % 10;
}

/** ISBN-13 (o ISBN-10 convertido) listo para EAN-13; `null` si no es un ISBN válido. */
export function isbnAEan13(isbn: string): string | null {
  const limpio = isbn.replace(/[\s-]/g, '').toUpperCase();
  if (/^\d{13}$/.test(limpio)) {
    return digitoControl(limpio.slice(0, 12)) === Number(limpio[12]) ? limpio : null;
  }
  if (/^\d{9}[\dX]$/.test(limpio)) {
    const suma = [...limpio].reduce((s, c, i) => s + (c === 'X' ? 10 : Number(c)) * (10 - i), 0);
    if (suma % 11 !== 0) return null;
    const doce = `978${limpio.slice(0, 9)}`;
    return doce + digitoControl(doce);
  }
  return null;
}

/** Barras como módulos 0/1 (95 módulos: guardas + 12 dígitos). */
export function modulosEan13(ean: string): string {
  const paridad = PARIDAD[Number(ean[0])];
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += (paridad[i - 1] === 'L' ? L : G)[Number(ean[i])];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += R[Number(ean[i])];
  return bits + '101';
}

export function svgEan13(ean: string): string {
  const bits = modulosEan13(ean);
  let rects = '';
  for (let i = 0; i < bits.length; ) {
    if (bits[i] === '0') {
      i++;
      continue;
    }
    let n = 1;
    while (bits[i + n] === '1') n++;
    rects += `<rect x="${i + 6}" y="0" width="${n}" height="40"/>`;
    i += n;
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 107 50" role="img" aria-label="Código de barras ${ean}">` +
    `<g fill="#000">${rects}</g>` +
    `<text x="2" y="49" font-size="9" font-family="monospace">${ean[0]}</text>` +
    `<text x="9" y="49" font-size="9" font-family="monospace" textLength="42">${ean.slice(1, 7)}</text>` +
    `<text x="57" y="49" font-size="9" font-family="monospace" textLength="42">${ean.slice(7)}</text>` +
    `</svg>`
  );
}

const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** HTML completo de la hoja: 3 columnas de etiquetas de 63×38 mm en A4. */
export function htmlHojaEtiquetas(etiquetas: DatosEtiqueta[]): string {
  const celdas = etiquetas
    .map((e) => {
      const ean = isbnAEan13(e.isbn);
      return `<div class="et"><p class="t">${escapar(e.titulo)}</p><p class="p">$${e.precio.toFixed(2)}</p>${
        ean ? svgEan13(ean) : `<p class="i">ISBN ${escapar(e.isbn)}</p>`
      }</div>`;
    })
    .join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Etiquetas</title><style>
@page{size:A4;margin:10mm}
*{box-sizing:border-box}
body{margin:0;font-family:Arial,sans-serif;color:#000}
.hoja{display:grid;grid-template-columns:repeat(3,63mm);gap:0}
.et{width:63mm;height:38mm;padding:2.5mm 3mm;border:.2mm dashed #bbb;display:flex;flex-direction:column;align-items:center;justify-content:space-between;break-inside:avoid;overflow:hidden}
.t{margin:0;font-size:8.5pt;font-weight:bold;text-align:center;line-height:1.15;max-height:2.4em;overflow:hidden}
.p{margin:0;font-size:15pt;font-weight:bold}
.i{margin:0;font-size:8pt}
svg{height:15mm;width:auto}
</style></head><body><div class="hoja">${celdas}</div></body></html>`;
}

/** Abre la hoja en una pestaña nueva y lanza la impresión. Devuelve false si el navegador bloqueó la ventana. */
export function imprimirEtiquetas(etiquetas: DatosEtiqueta[]): boolean {
  const ventana = window.open('', '_blank');
  if (!ventana) return false;
  ventana.document.write(htmlHojaEtiquetas(etiquetas));
  ventana.document.close();
  ventana.focus();
  ventana.print();
  return true;
}
