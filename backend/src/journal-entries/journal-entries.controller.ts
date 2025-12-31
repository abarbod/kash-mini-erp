import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Query } from '@nestjs/common';
import { JournalEntriesService } from './journal-entries.service';
import { CreateJournalEntryDto } from './dto/create-journal-entry.dto';
import { UpdateJournalEntryDto } from './dto/update-journal-entry.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../common/guards/tenant.guard';
import { CompanyId } from '../common/decorators/company-id.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('journal-entries')
@UseGuards(JwtAuthGuard, TenantGuard)
export class JournalEntriesController {
  constructor(private readonly journalEntriesService: JournalEntriesService) {}

  @Post()
  create(@CompanyId() companyId: string, @CurrentUser() user: any, @Body() createDto: CreateJournalEntryDto) {
    return this.journalEntriesService.create(companyId, createDto, user.userId);
  }

  @Get()
  findAll(
    @CompanyId() companyId: string,
    @Query('status') status?: string,
    @Query('start_date') start_date?: string,
    @Query('end_date') end_date?: string,
  ) {
    return this.journalEntriesService.findAll(companyId, { status, start_date, end_date });
  }

  @Get(':id')
  findOne(@CompanyId() companyId: string, @Param('id') id: string) {
    return this.journalEntriesService.findOne(companyId, id);
  }

  @Patch(':id')
  update(
    @CompanyId() companyId: string,
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() updateDto: UpdateJournalEntryDto,
  ) {
    return this.journalEntriesService.update(companyId, id, updateDto, user.userId);
  }

  @Delete(':id')
  remove(@CompanyId() companyId: string, @Param('id') id: string) {
    return this.journalEntriesService.remove(companyId, id);
  }

  @Post(':id/post')
  post(@CompanyId() companyId: string, @CurrentUser() user: any, @Param('id') id: string) {
    return this.journalEntriesService.post(companyId, id, user.userId);
  }
}

