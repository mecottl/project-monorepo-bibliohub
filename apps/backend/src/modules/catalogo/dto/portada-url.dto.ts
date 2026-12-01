import { IsString, IsUrl, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class PortadaUrlDto {
  @ApiProperty({
    example: 'https://books.google.com/books/content?id=abc&printsec=frontcover&img=1',
  })
  @IsString()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(500)
  url!: string;
}
