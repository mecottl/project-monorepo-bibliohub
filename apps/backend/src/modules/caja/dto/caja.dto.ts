import {
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AbrirTurnoDto {
  @ApiProperty({ example: 500, description: 'Efectivo con el que inicia la caja' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000)
  fondoInicial!: number;
}

export class CerrarTurnoDto {
  @ApiProperty({ example: 2350.5, description: 'Efectivo contado físicamente en la caja' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000_000)
  efectivoContado!: number;

  @ApiPropertyOptional({ example: 'Faltó cambio de $20 en la tarde' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notas?: string;
}

export class QueryTurnosDto {
  @ApiPropertyOptional({ description: 'Solo administrador; el cajero siempre ve los suyos' })
  @IsOptional()
  @IsUUID()
  empleadoId?: string;

  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @IsDateString()
  desde?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  hasta?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 15 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number = 15;
}
