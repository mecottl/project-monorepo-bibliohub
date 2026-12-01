import { ArrayMaxSize, ArrayMinSize, IsArray, IsObject } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { MAX_FILAS_IMPORTACION } from '../utils/importacion-libros';

export class ImportarLibrosDto {
  @ApiProperty({
    description:
      'Filas leídas del CSV/Excel, con los encabezados de la plantilla: ISBN, Título, Autor, Editorial, Categoría, Precio, Costo, Stock',
    example: [
      {
        ISBN: '9786073168518',
        Título: 'Cien años de soledad',
        Autor: 'Gabriel García Márquez',
        Editorial: 'Planeta',
        Categoría: 'Narrativa',
        Precio: 349,
        Costo: 210,
        Stock: 10,
      },
    ],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_FILAS_IMPORTACION)
  @IsObject({ each: true })
  filas!: Record<string, unknown>[];
}
