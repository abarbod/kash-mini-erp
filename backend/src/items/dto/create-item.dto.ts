import { IsNotEmpty, IsString, IsOptional, IsBoolean, IsNumber, Min, IsUUID } from 'class-validator';

export class CreateItemDto {
  @IsString()
  @IsOptional()
  sku?: string;

  @IsString()
  @IsOptional()
  barcode?: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  unit?: string;

  @IsBoolean()
  @IsOptional()
  is_stocked?: boolean;

  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  sales_price: number;

  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  purchase_price: number;

  @IsUUID()
  @IsOptional()
  default_vat_rate_id?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  reorder_level?: number;

  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

