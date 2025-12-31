import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { CommonModule } from './common/common.module';
import { AuthModule } from './auth/auth.module';
import { VatRatesModule } from './vat-rates/vat-rates.module';
import { CustomersModule } from './customers/customers.module';
import { SuppliersModule } from './suppliers/suppliers.module';
import { ItemsModule } from './items/items.module';
import { AccountsModule } from './accounts/accounts.module';
import { CompanyAccountingSettingsModule } from './company-accounting-settings/company-accounting-settings.module';
import { JournalModule } from './journal/journal.module';
import { JournalEntriesModule } from './journal-entries/journal-entries.module';
import { PostingModule } from './posting/posting.module';
import { InvoicesModule } from './invoices/invoices.module';
import { PurchasesModule } from './purchases/purchases.module';
import { PaymentsModule } from './payments/payments.module';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    DatabaseModule,
    CommonModule,
    AuthModule,
    VatRatesModule,
    CustomersModule,
    SuppliersModule,
    ItemsModule,
    AccountsModule,
    CompanyAccountingSettingsModule,
    JournalModule,
    JournalEntriesModule,
    PostingModule,
    InvoicesModule,
    PurchasesModule,
    PaymentsModule,
    ReportsModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}

