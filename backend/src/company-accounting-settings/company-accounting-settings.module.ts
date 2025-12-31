import { Module } from '@nestjs/common';
import { CompanyAccountingSettingsService } from './company-accounting-settings.service';
import { CompanyAccountingSettingsController } from './company-accounting-settings.controller';

@Module({
  controllers: [CompanyAccountingSettingsController],
  providers: [CompanyAccountingSettingsService],
  exports: [CompanyAccountingSettingsService],
})
export class CompanyAccountingSettingsModule {}

