import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Query } from '@nestjs/common';
import { PurchasesService } from './purchases.service';
import { CreatePurchaseDto } from './dto/create-purchase.dto';
import { UpdatePurchaseDto } from './dto/update-purchase.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../common/guards/tenant.guard';
import { CompanyId } from '../common/decorators/company-id.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('purchases')
@UseGuards(JwtAuthGuard, TenantGuard)
export class PurchasesController {
  constructor(private readonly purchasesService: PurchasesService) {}

  @Post()
  create(@CompanyId() companyId: string, @CurrentUser() user: any, @Body() createPurchaseDto: CreatePurchaseDto) {
    return this.purchasesService.create(companyId, createPurchaseDto, user.userId);
  }

  @Get()
  findAll(@CompanyId() companyId: string, @Query('status') status?: string, @Query('supplier_id') supplier_id?: string, @Query('start_date') start_date?: string, @Query('end_date') end_date?: string) {
    return this.purchasesService.findAll(companyId, { status, supplier_id, start_date, end_date });
  }

  @Get(':id')
  findOne(@CompanyId() companyId: string, @Param('id') id: string) {
    return this.purchasesService.findOne(companyId, id);
  }

  @Patch(':id')
  update(@CompanyId() companyId: string, @CurrentUser() user: any, @Param('id') id: string, @Body() updatePurchaseDto: UpdatePurchaseDto) {
    return this.purchasesService.update(companyId, id, updatePurchaseDto, user.userId);
  }

  @Delete(':id')
  remove(@CompanyId() companyId: string, @Param('id') id: string) {
    return this.purchasesService.remove(companyId, id);
  }

  @Post(':id/post')
  post(@CompanyId() companyId: string, @CurrentUser() user: any, @Param('id') id: string) {
    return this.purchasesService.post(companyId, id, user.userId);
  }
}

