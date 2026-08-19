import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateCustomerDto {
  @ApiProperty({ example: 'สมชาย ใจดี' })
  @IsNotEmpty()
  @IsString()
  name: string;

  @ApiProperty({ example: 'somchai@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '0812345678', required: false })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ example: '123 ถ.สุขุมวิท กรุงเทพฯ', required: false })
  @IsOptional()
  @IsString()
  address?: string;
}
