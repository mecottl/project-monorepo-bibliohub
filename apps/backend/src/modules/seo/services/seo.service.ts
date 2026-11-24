import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Libro } from '@modules/catalogo/entities/libro.entity';

// El protocolo de sitemaps admite hasta 50 000 URLs por archivo.
export const MAX_URLS_SITEMAP = 50_000;

// Rutas del frontend que son privadas o de trabajo: no deben indexarse.
const RUTAS_PRIVADAS = [
  '/api/',
  '/dashboard',
  '/inventario',
  '/ventas',
  '/pedidos-en-linea',
  '/clientes',
  '/proveedores',
  '/reportes',
  '/configuracion',
  '/empleados',
  '/bitacora',
  '/cuenta',
  '/carrito',
  '/lista-deseos',
  '/login',
  '/registro',
];

const escaparXml = (texto: string) =>
  texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

export function construirSitemap(
  urlBase: string,
  libros: { id: string; updatedAt: Date }[],
): string {
  const url = (ruta: string, fecha?: Date) =>
    `  <url><loc>${escaparXml(urlBase + ruta)}</loc>${
      fecha ? `<lastmod>${fecha.toISOString()}</lastmod>` : ''
    }</url>`;
  const filas = [
    url('/inicio'),
    url('/categorias'),
    ...libros.slice(0, MAX_URLS_SITEMAP - 2).map((l) => url(`/libro/${l.id}`, l.updatedAt)),
  ];
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    filas.join('\n') +
    '\n</urlset>\n'
  );
}

export function construirRobots(urlBase: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    ...RUTAS_PRIVADAS.map((r) => `Disallow: ${r}`),
    '',
    `Sitemap: ${urlBase}/sitemap.xml`,
    '',
  ].join('\n');
}

// Sitemap y robots.txt del sitio público. Las URLs salen de FRONTEND_URL (el origen donde se
// sirve el frontend), no de la petición: el backend suele estar detrás de otro host o proxy.
@Injectable()
export class SeoService {
  constructor(
    @InjectRepository(Libro)
    private readonly libroRepository: Repository<Libro>,
  ) {}

  private get urlBase(): string {
    return (process.env.FRONTEND_URL ?? 'http://localhost:4200').replace(/\/+$/, '');
  }

  async sitemap(): Promise<string> {
    const libros = await this.libroRepository.find({
      where: { activo: true },
      select: { id: true, updatedAt: true },
      order: { updatedAt: 'DESC' },
      take: MAX_URLS_SITEMAP,
    });
    return construirSitemap(this.urlBase, libros);
  }

  robots(): string {
    return construirRobots(this.urlBase);
  }
}
