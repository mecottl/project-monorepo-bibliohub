import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateDireccionDto } from './create-direccion.dto';

export class ItemInvitadoDto {
  @ApiProperty()
  @IsUUID()
  libroId!: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  cantidad!: number;
}

// Compra sin cuenta: el carrito viaja completo (vive en el navegador) y el comprador puede dejar
// teléfono/correo de contacto (opcionales). No admite puntos ni tarjetas guardadas.
export class InvitadoCheckoutDto {
  @ApiPropertyOptional({ example: '9991234567' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{10}$/, { message: 'El teléfono debe contener solo dígitos (10)' })
  telefono?: string;

  @ApiPropertyOptional({ example: 'maria@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({ enum: ['recoger_en_tienda', 'envio_a_domicilio'] })
  @IsIn(['recoger_en_tienda', 'envio_a_domicilio'])
  tipoEntrega!: 'recoger_en_tienda' | 'envio_a_domicilio';

  @ApiPropertyOptional({ type: CreateDireccionDto, description: 'Obligatoria si es envío' })
  @IsOptional()
  @ValidateNested()
  @Type(() => CreateDireccionDto)
  direccion?: CreateDireccionDto;

  @ApiProperty({ type: [ItemInvitadoDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ItemInvitadoDto)
  items!: ItemInvitadoDto[];
}
