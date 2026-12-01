import { IsOptional, IsDateString, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class QueryRotacionDto {
  @ApiPropertyOptional({ example: '2026-09-01', description: 'Por defecto, 90 días atrás' })
  @IsOptional()
  @IsDateString()
  fechaDesde?: string;

  @ApiPropertyOptional({ example: '2026-09-30', description: 'Por defecto, hoy' })
  @IsOptional()
  @IsDateString()
  fechaHasta?: string;

  @ApiPropertyOptional({ description: 'Género (categoría) del libro' })
  @IsOptional()
  @IsUUID()
  categoriaId?: string;
}
