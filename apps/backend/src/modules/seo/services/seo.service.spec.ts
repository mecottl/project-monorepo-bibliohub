import { construirRobots, construirSitemap, MAX_URLS_SITEMAP } from './seo.service';

describe('sitemap', () => {
  const fecha = new Date('2026-11-01T10:00:00.000Z');

  it('incluye las páginas públicas y cada libro con su fecha', () => {
    const xml = construirSitemap('https://bibliohub.mx', [{ id: 'abc-1', updatedAt: fecha }]);
    expect(xml).toContain('<loc>https://bibliohub.mx/inicio</loc>');
    expect(xml).toContain('<loc>https://bibliohub.mx/categorias</loc>');
    expect(xml).toContain(
      '<loc>https://bibliohub.mx/libro/abc-1</loc><lastmod>2026-11-01T10:00:00.000Z</lastmod>',
    );
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
  });

  it('escapa los caracteres especiales de XML', () => {
    const xml = construirSitemap('https://x.mx/?a=1&b=2', []);
    expect(xml).toContain('https://x.mx/?a=1&amp;b=2/inicio');
  });

  it('no pasa del máximo de URLs del protocolo', () => {
    const muchos = Array.from({ length: MAX_URLS_SITEMAP + 10 }, (_, i) => ({
      id: String(i),
      updatedAt: fecha,
    }));
    const urls = construirSitemap('https://x.mx', muchos).match(/<url>/g) ?? [];
    expect(urls.length).toBe(MAX_URLS_SITEMAP);
  });
});

describe('robots.txt', () => {
  const txt = construirRobots('https://bibliohub.mx');

  it('permite el sitio, bloquea lo privado y apunta al sitemap', () => {
    expect(txt).toContain('User-agent: *');
    expect(txt).toContain('Allow: /\n');
    for (const privada of ['/api/', '/dashboard', '/cuenta', '/carrito', '/login']) {
      expect(txt).toContain(`Disallow: ${privada}`);
    }
    expect(txt).toContain('Sitemap: https://bibliohub.mx/sitemap.xml');
  });

  it('no bloquea las fichas de libros', () => {
    expect(txt).not.toContain('Disallow: /libro');
  });
});
