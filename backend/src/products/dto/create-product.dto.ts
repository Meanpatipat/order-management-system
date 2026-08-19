import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateProductDto {
  @ApiProperty({ example: 'เสื้อยืดคอกลม' })
  @IsNotEmpty()
  @IsString()
  name: string;

  @ApiProperty({ example: 'TSHIRT-001' })
  @IsNotEmpty()
  @IsString()
  sku: string;

  @ApiProperty({ example: 'เสื้อยืดผ้าคอตตอน 100%', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 199.0 })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiProperty({ example: 100, description: 'จำนวนสต็อกสินค้า' })
  @IsInt()
  @Min(0)
  stockQty: number;
}
