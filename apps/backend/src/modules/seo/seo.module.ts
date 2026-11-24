import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Libro } from '@modules/catalogo/entities/libro.entity';
import { SeoController } from './controllers/seo.controller';
import { SeoService } from './services/seo.service';

@Module({
  imports: [TypeOrmModule.forFeature([Libro])],
  controllers: [SeoController],
  providers: [SeoService],
})
export class SeoModule {}
