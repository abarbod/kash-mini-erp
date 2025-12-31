import { IsNotEmpty, IsString, IsNumber, Min, Max, IsOptional, IsBoolean } from 'class-validator';

export class CreateVatRateDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsNumber()
  @Min(0)
  @Max(1)
  @IsNotEmpty()
  rate: number;

  @IsBoolean()
  @IsOptional()
  is_default?: boolean;
}

