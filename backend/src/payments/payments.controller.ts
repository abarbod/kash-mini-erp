import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Query } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../common/guards/tenant.guard';
import { CompanyId } from '../common/decorators/company-id.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('payments')
@UseGuards(JwtAuthGuard, TenantGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  create(@CompanyId() companyId: string, @CurrentUser() user: any, @Body() createPaymentDto: CreatePaymentDto) {
    return this.paymentsService.create(companyId, createPaymentDto, user.userId);
  }

  @Get()
  findAll(@CompanyId() companyId: string, @Query('direction') direction?: string, @Query('party_type') party_type?: string, @Query('start_date') start_date?: string, @Query('end_date') end_date?: string) {
    return this.paymentsService.findAll(companyId, { direction, party_type, start_date, end_date });
  }

  @Get(':id')
  findOne(@CompanyId() companyId: string, @Param('id') id: string) {
    return this.paymentsService.findOne(companyId, id);
  }

  @Patch(':id')
  update(@CompanyId() companyId: string, @CurrentUser() user: any, @Param('id') id: string, @Body() updatePaymentDto: UpdatePaymentDto) {
    return this.paymentsService.update(companyId, id, updatePaymentDto, user.userId);
  }

  @Delete(':id')
  remove(@CompanyId() companyId: string, @Param('id') id: string) {
    return this.paymentsService.remove(companyId, id);
  }

  @Post(':id/post')
  post(@CompanyId() companyId: string, @CurrentUser() user: any, @Param('id') id: string) {
    return this.paymentsService.post(companyId, id, user.userId);
  }
}

