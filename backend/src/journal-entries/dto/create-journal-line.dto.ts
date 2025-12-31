import { IsNotEmpty, IsUUID, IsNumber, Min, IsOptional, IsString } from 'class-validator';

export class CreateJournalLineDto {
  @IsUUID()
  @IsNotEmpty()
  account_id: string;

  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  debit: number;

  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  credit: number;

  @IsString()
  @IsOptional()
  memo?: string;
}

