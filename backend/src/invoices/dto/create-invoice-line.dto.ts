import { IsNotEmpty, IsString, IsNumber, Min, IsOptional, IsUUID } from 'class-validator';

export class CreateInvoiceLineDto {
  @IsUUID()
  @IsOptional()
  item_id?: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  qty: number;

  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  unit_price: number;

  @IsUUID()
  @IsOptional()
  vat_rate_id?: string;
}

