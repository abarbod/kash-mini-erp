import { IsNotEmpty, IsUUID } from 'class-validator';

export class UpdateAccountingSettingsDto {
  @IsUUID()
  @IsNotEmpty()
  ar_account_id: string;

  @IsUUID()
  @IsNotEmpty()
  ap_account_id: string;

  @IsUUID()
  @IsNotEmpty()
  cash_account_id: string;

  @IsUUID()
  @IsNotEmpty()
  sales_account_id: string;

  @IsUUID()
  @IsNotEmpty()
  cogs_account_id: string;

  @IsUUID()
  @IsNotEmpty()
  inventory_account_id: string;

  @IsUUID()
  @IsNotEmpty()
  vat_output_account_id: string;

  @IsUUID()
  @IsNotEmpty()
  vat_input_account_id: string;
}

