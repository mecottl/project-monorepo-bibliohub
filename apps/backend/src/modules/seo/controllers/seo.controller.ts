import { Controller, Get, Header } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '@common/auth/public.decorator';
import { SeoService } from '../services/seo.service';

// Se publican en la raíz (/sitemap.xml, /robots.txt), fuera del prefijo /api: así los buscadores
// los encuentran donde esperan. En producción el proxy del frontend las reenvía al backend.
@ApiExcludeController()
@Controller()
export class SeoController {
  constructor(private readonly seoService: SeoService) {}

  @Public()
  @Get('sitemap.xml')
  @Header('Content-Type', 'application/xml; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=3600')
  sitemap(): Promise<string> {
    return this.seoService.sitemap();
  }

  @Public()
  @Get('robots.txt')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=3600')
  robots(): string {
    return this.seoService.robots();
  }
}
