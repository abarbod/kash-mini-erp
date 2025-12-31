import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { VatRatesService } from './vat-rates.service';
import { CreateVatRateDto } from './dto/create-vat-rate.dto';
import { UpdateVatRateDto } from './dto/update-vat-rate.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../common/guards/tenant.guard';
import { CompanyId } from '../common/decorators/company-id.decorator';

@Controller('vat-rates')
@UseGuards(JwtAuthGuard, TenantGuard)
export class VatRatesController {
  constructor(private readonly vatRatesService: VatRatesService) {}

  @Post()
  create(@CompanyId() companyId: string, @Body() createVatRateDto: CreateVatRateDto) {
    return this.vatRatesService.create(companyId, createVatRateDto);
  }

  @Get()
  findAll(@CompanyId() companyId: string) {
    return this.vatRatesService.findAll(companyId);
  }

  @Get(':id')
  findOne(@CompanyId() companyId: string, @Param('id') id: string) {
    return this.vatRatesService.findOne(companyId, id);
  }

  @Patch(':id')
  update(
    @CompanyId() companyId: string,
    @Param('id') id: string,
    @Body() updateVatRateDto: UpdateVatRateDto,
  ) {
    return this.vatRatesService.update(companyId, id, updateVatRateDto);
  }

  @Delete(':id')
  remove(@CompanyId() companyId: string, @Param('id') id: string) {
    return this.vatRatesService.remove(companyId, id);
  }
}

