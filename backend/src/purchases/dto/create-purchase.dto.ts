import { IsNotEmpty, IsDateString, IsUUID, IsArray, ValidateNested, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { CreatePurchaseLineDto } from './create-purchase-line.dto';

export class CreatePurchaseDto {
  @IsUUID()
  @IsNotEmpty()
  supplier_id: string;

  @IsDateString()
  @IsNotEmpty()
  purchase_date: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreatePurchaseLineDto)
  @IsNotEmpty()
  lines: CreatePurchaseLineDto[];

  @IsString()
  @IsOptional()
  notes?: string;
}

