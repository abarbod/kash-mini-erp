import { IsNotEmpty, IsDateString, IsUUID, IsArray, ValidateNested, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateInvoiceLineDto } from './create-invoice-line.dto';

export class CreateInvoiceDto {
  @IsUUID()
  @IsNotEmpty()
  customer_id: string;

  @IsDateString()
  @IsNotEmpty()
  invoice_date: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceLineDto)
  @IsNotEmpty()
  lines: CreateInvoiceLineDto[];

  @IsString()
  @IsOptional()
  notes?: string;
}

