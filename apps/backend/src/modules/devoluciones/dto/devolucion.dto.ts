import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ItemDevolucionDto {
  @ApiProperty()
  @IsUUID()
  libroId!: string;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cantidad!: number;
}

export class CrearDevolucionDto {
  @ApiPropertyOptional({ description: 'Venta en tienda de la que se devuelve (o pedidoId)' })
  @IsOptional()
  @IsUUID()
  ventaId?: string;

  @ApiPropertyOptional({ description: 'Pedido en línea del que se devuelve (o ventaId)' })
  @IsOptional()
  @IsUUID()
  pedidoId?: string;

  @ApiProperty({ type: [ItemDevolucionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ItemDevolucionDto)
  items!: ItemDevolucionDto[];

  @ApiPropertyOptional({ example: 'Página rota' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  motivo?: string;
}
