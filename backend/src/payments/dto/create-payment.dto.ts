import { IsNotEmpty, IsDateString, IsIn, IsNumber, Min, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreatePaymentDto {
  @IsDateString()
  @IsNotEmpty()
  payment_date: string;

  @IsIn(['in', 'out'])
  @IsNotEmpty()
  direction: string;

  @IsIn(['customer', 'supplier'])
  @IsNotEmpty()
  party_type: string;

  @IsUUID()
  @IsNotEmpty()
  party_id: string;

  @IsNumber()
  @Min(0.01)
  @IsNotEmpty()
  amount: number;

  @IsIn(['cash', 'bank'])
  @IsNotEmpty()
  method: string;

  @IsString()
  @IsOptional()
  reference?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsUUID()
  @IsOptional()
  invoice_id?: string;

  @IsUUID()
  @IsOptional()
  purchase_id?: string;
}

