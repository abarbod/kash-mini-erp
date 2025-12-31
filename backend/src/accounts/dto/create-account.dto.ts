import { IsNotEmpty, IsString, IsOptional, IsBoolean, IsUUID, IsIn, IsNumber, Min } from 'class-validator';

export class CreateAccountDto {
  @IsString()
  @IsNotEmpty()
  code: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsIn(['asset', 'liability', 'equity', 'revenue', 'expense'])
  @IsNotEmpty()
  category: string;

  @IsBoolean()
  @IsOptional()
  is_posting?: boolean;

  @IsUUID()
  @IsOptional()
  parent_id?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  sort_order?: number;

  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

