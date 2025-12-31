import { Controller, Get, Put, Body, UseGuards } from '@nestjs/common';
import { CompanyAccountingSettingsService } from './company-accounting-settings.service';
import { UpdateAccountingSettingsDto } from './dto/update-accounting-settings.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../common/guards/tenant.guard';
import { CompanyId } from '../common/decorators/company-id.decorator';

@Controller('company-accounting-settings')
@UseGuards(JwtAuthGuard, TenantGuard)
export class CompanyAccountingSettingsController {
  constructor(
    private readonly accountingSettingsService: CompanyAccountingSettingsService,
  ) {}

  @Get()
  findOne(@CompanyId() companyId: string) {
    return this.accountingSettingsService.findOne(companyId);
  }

  @Put()
  update(
    @CompanyId() companyId: string,
    @Body() updateDto: UpdateAccountingSettingsDto,
  ) {
    return this.accountingSettingsService.createOrUpdate(companyId, updateDto);
  }
}

