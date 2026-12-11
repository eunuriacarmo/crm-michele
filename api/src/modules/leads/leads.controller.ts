import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { MoveLeadDto } from './dto/move-lead.dto';
import { AssignLeadDto } from './dto/assign-lead.dto';
import { BulkMoveDto, BulkAssignDto, BulkDeleteDto } from './dto/bulk-action.dto';
import { CurrentOrg, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ehRestrito } from '../../common/lead-scope';
import type { JwtUser } from '../../common/decorators/current-user.decorator';

@Controller()
export class LeadsController {
  constructor(private readonly service: LeadsService) {}

  @Post('pipelines/:pipelineId/leads')
  create(
    @CurrentOrg() orgId: string,
    @CurrentUser() user: JwtUser,
    @Param('pipelineId') pipelineId: string,
    @Body() dto: CreateLeadDto,
  ) {
    dto.pipelineId = pipelineId;
    // SDR e Closer só criam leads para si mesmos.
    if (ehRestrito(user.role)) dto.assigneeId = user.sub;
    return this.service.create(orgId, user.sub, dto);
  }

  @Get('pipelines/:pipelineId/leads')
  findByPipeline(
    @CurrentOrg() orgId: string,
    @CurrentUser() user: JwtUser,
    @Param('pipelineId') pipelineId: string,
    @Query('statusId') statusId?: string,
    @Query('assigneeId') assigneeId?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.service.findByPipeline(orgId, pipelineId, {
      statusId,
      assigneeId,
      search,
      limit: limit ? parseInt(limit, 10) : undefined,
      cursor,
      visao: ehRestrito(user.role) ? { role: user.role, userId: user.sub } : undefined,
    });
  }

  @Get('leads/:id')
  findOne(@CurrentOrg() orgId: string, @Param('id') id: string) {
    return this.service.findOne(orgId, id);
  }

  @Patch('leads/:id')
  update(
    @CurrentOrg() orgId: string,
    @Param('id') id: string,
    @Body() dto: UpdateLeadDto,
  ) {
    return this.service.update(orgId, id, dto);
  }

  @Patch('leads/:id/move')
  move(
    @CurrentOrg() orgId: string,
    @Param('id') id: string,
    @Body() dto: MoveLeadDto,
  ) {
    return this.service.move(orgId, id, dto);
  }

  @Patch('leads/:id/assign')
  assign(
    @CurrentOrg() orgId: string,
    @Param('id') id: string,
    @Body() dto: AssignLeadDto,
  ) {
    return this.service.assign(orgId, id, dto);
  }

  @Delete('leads/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentOrg() orgId: string, @Param('id') id: string) {
    return this.service.remove(orgId, id);
  }

  @Patch('leads/bulk/move')
  bulkMove(@CurrentOrg() orgId: string, @Body() dto: BulkMoveDto) {
    return this.service.bulkMove(orgId, dto);
  }

  @Patch('leads/bulk/assign')
  bulkAssign(@CurrentOrg() orgId: string, @Body() dto: BulkAssignDto) {
    return this.service.bulkAssign(orgId, dto);
  }

  @Patch('leads/bulk/delete')
  bulkDelete(@CurrentOrg() orgId: string, @Body() dto: BulkDeleteDto) {
    return this.service.bulkDelete(orgId, dto);
  }
}
