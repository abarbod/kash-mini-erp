import { Module } from '@nestjs/common';
import { PostingService } from './posting.service';
import { JournalModule } from '../journal/journal.module';
import { AccountsModule } from '../accounts/accounts.module';
import { CompanyAccountingSettingsModule } from '../company-accounting-settings/company-accounting-settings.module';
import { ItemsModule } from '../items/items.module';

@Module({
  imports: [
    JournalModule,
    AccountsModule,
    CompanyAccountingSettingsModule,
    ItemsModule,
  ],
  providers: [PostingService],
  exports: [PostingService],
})
export class PostingModule {}

