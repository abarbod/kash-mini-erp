import { Controller, Get, UseGuards, Query } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../common/guards/tenant.guard';
import { CompanyId } from '../common/decorators/company-id.decorator';

@Controller('reports')
@UseGuards(JwtAuthGuard, TenantGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('trial-balance')
  getTrialBalance(
    @CompanyId() companyId: string,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string,
  ) {
    return this.reportsService.getTrialBalance(companyId, startDate, endDate);
  }

  @Get('ledger')
  getGeneralLedger(
    @CompanyId() companyId: string,
    @Query('account_id') accountId?: string,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string,
  ) {
    return this.reportsService.getGeneralLedger(companyId, accountId, startDate, endDate);
  }

  @Get('inventory')
  getInventoryReport(@CompanyId() companyId: string) {
    return this.reportsService.getInventoryReport(companyId);
  }
}

